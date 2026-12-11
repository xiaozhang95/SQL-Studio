package dameng

import (
	"context"
	"database/sql"
	"errors"
	"regexp"
	"strconv"
	"strings"

	"sql-studio-backend/internal/model"
)

const systemOwners = `('SYS','SYSSSO','SYSAUDITOR','SYSSAM','SYSDBO','CTISYS','SYSJOB')`

func identifier(name string) string { return `"` + strings.ReplaceAll(name, `"`, `""`) + `"` }

var qualifiedName = regexp.MustCompile(`^"((?:""|[^"])+)"\."((?:""|[^"])+)"$`)

func relation(ref model.TableRef) (string, string, error) {
	parts := qualifiedName.FindStringSubmatch(ref.Name)
	if len(parts) != 3 || strings.ContainsRune(ref.Name, 0) {
		return "", "", errors.New("请使用对象列表中的达梦 Schema 和表名")
	}
	return strings.ReplaceAll(parts[1], `""`, `"`), strings.ReplaceAll(parts[2], `""`, `"`), nil
}

func (*Client) Schemas(ctx context.Context, c model.Connection, database string) ([]string, error) {
	conn, info, release, err := open(ctx, c, database)
	if err != nil {
		return nil, err
	}
	defer release()
	return scanRows(ctx, conn, `SELECT OBJECT_NAME FROM SYS.ALL_OBJECTS
WHERE OBJECT_TYPE = 'SCH' AND OBJECT_NAME NOT IN `+systemOwners+`
UNION SELECT OWNER FROM SYS.ALL_OBJECTS WHERE OBJECT_TYPE IN ('TABLE','VIEW') AND OWNER NOT IN `+systemOwners+`
UNION SELECT CAST(? AS VARCHAR(128)) FROM DUAL ORDER BY 1`, func(rows *sql.Rows) (string, error) {
		var name string
		err := rows.Scan(&name)
		return name, err
	}, info.schema)
}

func (*Client) Tables(ctx context.Context, c model.Connection, database string) ([]model.Table, error) {
	conn, info, release, err := open(ctx, c, database)
	if err != nil {
		return nil, err
	}
	defer release()
	return scanRows(ctx, conn, `SELECT o.OWNER, o.OBJECT_NAME, o.OBJECT_TYPE, m.COMMENTS
FROM SYS.ALL_OBJECTS o LEFT JOIN SYS.ALL_TAB_COMMENTS m ON m.OWNER = o.OWNER AND m.TABLE_NAME = o.OBJECT_NAME
WHERE o.OBJECT_TYPE IN ('TABLE','VIEW') AND (o.OWNER NOT IN `+systemOwners+` OR o.OWNER = ?)
AND (o.OBJECT_NAME <> '##HISTOGRAMS_TABLE' OR o.TEMPORARY <> 'Y')
ORDER BY o.OWNER, o.OBJECT_NAME`, func(rows *sql.Rows) (model.Table, error) {
		var result model.Table
		var owner, name string
		var comment sql.NullString
		err := rows.Scan(&owner, &name, &result.Type, &comment)
		result.Name = identifier(owner) + "." + identifier(name)
		result.Comment = comment.String
		return result, err
	}, info.schema)
}

const columnsSQL = `SELECT c.COLUMN_NAME, c.DATA_TYPE, c.DATA_PRECISION, c.DATA_SCALE, c.DATA_LENGTH, c.NULLABLE,
CASE WHEN EXISTS (SELECT 1 FROM SYS.ALL_CONSTRAINTS p JOIN SYS.ALL_CONS_COLUMNS k
ON k.OWNER=p.OWNER AND k.CONSTRAINT_NAME=p.CONSTRAINT_NAME
WHERE p.OWNER=c.OWNER AND p.TABLE_NAME=c.TABLE_NAME AND p.CONSTRAINT_TYPE='P' AND k.COLUMN_NAME=c.COLUMN_NAME) THEN 'PRI' ELSE '' END,
c.DATA_DEFAULT, m.COMMENTS FROM SYS.ALL_TAB_COLUMNS c
LEFT JOIN SYS.ALL_COL_COMMENTS m ON m.OWNER=c.OWNER AND m.TABLE_NAME=c.TABLE_NAME AND m.COLUMN_NAME=c.COLUMN_NAME
WHERE c.OWNER=? AND c.TABLE_NAME=? ORDER BY c.COLUMN_ID`

func (*Client) Columns(ctx context.Context, c model.Connection, ref model.TableRef) ([]model.Column, error) {
	return objectRows(ctx, c, ref, columnsSQL, func(rows *sql.Rows) (model.Column, error) {
		var result model.Column
		var precision, scale, length sql.NullInt64
		var nullable sql.NullString
		var key, comment sql.NullString
		var defaultValue any
		if err := rows.Scan(&result.Name, &result.Type, &precision, &scale, &length, &nullable, &key, &defaultValue, &comment); err != nil {
			return result, err
		}
		if precision.Valid && precision.Int64 > 0 && (result.Type == "DECIMAL" || result.Type == "NUMBER" || result.Type == "NUMERIC") {
			result.Type += "(" + strconv.FormatInt(precision.Int64, 10) + "," + strconv.FormatInt(scale.Int64, 10) + ")"
		} else if length.Valid && length.Int64 > 0 && (strings.Contains(result.Type, "CHAR") || result.Type == "RAW" || result.Type == "BINARY" || result.Type == "VARBINARY") {
			result.Type += "(" + strconv.FormatInt(length.Int64, 10) + ")"
		}
		result.Nullable = "NO"
		if nullable.String == "Y" {
			result.Nullable = "YES"
		}
		result.Key, result.Comment = key.String, comment.String
		if defaultValue != nil {
			value, err := encodeCell(defaultValue)
			if err != nil {
				return result, err
			}
			if text, ok := value.(string); ok && strings.TrimSpace(text) != "" {
				text = strings.TrimSpace(text)
				result.Default = &text
			}
		}
		return result, nil
	})
}

