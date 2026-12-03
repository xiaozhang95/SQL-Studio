package sqlite

import (
	"context"
	"errors"
	"strconv"

	sqlite3 "github.com/ncruces/go-sqlite3"

	"sql-studio-backend/internal/model"
)

func (c *Client) Test(ctx context.Context, connection model.Connection) (string, error) {
	return withDB(ctx, c, connection, "", false, true, func(ctx context.Context, db *sqlite3.Conn) (string, error) {
		rows, err := catalogRows(db, "SELECT sqlite_version(), count(*) FROM main.sqlite_schema", func(s *sqlite3.Stmt) string {
			return s.ColumnText(0)
		})
		if err != nil {
			return "", contextError(ctx, err)
		}
		if len(rows) == 0 {
			return "", errors.New("未读取到 SQLite 版本")
		}
		return "SQLite " + rows[0], nil
	})
}

func (c *Client) Databases(ctx context.Context, connection model.Connection) ([]string, error) {
	return withDB(ctx, c, connection, "", false, false, func(ctx context.Context, db *sqlite3.Conn) ([]string, error) {
		err := db.Exec("SELECT count(*) FROM main.sqlite_schema")
		return []string{databaseName}, contextError(ctx, err)
	})
}

func (c *Client) Schemas(context.Context, model.Connection, string) ([]string, error) {
	return []string{}, nil
}

func (c *Client) Tables(ctx context.Context, connection model.Connection, database string) ([]model.Table, error) {
	return withDB(ctx, c, connection, database, false, false, func(ctx context.Context, db *sqlite3.Conn) ([]model.Table, error) {
		rows, err := catalogRows(db, "SELECT name, type FROM main.pragma_table_list WHERE schema='main' AND type IN ('table','virtual','view') AND name NOT GLOB 'sqlite_*' ORDER BY name", func(s *sqlite3.Stmt) model.Table {
			kind := "BASE TABLE"
			if s.ColumnText(1) == "view" {
				kind = "VIEW"
			}
			return model.Table{Name: s.ColumnText(0), Type: kind}
		})
		return rows, contextError(ctx, err)
	})
}

func (c *Client) Columns(ctx context.Context, connection model.Connection, ref model.TableRef) ([]model.Column, error) {
	return withDB(ctx, c, connection, ref.Database, false, false, func(ctx context.Context, db *sqlite3.Conn) ([]model.Column, error) {
		rows, err := catalogRows(db, `SELECT name, type, "notnull", dflt_value, pk, hidden
			FROM main.pragma_table_xinfo(?, 'main') WHERE hidden<>1 ORDER BY cid`, func(s *sqlite3.Stmt) model.Column {
			column := model.Column{Name: s.ColumnText(0), Type: s.ColumnText(1), Nullable: "YES"}
			if s.ColumnBool(2) {
				column.Nullable = "NO"
			}
			if s.ColumnType(3) != sqlite3.NULL {
				value := s.ColumnText(3)
				column.Default = &value
			}
			if s.ColumnInt(4) > 0 {
				column.Key = "PRI"
			}
			switch s.ColumnInt(5) {
			case 2:
				column.Extra = "VIRTUAL GENERATED"
			case 3:
				column.Extra = "STORED GENERATED"
			}
			return column
		}, ref.Name)
		return rows, contextError(ctx, err)
	})
}

func (c *Client) Indexes(ctx context.Context, connection model.Connection, ref model.TableRef) ([]model.Index, error) {
	return withDB(ctx, c, connection, ref.Database, false, false, func(ctx context.Context, db *sqlite3.Conn) ([]model.Index, error) {
		indexes, err := catalogRows(db, `SELECT name, "unique", origin, partial FROM main.pragma_index_list(?, 'main') ORDER BY origin, name`, func(s *sqlite3.Stmt) model.Index {
			kind := "INDEX"
			if s.ColumnBool(3) {
				kind = "PARTIAL"
			}
			return model.Index{Name: s.ColumnText(0), Unique: s.ColumnBool(1), Primary: s.ColumnText(2) == "pk", Type: kind}
		}, ref.Name)
		if err != nil {
			return nil, contextError(ctx, err)
		}
		for i := range indexes {
			indexes[i].Columns, err = catalogRows(db, `SELECT seqno, name, "desc" FROM main.pragma_index_xinfo(?, 'main') WHERE "key"=1 ORDER BY seqno`, func(s *sqlite3.Stmt) model.IndexColumn {
				order := "A"
				if s.ColumnBool(2) {
					order = "D"
				}
				return model.IndexColumn{Name: s.ColumnText(1), Position: s.ColumnInt(0) + 1, Order: order}
			}, indexes[i].Name)
			if err != nil {
				return nil, contextError(ctx, err)
			}
		}
		return indexes, nil
	})
}

func (c *Client) ForeignKeys(ctx context.Context, connection model.Connection, ref model.TableRef) ([]model.ForeignKey, error) {
	return withDB(ctx, c, connection, ref.Database, false, false, func(ctx context.Context, db *sqlite3.Conn) ([]model.ForeignKey, error) {
		keys := []model.ForeignKey{}
		_, err := catalogRows(db, `SELECT id, "table", "from", "to", on_update, on_delete
			FROM main.pragma_foreign_key_list(?, 'main') ORDER BY id, seq`, func(s *sqlite3.Stmt) struct{} {
			name := "FK " + strconv.Itoa(s.ColumnInt(0)+1)
			if len(keys) == 0 || keys[len(keys)-1].Name != name {
				keys = append(keys, model.ForeignKey{
					Name: name, ReferencedSchema: databaseName, ReferencedTable: s.ColumnText(1),
					OnUpdate: s.ColumnText(4), OnDelete: s.ColumnText(5),
				})
			}
			key := &keys[len(keys)-1]
			key.Columns = append(key.Columns, model.ForeignKeyColumn{Name: s.ColumnText(2), ReferencedName: s.ColumnText(3)})
			return struct{}{}
		}, ref.Name)
		return keys, contextError(ctx, err)
	})
}

func (c *Client) DDL(ctx context.Context, connection model.Connection, ref model.TableRef) (string, error) {
	return withDB(ctx, c, connection, ref.Database, false, false, func(ctx context.Context, db *sqlite3.Conn) (string, error) {
		rows, err := catalogRows(db, "SELECT sql FROM main.sqlite_schema WHERE name=? AND type IN ('table','view') AND sql IS NOT NULL", func(s *sqlite3.Stmt) string {
			return s.ColumnText(0)
		}, ref.Name)
		if err != nil {
			return "", contextError(ctx, err)
		}
		if len(rows) == 0 {
			return "", errors.New("未找到表结构")
		}
		return rows[0], nil
	})
}

func catalogRows[T any](db *sqlite3.Conn, statement string, scan func(*sqlite3.Stmt) T, args ...string) ([]T, error) {
	stmt, _, err := db.Prepare(statement)
	if err != nil {
		return nil, err
	}
	defer stmt.Close()
	for i, arg := range args {
		if err := stmt.BindText(i+1, arg); err != nil {
			return nil, err
		}
	}
	rows := []T{}
	for stmt.Step() {
		rows = append(rows, scan(stmt))
	}
	return rows, stmt.Err()
}
