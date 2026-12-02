package postgresql

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"strconv"

	"sql-studio-backend/internal/model"
)

const functionCatalog = `FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
	WHERE n.nspname=$1 AND n.nspname <> 'information_schema' AND left(n.nspname,3) <> 'pg_' AND p.prokind='f'
	AND pg_catalog.has_schema_privilege(n.oid,'USAGE') AND pg_catalog.has_function_privilege(p.oid,'EXECUTE')
	AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_depend d WHERE d.classid='pg_catalog.pg_proc'::regclass
		AND d.objid=p.oid AND d.refclassid='pg_catalog.pg_extension'::regclass AND d.deptype='e')`

func (c *Client) Functions(ctx context.Context, connection model.Connection, database, schema string) ([]model.Function, error) {
	if schema == "" {
		return nil, errors.New("必须指定函数所属 Schema")
	}
	ctx, db, release, err := c.openRequest(ctx, connection, database)
	if err != nil {
		return nil, err
	}
	defer release()
	rows, err := db.QueryContext(ctx, "SELECT p.oid::text, p.proname, pg_catalog.pg_get_function_identity_arguments(p.oid) "+functionCatalog+" ORDER BY p.proname, 3, p.oid", schema)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	result := []model.Function{}
	for rows.Next() {
		var function model.Function
		if err := rows.Scan(&function.ID, &function.Name, &function.Signature); err != nil {
			return nil, err
		}
		result = append(result, function)
	}
	return result, rows.Err()
}

func (c *Client) Function(ctx context.Context, connection model.Connection, database, schema, functionID string) (model.FunctionDefinition, error) {
	if schema == "" {
		return model.FunctionDefinition{}, errors.New("必须指定函数所属 Schema")
	}
	if oid, err := strconv.ParseUint(functionID, 10, 32); err != nil || oid == 0 {
		return model.FunctionDefinition{}, errors.New("函数标识无效")
	}
	ctx, db, release, err := c.openRequest(ctx, connection, database)
	if err != nil {
		return model.FunctionDefinition{}, err
	}
	defer release()
	tx, err := db.BeginTx(ctx, &sql.TxOptions{ReadOnly: true})
	if err != nil {
		return model.FunctionDefinition{}, err
	}
	defer tx.Rollback()
	// Qualify user types even when the connection's usual search path can see them.
	if _, err := tx.ExecContext(ctx, "SET LOCAL search_path TO pg_catalog"); err != nil {
		return model.FunctionDefinition{}, err
	}
	result := model.FunctionDefinition{}
	var parameters []byte
	err = tx.QueryRowContext(ctx, `SELECT p.oid::text, p.proname, pg_get_function_identity_arguments(p.oid), pg_get_function_result(p.oid),
		COALESCE(obj_description(p.oid, 'pg_proc'), ''), pg_get_functiondef(p.oid),
		COALESCE((SELECT json_agg(json_build_object(
			'position', a.pos, 'name', COALESCE(p.proargnames[a.pos::int], ''),
			'mode', CASE p.proargmodes[a.pos::int] WHEN 'o' THEN 'OUT' WHEN 'b' THEN 'INOUT'
				WHEN 'v' THEN 'VARIADIC' WHEN 't' THEN 'TABLE' ELSE 'IN' END,
			'type', format_type(a.type_oid, NULL), 'castType', CASE WHEN t.typtype='p' THEN '' ELSE format_type(a.type_oid, NULL) END
		) ORDER BY a.pos) FROM unnest(COALESCE(p.proallargtypes, p.proargtypes::oid[])) WITH ORDINALITY AS a(type_oid,pos)
		JOIN pg_type t ON t.oid=a.type_oid), '[]'::json) `+functionCatalog+" AND p.oid=$2::text::oid", schema, functionID).
		Scan(&result.ID, &result.Name, &result.Signature, &result.ReturnType, &result.Comment, &result.DDL, &parameters)
	if errors.Is(err, sql.ErrNoRows) {
		return result, errors.New("函数不存在或当前账号不可见")
	}
	if err != nil {
		return result, err
	}
	if err := json.Unmarshal(parameters, &result.Parameters); err != nil {
		return model.FunctionDefinition{}, err
	}
	return result, tx.Commit()
}
