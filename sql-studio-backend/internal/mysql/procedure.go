package mysql

import (
	"context"
	"database/sql"
	"errors"

	driver "github.com/go-sql-driver/mysql"

	"sql-studio-backend/internal/model"
)

const procedureCatalog = `SELECT ROUTINE_NAME, ROUTINE_COMMENT FROM information_schema.ROUTINES WHERE ROUTINE_SCHEMA = ? AND ROUTINE_TYPE = 'PROCEDURE'`

func (c *Client) Procedures(ctx context.Context, connection model.Connection, database string) ([]model.Procedure, error) {
	ctx, db, release, err := c.openRequest(ctx, connection, database)
	if err != nil {
		return nil, err
	}
	defer release()
	rows, err := db.QueryContext(ctx, procedureCatalog+" ORDER BY ROUTINE_NAME", database)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	result := []model.Procedure{}
	for rows.Next() {
		var procedure model.Procedure
		if err := rows.Scan(&procedure.Name, &procedure.Comment); err != nil {
			return nil, err
		}
		result = append(result, procedure)
	}
	return result, rows.Err()
}

func (c *Client) Procedure(ctx context.Context, connection model.Connection, database, name string) (model.ProcedureDefinition, error) {
	ctx, db, release, err := c.openRequest(ctx, connection, database)
	if err != nil {
		return model.ProcedureDefinition{}, err
	}
	defer release()
	result := model.ProcedureDefinition{Parameters: []model.ProcedureParameter{}}
	if err := db.QueryRowContext(ctx, procedureCatalog+" AND ROUTINE_NAME = ?", database, name).Scan(&result.Name, &result.Comment); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return result, errors.New("存储过程不存在或当前账号不可见")
		}
		return result, err
	}
	rows, err := db.QueryContext(ctx, `SELECT ORDINAL_POSITION, PARAMETER_NAME, PARAMETER_MODE, DTD_IDENTIFIER
		FROM information_schema.PARAMETERS WHERE SPECIFIC_SCHEMA = ? AND SPECIFIC_NAME = ? AND ROUTINE_TYPE = 'PROCEDURE' ORDER BY ORDINAL_POSITION`, database, result.Name)
	if err != nil {
		return result, err
	}
	defer rows.Close()
	for rows.Next() {
		var parameter model.ProcedureParameter
		if err := rows.Scan(&parameter.Position, &parameter.Name, &parameter.Mode, &parameter.Type); err != nil {
			return result, err
		}
		result.Parameters = append(result.Parameters, parameter)
	}
	if err := rows.Err(); err != nil {
		return result, err
	}
	if err := rows.Close(); err != nil {
		return result, err
	}
	result.DDL, err = routineDDL(ctx, db, database, result.Name, "PROCEDURE", "Create Procedure", "数据库返回的存储过程定义不完整")
	return result, err
}

func routineDDL(ctx context.Context, db *sql.DB, database, name, kind, definitionColumn, incomplete string) (string, error) {
	rows, err := db.QueryContext(ctx, "SHOW CREATE "+kind+" "+quoteIdentifier(database)+"."+quoteIdentifier(name))
	if err != nil {
		var serverError *driver.MySQLError
		if errors.As(err, &serverError) {
			switch serverError.Number {
			case 1044, 1142, 1227, 1305, 1370:
				// SHOW can report an existing catalog entry as missing when its definition is hidden.
				return "", nil
			}
		}
		return "", err
	}
	defer rows.Close()
	columns, err := rows.Columns()
	if err != nil {
		return "", err
	}
	values := make([]sql.NullString, len(columns))
	targets := make([]any, len(columns))
	ddlColumn := -1
	for i, column := range columns {
		targets[i] = &values[i]
		if column == definitionColumn {
			ddlColumn = i
		}
	}
	if ddlColumn < 0 {
		return "", errors.New(incomplete)
	}
	if !rows.Next() {
		return "", rows.Err()
	}
	if err := rows.Scan(targets...); err != nil {
		return "", err
	}
	return values[ddlColumn].String, rows.Close()
}
