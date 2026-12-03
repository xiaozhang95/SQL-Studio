package sqlite

import (
	"context"
	"path/filepath"
	"strings"
	"testing"

	sqlite3 "github.com/ncruces/go-sqlite3"

	"sql-studio-backend/internal/model"
)

func TestSQLiteFileQueryBoundaries(t *testing.T) {
	path := filepath.Join(t.TempDir(), "local sample.sqlite")
	db, err := sqlite3.Open(path)
	if err != nil {
		t.Fatal(err)
	}
	err = db.Exec("CREATE TABLE sample (id INTEGER PRIMARY KEY); INSERT INTO sample VALUES (9007199254740993)")
	if closeErr := db.Close(); err != nil || closeErr != nil {
		t.Fatalf("create fixture: %v, close: %v", err, closeErr)
	}
	client := NewClient()
	connection := model.Connection{Type: model.TypeSQLite, FilePath: path}
	ctx := context.Background()
	if _, err = client.Test(ctx, connection); err != nil {
		t.Fatal(err)
	}
	if tables, err := client.Tables(ctx, connection, "main"); err != nil || len(tables) != 1 || tables[0].Name != "sample" {
		t.Fatalf("tables = %+v, error = %v", tables, err)
	}
	query := func(statement string, write bool) (model.QueryResult, error) {
		t.Helper()
		return client.Execute(ctx, connection, model.QueryRequest{SQL: statement, AllowWrite: write, Limit: 10})
	}
	result, err := query("SELECT id, NULL, X'00FF' FROM sample; -- tail", false)
	if err != nil || len(result.Rows) != 1 || result.Rows[0][0] != "9007199254740993" || result.Rows[0][1] != nil || result.Rows[0][2] != "0x00ff" {
		t.Fatalf("select = %+v, error = %v", result, err)
	}
	for _, statement := range []string{
		"CREATE TABLE hidden (id INTEGER)",
		"PRAGMA user_version=10",
		"PRAGMA user_version=10; SELECT 1",
	} {
		if _, err = query(statement, false); !model.IsStatementError(err) {
			t.Fatalf("read-only request %q should fail, got %v", statement, err)
		}
	}
	if _, err = query("PRAGMA user_version=11; SELECT 1", true); err == nil || !strings.Contains(err.Error(), "一条完整 SQL") {
		t.Fatalf("expected multi-statement error, got %v", err)
	}
	result, err = query("PRAGMA user_version", false)
	if err != nil || len(result.Rows) != 1 || result.Rows[0][0] != "0" {
		t.Fatalf("user_version = %+v, error = %v", result, err)
	}
}

func TestSQLiteVirtualTablesAcrossConnections(t *testing.T) {
	path := filepath.Join(t.TempDir(), "virtual tables.sqlite")
	db, err := sqlite3.Open(path)
	if err != nil {
		t.Fatal(err)
	}
	if err := db.Close(); err != nil {
		t.Fatal(err)
	}
	client := NewClient()
	connection := model.Connection{Type: model.TypeSQLite, FilePath: path}
	ctx := context.Background()
	for _, statement := range []string{
		"CREATE VIRTUAL TABLE documents USING fts5(body)",
		"INSERT INTO documents VALUES ('SQLite local file')",
		"CREATE VIRTUAL TABLE regions USING rtree(id, lo, hi)",
		"INSERT INTO regions VALUES (1, 0, 10)",
	} {
		if _, err := client.Execute(ctx, connection, model.QueryRequest{SQL: statement, AllowWrite: true, Limit: 10}); err != nil {
			t.Fatalf("%s: %v", statement, err)
		}
	}
	for _, statement := range []string{
		"SELECT count(*) FROM documents WHERE documents MATCH 'sqlite'",
		"SELECT count(*) FROM regions WHERE lo<=5 AND hi>=5",
	} {
		result, err := client.Execute(ctx, connection, model.QueryRequest{SQL: statement, Limit: 10})
		if err != nil || len(result.Rows) != 1 || result.Rows[0][0] != "1" {
			t.Fatalf("%s: rows = %+v, error = %v", statement, result.Rows, err)
		}
	}
}