func (*Client) Indexes(ctx context.Context, c model.Connection, ref model.TableRef) ([]model.Index, error) {
	type part struct {
		index model.Index
		field model.IndexColumn
	}
	entries, err := objectRows(ctx, c, ref, `SELECT n.INDEX_NAME, n.INDEX_TYPE, n.UNIQUENESS, i.COLUMN_NAME, i.COLUMN_POSITION, i.DESCEND
FROM SYS.ALL_INDEXES n JOIN SYS.ALL_IND_COLUMNS i ON i.INDEX_OWNER=n.OWNER AND i.INDEX_NAME=n.INDEX_NAME
WHERE n.TABLE_OWNER=? AND n.TABLE_NAME=? ORDER BY n.OWNER,n.INDEX_NAME,i.COLUMN_POSITION`, func(rows *sql.Rows) (part, error) {
		var entry part
		var kind, unique, direction sql.NullString
		err := rows.Scan(&entry.index.Name, &kind, &unique, &entry.field.Name, &entry.field.Position, &direction)
		entry.index.Type, entry.index.Unique = kind.String, unique.String == "UNIQUE"
		switch direction.String {
		case "ASC":
			entry.field.Order = "A"
		case "DESC":
			entry.field.Order = "D"
		}
		return entry, err
	})
	if err != nil {
		return nil, err
	}
	indexes := []model.Index{}
	for _, entry := range entries {
		if len(indexes) == 0 || indexes[len(indexes)-1].Name != entry.index.Name {
			indexes = append(indexes, entry.index)
		}
		last := &indexes[len(indexes)-1]
		last.Columns = append(last.Columns, entry.field)
	}
	return indexes, nil
}

func (*Client) ForeignKeys(ctx context.Context, c model.Connection, ref model.TableRef) ([]model.ForeignKey, error) {
	type part struct {
		key   model.ForeignKey
		field model.ForeignKeyColumn
	}
	entries, err := objectRows(ctx, c, ref, `SELECT f.CONSTRAINT_NAME, p.OWNER, p.TABLE_NAME, f.DELETE_RULE, a.COLUMN_NAME, b.COLUMN_NAME
FROM SYS.ALL_CONSTRAINTS f JOIN SYS.ALL_CONSTRAINTS p ON p.OWNER=f.R_OWNER AND p.CONSTRAINT_NAME=f.R_CONSTRAINT_NAME
JOIN SYS.ALL_CONS_COLUMNS a ON a.OWNER=f.OWNER AND a.CONSTRAINT_NAME=f.CONSTRAINT_NAME
JOIN SYS.ALL_CONS_COLUMNS b ON b.OWNER=p.OWNER AND b.CONSTRAINT_NAME=p.CONSTRAINT_NAME AND a.POSITION=b.POSITION
WHERE f.OWNER=? AND f.TABLE_NAME=? AND f.CONSTRAINT_TYPE='R' ORDER BY f.CONSTRAINT_NAME,a.POSITION`, func(rows *sql.Rows) (part, error) {
		var entry part
		var onDelete sql.NullString
		err := rows.Scan(&entry.key.Name, &entry.key.ReferencedSchema, &entry.key.ReferencedTable, &onDelete, &entry.field.Name, &entry.field.ReferencedName)
		entry.key.OnDelete = onDelete.String
		return entry, err
	})
	if err != nil {
		return nil, err
	}
	keys := []model.ForeignKey{}
	for _, entry := range entries {
		if len(keys) == 0 || keys[len(keys)-1].Name != entry.key.Name {
			keys = append(keys, entry.key)
		}
		last := &keys[len(keys)-1]
		last.Columns = append(last.Columns, entry.field)
	}
	return keys, nil
}

func (*Client) DDL(ctx context.Context, c model.Connection, ref model.TableRef) (string, error) {
	owner, name, err := relation(ref)
	if err != nil {
		return "", err
	}
	conn, _, release, err := open(ctx, c, ref.Database)
	if err != nil {
		return "", err
	}
	defer release()
	var kind string
	if err := conn.QueryRowContext(ctx, `SELECT OBJECT_TYPE FROM SYS.ALL_OBJECTS WHERE OWNER=? AND OBJECT_NAME=? AND OBJECT_TYPE IN ('TABLE','VIEW')`, owner, name).Scan(&kind); err != nil {
		return "", err
	}
	var raw any
	if err := conn.QueryRowContext(ctx, `SELECT DBMS_METADATA.GET_DDL(?, ?, ?) FROM DUAL`, kind, name, owner).Scan(&raw); err != nil {
		return "", err
	}
	value, err := encodeCell(raw)
	if err != nil {
		return "", err
	}
	if text, ok := value.(string); ok && strings.TrimSpace(text) != "" {
		return text, nil
	}
	return "", errors.New("未找到表结构")
}

func objectRows[T any](ctx context.Context, c model.Connection, ref model.TableRef, statement string, scan func(*sql.Rows) (T, error)) ([]T, error) {
	owner, name, err := relation(ref)
	if err != nil {
		return nil, err
	}
	conn, _, release, err := open(ctx, c, ref.Database)
	if err != nil {
		return nil, err
	}
	defer release()
	return scanRows(ctx, conn, statement, scan, owner, name)
}

func scanRows[T any](ctx context.Context, conn *sql.Conn, statement string, scan func(*sql.Rows) (T, error), args ...any) ([]T, error) {
	rows, err := conn.QueryContext(ctx, statement, args...)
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
