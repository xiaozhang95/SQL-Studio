package sqlserver

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"regexp"
	"strings"

	"sql-studio-backend/internal/model"
)

var qualifiedTable = regexp.MustCompile(`^\[((?:\]\]|[^\]])+)\]\.\[((?:\]\]|[^\]])+)\]$`)

func identifier(name string) string { return "[" + strings.ReplaceAll(name, "]", "]]") + "]" }

func tableParts(name string) (schema, table string, err error) {
	match := qualifiedTable.FindStringSubmatch(name)
	if match == nil {
		return "", "", errors.New("表标识无效，请重新打开表")
	}
	return strings.ReplaceAll(match[1], "]]", "]"), strings.ReplaceAll(match[2], "]]", "]"), nil
}

func catalog[T any](ctx context.Context, connection model.Connection, database, query string, scan func(*sql.Rows) (T, error), args ...any) ([]T, error) {
	db, err := open(ctx, connection, database)
	if err != nil {
		return nil, err
	}
	defer db.Close()
	rows, err := db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := []T{}
	for rows.Next() {
		item, err := scan(rows)
		if err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	return items, rows.Err()
}

func scanName(rows *sql.Rows) (string, error) {
	var name string
	err := rows.Scan(&name)
	return name, err
}

func (*Client) Databases(ctx context.Context, connection model.Connection) ([]string, error) {
	return catalog(ctx, connection, "", `SELECT name FROM sys.databases WHERE state = 0 AND HAS_DBACCESS(name) = 1 ORDER BY name`, scanName)
}

func (*Client) Schemas(ctx context.Context, connection model.Connection, db string) ([]string, error) {
	return catalog(ctx, connection, db, `SELECT name FROM sys.schemas WHERE schema_id < 16384 AND name NOT IN (N'sys', N'INFORMATION_SCHEMA') ORDER BY name`, scanName)
}

func (*Client) Tables(ctx context.Context, connection model.Connection, db string) ([]model.Table, error) {
	return catalog(ctx, connection, db, `SELECT s.name, o.name, CASE WHEN o.type = 'V' THEN 'VIEW' ELSE 'BASE TABLE' END, COALESCE(CONVERT(nvarchar(4000), p.value), N'')
FROM sys.objects o JOIN sys.schemas s ON s.schema_id = o.schema_id
LEFT JOIN sys.extended_properties p ON p.class = 1 AND p.major_id = o.object_id AND p.minor_id = 0 AND p.name = N'MS_Description'
WHERE o.type IN ('U', 'V') AND o.is_ms_shipped = 0 ORDER BY s.name, o.name`, func(rows *sql.Rows) (model.Table, error) {
		var item model.Table
		var schema, name string
		err := rows.Scan(&schema, &name, &item.Type, &item.Comment)
		item.Name = identifier(schema) + "." + identifier(name)
		return item, err
	})
}

func (*Client) Columns(ctx context.Context, connection model.Connection, ref model.TableRef) ([]model.Column, error) {
	schema, table, err := tableParts(ref.Name)
	if err != nil {
		return nil, err
	}
	return catalog(ctx, connection, ref.Database, `SELECT c.name,
CASE WHEN t.is_user_defined = 1 THEN QUOTENAME(SCHEMA_NAME(t.schema_id)) + N'.' + QUOTENAME(t.name)
WHEN t.name IN ('decimal','numeric') THEN CONCAT(t.name, '(', c.precision, ',', c.scale, ')')
WHEN t.name IN ('time','datetime2','datetimeoffset') THEN CONCAT(t.name, '(', c.scale, ')')
WHEN t.name IN ('varchar','char','varbinary','binary','nvarchar','nchar') THEN CONCAT(t.name, '(', CASE WHEN c.max_length = -1 THEN 'max' ELSE CONVERT(varchar(12), c.max_length / CASE WHEN t.name IN ('nvarchar','nchar') THEN 2 ELSE 1 END) END, ')')
ELSE t.name END,
CASE WHEN c.is_nullable = 1 THEN 'YES' ELSE 'NO' END,
CASE WHEN EXISTS (SELECT 1 FROM sys.indexes i JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id WHERE i.object_id = o.object_id AND i.is_primary_key = 1 AND ic.column_id = c.column_id AND ic.key_ordinal > 0) THEN 'PRI' ELSE '' END,
d.definition, CASE WHEN c.is_computed = 1 THEN 'COMPUTED'
WHEN c.is_identity = 1 THEN CONCAT('IDENTITY(', CONVERT(nvarchar(80), id.seed_value), ',', CONVERT(nvarchar(80), id.increment_value), ')') ELSE '' END,
COALESCE(CONVERT(nvarchar(4000), p.value), N''), COALESCE(c.collation_name, N'')
FROM sys.objects o JOIN sys.schemas s ON s.schema_id = o.schema_id JOIN sys.columns c ON c.object_id = o.object_id JOIN sys.types t ON t.user_type_id = c.user_type_id
LEFT JOIN sys.default_constraints d ON d.object_id = c.default_object_id
LEFT JOIN sys.identity_columns id ON id.object_id = c.object_id AND id.column_id = c.column_id
LEFT JOIN sys.extended_properties p ON p.class = 1 AND p.major_id = c.object_id AND p.minor_id = c.column_id AND p.name = N'MS_Description'
WHERE s.name = @p1 AND o.name = @p2 AND o.type IN ('U', 'V') ORDER BY c.column_id`, func(rows *sql.Rows) (model.Column, error) {
		var item model.Column
		err := rows.Scan(&item.Name, &item.Type, &item.Nullable, &item.Key, &item.Default, &item.Extra, &item.Comment, &item.Collation)
		return item, err
	}, schema, table)
}

func (*Client) Indexes(ctx context.Context, connection model.Connection, ref model.TableRef) ([]model.Index, error) {
	schema, table, err := tableParts(ref.Name)
	if err != nil {
		return nil, err
	}
	type entry struct {
		index  model.Index
		column model.IndexColumn
	}
	items, err := catalog(ctx, connection, ref.Database, `SELECT i.name, i.type_desc, i.is_unique, i.is_primary_key, c.name, ic.key_ordinal, CASE WHEN ic.is_descending_key = 1 THEN 'DESC' ELSE 'ASC' END
FROM sys.objects o JOIN sys.schemas s ON s.schema_id = o.schema_id JOIN sys.indexes i ON i.object_id = o.object_id
JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
WHERE s.name = @p1 AND o.name = @p2 AND i.is_hypothetical = 0 AND ic.key_ordinal > 0 ORDER BY i.name, ic.key_ordinal`, func(rows *sql.Rows) (entry, error) {
		var item entry
		err := rows.Scan(&item.index.Name, &item.index.Type, &item.index.Unique, &item.index.Primary, &item.column.Name, &item.column.Position, &item.column.Order)
		return item, err
	}, schema, table)
	if err != nil {
		return nil, err
	}
	indexes := []model.Index{}
	for _, item := range items {
		if len(indexes) == 0 || indexes[len(indexes)-1].Name != item.index.Name {
			indexes = append(indexes, item.index)
		}
		last := &indexes[len(indexes)-1]
		last.Columns = append(last.Columns, item.column)
	}
	return indexes, nil
}

func (c *Client) DDL(ctx context.Context, connection model.Connection, ref model.TableRef) (string, error) {
	schema, table, err := tableParts(ref.Name)
	if err != nil {
		return "", err
	}
	db, err := open(ctx, connection, ref.Database)
	if err != nil {
		return "", err
	}
	defer db.Close()
	var kind string
	var definition sql.NullString
	err = db.QueryRowContext(ctx, `SELECT o.type, OBJECT_DEFINITION(o.object_id) FROM sys.objects o JOIN sys.schemas s ON s.schema_id = o.schema_id WHERE s.name = @p1 AND o.name = @p2 AND o.type IN ('U', 'V')`, schema, table).Scan(&kind, &definition)
	if err != nil {
		return "", err
	}
	if strings.TrimSpace(kind) == "V" {
		if !definition.Valid {
			return "", errors.New("无法读取视图定义，请检查 VIEW DEFINITION 权限")
		}
		return definition.String, nil
	}
	columns, err := c.Columns(ctx, connection, ref)
	if err != nil {
		return "", err
	}
	lines := make([]string, 0, len(columns))
	for _, col := range columns {
		line := fmt.Sprintf("-- %s %s", identifier(col.Name), col.Type)
		if col.Extra != "" {
			line += " " + col.Extra
		}
		if col.Nullable == "NO" {
			line += " NOT NULL"
		}
		if col.Default != nil {
			line += " DEFAULT " + *col.Default
		}
		lines = append(lines, strings.NewReplacer("\r", " ", "\n", " ").Replace(line))
	}
	return "-- SQL Server: " + strings.NewReplacer("\r", " ", "\n", " ").Replace(ref.Name) + "\n-- Column reference only. Use SQL Server tooling for a complete CREATE TABLE script.\n" + strings.Join(lines, "\n"), nil
}
