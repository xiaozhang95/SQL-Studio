package sqlserver

import (
	"runtime"
	"testing"

	"github.com/microsoft/go-mssqldb/integratedauth"
	"github.com/microsoft/go-mssqldb/msdsn"

	"sql-studio-backend/internal/model"
)

func TestSQLServerAuthenticationUsesSelectedMode(t *testing.T) {
	input := model.Connection{Type: model.TypeSQLServer, Host: "localhost", Port: 1433, Username: "tester", Password: "sample/test@password", TLS: true}
	dsn, err := connectionURL(input, "")
	if err != nil {
		t.Fatal(err)
	}
	cfg, err := msdsn.Parse(dsn)
	if err != nil || cfg.User != input.Username || cfg.Password != input.Password || cfg.Database != "master" || cfg.Parameters["authenticator"] != "" {
		t.Fatalf("unexpected SQL authentication configuration: %v", err)
	}
	input.SQLServerAuth = model.SQLServerAuthWindows
	dsn, err = connectionURL(input, "testdb")
	if runtime.GOOS != "windows" {
		if err == nil {
			t.Fatal("accepted Windows authentication on a non-Windows host")
		}
		return
	}
	if err != nil {
		t.Fatal(err)
	}
	cfg, err = msdsn.Parse(dsn)
	if err != nil || cfg.User != "" || cfg.Password != "" || cfg.Database != "testdb" || cfg.Parameters["authenticator"] != "winsspi" {
		t.Fatalf("unexpected Windows authentication configuration: %v", err)
	}
	provider, err := integratedauth.GetIntegratedAuthenticator(cfg)
	if err != nil || provider == nil {
		t.Fatalf("WinSSPI provider unavailable: %v", err)
	}
}

func TestReadOnlySelect(t *testing.T) {
	for _, query := range []string{
		"SELECT TOP (1000) * FROM [reporting].[customers];",
		"/* nested /* comment */ */ WITH c AS (SELECT 1 AS n) SELECT n FROM c",
		"SELECT [into]], name], 'don''t DELETE', \"drop\" FROM [tbl]",
	} {
		if !readOnlySelect(query) {
			t.Errorf("read-only query rejected: %s", query)
		}
	}
	for _, query := range []string{
		"SELECT 1 INTO #temporary",
		"SELECT NEXT VALUE FOR [order_numbers]",
		"WITH c AS (SELECT 1 AS n) DELETE FROM [table]",
		"SELECT 1\nUPDATE [table] SET n = 2",
		"SELECT 1; SELECT 2",
		"SELECT 'unterminated",
	} {
		if readOnlySelect(query) {
			t.Errorf("unexpectedly accepted: %s", query)
		}
	}
}

func TestQualifiedTableRoundTrip(t *testing.T) {
	schema, table := "finance.ops", "table]part"
	ref := identifier(schema) + "." + identifier(table)
	gotSchema, gotTable, err := tableParts(ref)
	if err != nil || gotSchema != schema || gotTable != table {
		t.Fatalf("round trip for %q: %q, %q, %v", ref, gotSchema, gotTable, err)
	}
	if _, _, err := tableParts("dbo.table"); err == nil {
		t.Fatal("expected canonical object identifier")
	}
}
