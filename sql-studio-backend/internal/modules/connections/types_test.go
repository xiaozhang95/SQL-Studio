package connections_test

import (
	"context"
	"sql-studio-backend/internal/connection"
	"sql-studio-backend/internal/model"
	"sql-studio-backend/internal/modules/connections"
	"testing"
)

func TestConnectionTypesPersistAndRejectUnknown(t *testing.T) {
	repo, err := connection.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	svc := connections.New(repo, &stubDatabase{})
	for _, kind := range []string{"", model.TypeMySQL, model.TypeMariaDB, model.TypePostgreSQL, model.TypeSQLServer} {
		saved, err := svc.SaveConnection(model.Connection{Type: kind, Database: "maintenance", TLS: true, Name: "test", Host: "localhost", Port: 3306, Username: "root", Password: "secret"})
		if err != nil {
			t.Fatal(err)
		}
		if saved.Type != model.NormalizeDatabaseType(kind) || !saved.TLS || saved.Password != "" {
			t.Fatal("public connection lost profile or exposed secret")
		}
		loaded, err := repo.Get(saved.ID)
		if err != nil {
			t.Fatal(err)
		}
		if loaded.Database != "maintenance" || loaded.Type != saved.Type || !loaded.TLS || loaded.Password != "secret" {
			t.Fatal("stored connection lost type/TLS/password")
		}
	}
	for _, kind := range []string{"unknown-mysql", "unknown-postgresql", "unknown-oracle", "unknown-sqlserver"} {
		c := model.Connection{Type: kind, Name: "test", Host: "localhost", Port: 3306, Username: "user"}
		if _, err := svc.SaveConnection(c); err == nil {
			t.Fatalf("unknown type accepted: %s", kind)
		}
		if _, err := svc.TestConnection(context.Background(), c); err == nil {
			t.Fatalf("unknown type tested: %s", kind)
		}
	}
}

func TestSQLServerWindowsAuthenticationDoesNotReusePassword(t *testing.T) {
	repo, err := connection.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	driver := &stubDatabase{test: func(_ context.Context, c model.Connection) (string, error) {
		if !c.UsesWindowsAuthentication() || c.Username != "" || c.Password != "" {
			t.Fatal("Windows authentication received SQL credentials")
		}
		return "test", nil
	}}
	service := connections.New(repo, driver)
	saved, err := service.SaveConnection(model.Connection{Type: model.TypeSQLServer, Name: "test", Host: "localhost", Port: 1433, Username: "sa", Password: "test-password"})
	if err != nil || !saved.HasPassword {
		t.Fatalf("save SQL login: %v", err)
	}
	saved.SQLServerAuth = model.SQLServerAuthWindows
	if _, err := service.TestConnection(context.Background(), saved); err != nil {
		t.Fatal(err)
	}
	saved, err = service.SaveConnection(saved)
	if err != nil || !saved.UsesWindowsAuthentication() || saved.HasPassword || saved.Username != "" {
		t.Fatalf("save Windows login: %v", err)
	}
	fromDisk, err := repo.Get(saved.ID)
	if err != nil || fromDisk.Password != "" || !fromDisk.UsesWindowsAuthentication() {
		t.Fatalf("load Windows login: %v", err)
	}
	fromDisk.SQLServerAuth = "unknown"
	if _, err := service.SaveConnection(fromDisk); err == nil {
		t.Fatal("accepted an unknown SQL Server authentication mode")
	}
}

func TestLocalDBAuthenticationUsesRequestedMode(t *testing.T) {
	repo, err := connection.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	driver := &stubDatabase{test: func(_ context.Context, c model.Connection) (string, error) {
		if c.Port != 0 || c.TLS || c.SQLServerAuth != model.SQLServerAuthPassword || c.Username != "test-user" || c.Password != "test-password" {
			t.Fatal("LocalDB driver did not receive the selected SQL login and local transport settings")
		}
		return "test", nil
	}}
	service := connections.New(repo, driver)
	input := model.Connection{Type: model.TypeSQLServer, Name: "test", Host: `(localdb)\MSSQLLocalDB`, Port: 1433, TLS: true}
	saved, err := service.SaveConnection(input)
	if err != nil || saved.SQLServerAuth != model.SQLServerAuthWindows || saved.Port != 0 || saved.TLS {
		t.Fatalf("default LocalDB authentication: %v", err)
	}
	input.SQLServerAuth = model.SQLServerAuthPassword
	if _, err := service.SaveConnection(input); err == nil {
		t.Fatal("accepted SQL authentication without a username")
	}
	input.Username, input.Password = "test-user", "test-password"
	saved, err = service.SaveConnection(input)
	if err != nil || saved.SQLServerAuth != model.SQLServerAuthPassword || !saved.HasPassword || saved.Password != "" {
		t.Fatalf("save LocalDB SQL authentication: %v", err)
	}
	if _, err := service.TestConnection(context.Background(), saved); err != nil {
		t.Fatal(err)
	}
}

func TestRedisModeValidatesMasterNameAndClusterDatabase(t *testing.T) {
	repo, err := connection.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	service := connections.New(repo, &stubDatabase{})
	input := model.Connection{Type: model.TypeRedis, RedisMode: model.RedisSentinel, Name: "fixture", Host: "localhost", Port: 26379}
	if _, err := service.SaveConnection(input); err == nil {
		t.Fatal("accepted a Sentinel connection without its primary name")
	}
	input.RedisMode, input.Database, input.Port = model.RedisCluster, "2", 6379
	if _, err := service.SaveConnection(input); err == nil {
		t.Fatal("accepted a cluster database other than 0")
	}
	input.Database = ""
	cluster, err := service.SaveConnection(input)
	if err != nil || cluster.RedisMode != model.RedisCluster || cluster.Database != "0" {
		t.Fatal("cluster was not saved with DB 0", err)
	}
}

// 收敛支持范围不能删除磁盘中的旧连接，也不能把它冒充 MySQL 返回。
func TestListConnectionsKeepsUnsupportedRecordsOnDisk(t *testing.T) {
	repo, err := connection.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	old, err := repo.Save(model.Connection{Type: "unsupported", Name: "old", Password: "secret"})
	if err != nil {
		t.Fatal(err)
	}
	svc := connections.New(repo, &stubDatabase{})
	if len(svc.ListConnections()) != 0 {
		t.Fatal("unsupported connection listed")
	}
	preserved, err := repo.Get(old.ID)
	if err != nil || preserved.Type != "unsupported" || preserved.Password != "secret" {
		t.Fatal("old connection modified or lost")
	}
}
