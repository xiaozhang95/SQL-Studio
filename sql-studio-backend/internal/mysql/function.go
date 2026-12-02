package mysql

import (
	"context"
	"database/sql"
	"errors"

	"sql-studio-backend/internal/model"
)

const functionCatalog = `FROM information_schema.ROUTINES WHERE ROUTINE_SCHEMA = ? AND ROUTINE_TYPE = 'FUNCTION'`

func (c *Client) Functions(ctx context.Context, connection model.Connection, database, schema string) ([]model.Function, error) {
	if schema != "" {
		return nil, errors.New("该引擎的函数按数据库浏览")
	}
	ctx, db, release, err := c.openRequest(ctx, connection, database)
	if err != nil {
		return nil, err
	}
	defer release()
	rows, err := db.QueryContext(ctx, "SELECT ROUTINE_NAME "+functionCatalog+" ORDER BY ROUTINE_NAME", database)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	result := []model.Function{}
	for rows.Next() {
		var name string
		if err := rows.Scan(&name); err != nil {
			return nil, err
		}
		result = append(result, model.Function{ID: name, Name: name})
	}
	return result, rows.Err()
}

func (c *Client) Function(ctx context.Context, connection model.Connection, database, schema, functionID string) (model.FunctionDefinition, error) {
	if schema != "" {
		return model.FunctionDefinition{}, errors.New("该引擎的函数按数据库浏览")
	}
	ctx, db, release, err := c.openRequest(ctx, connection, database)
	if err != nil {
		return model.FunctionDefinition{}, err
	}
	defer release()
	result := model.FunctionDefinition{Parameters: []model.FunctionParameter{}}
	err = db.QueryRowContext(ctx, "SELECT ROUTINE_NAME, COALESCE(DTD_IDENTIFIER, ''), ROUTINE_COMMENT "+functionCatalog+" AND ROUTINE_NAME = ?", database, functionID).
		Scan(&result.Name, &result.ReturnType, &result.Comment)
	if errors.Is(err, sql.ErrNoRows) {
		return result, errors.New("函数不存在或当前账号不可见")
	}
	if err != nil {
		return result, err
	}
	result.ID = result.Name
	rows, err := db.QueryContext(ctx, `SELECT ORDINAL_POSITION, COALESCE(PARAMETER_NAME, ''), COALESCE(PARAMETER_MODE, 'IN'), DTD_IDENTIFIER
		FROM information_schema.PARAMETERS WHERE SPECIFIC_SCHEMA = ? AND SPECIFIC_NAME = ? AND ROUTINE_TYPE = 'FUNCTION'
		AND ORDINAL_POSITION > 0 ORDER BY ORDINAL_POSITION`, database, result.Name)
	if err != nil {
		return result, err
	}
	defer rows.Close()
	for rows.Next() {
		var parameter model.FunctionParameter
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
	result.DDL, err = routineDDL(ctx, db, database, result.Name, "FUNCTION", "Create Function", "数据库返回的函数定义不完整")
	return result, err
}
