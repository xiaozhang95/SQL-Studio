package integration_test

import (
	"context"
	"os"
	"strings"
	"testing"
	"time"

	"sql-studio-backend/internal/model"
	"sql-studio-backend/internal/sqlserver"
)

func TestSQLServerLocalDBIntegration(t *testing.T) {
	host := os.Getenv("SQLDESK_LOCALDB_INSTANCE")
	if host == "" {
		t.Skip("set SQLDESK_LOCALDB_INSTANCE to run")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 25*time.Second)
	defer cancel()
	connection := model.Connection{Host: host, Type: model.TypeSQLServer, SQLServerAuth: model.SQLServerAuthWindows, Database: "master"}
	client := sqlserver.NewClient()
	version, err := client.Test(ctx, connection)
	if err != nil {
		t.Fatal(err)
	}
	t.Log(version)
	databases, err := client.Databases(ctx, connection)
	if err != nil || !strings.Contains(strings.Join(databases, ","), "master") {
		t.Fatalf("databases: %v %v", databases, err)
	}
	result, err := client.Execute(ctx, connection, model.QueryRequest{Database: "master", SQL: "SELECT 42 AS result"})
	if err != nil || len(result.Rows) != 1 || result.Rows[0][0] != "42" {
		t.Fatalf("query: %+v %v", result, err)
	}
}
