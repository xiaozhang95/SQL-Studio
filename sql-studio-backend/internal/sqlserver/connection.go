package sqlserver

import (
	"context"
	"database/sql"
	"errors"
	"net"
	"net/url"
	"runtime"
	"strconv"
	"strings"

	"sql-studio-backend/internal/model"
)

type Client struct{}

func NewClient() *Client { return &Client{} }

func open(ctx context.Context, connection model.Connection, database string) (*sql.DB, error) {
	if instance, local := model.SQLServerLocalInstance(connection.Host); local {
		return openLocalDB(ctx, instance, databaseName(connection, database), connection)
	}
	address, err := connectionURL(connection, database)
	if err != nil {
		return nil, err
	}
	return sql.Open("sqlserver", address)
}

func databaseName(connection model.Connection, database string) string {
	if database == "" {
		database = strings.TrimSpace(connection.Database)
	}
	if database == "" {
		return "master"
	}
	return database
}

func connectionURL(connection model.Connection, database string) (string, error) {
	if strings.ContainsAny(connection.Host, `\/;`) {
		return "", errors.New("SQL Server 主机请输入 IP 或域名，命名实例请填写实际 TCP 端口")
	}
	// Encrypt transport in both modes. TLS toggles verification of the server certificate.
	options := url.Values{"database": {databaseName(connection, database)}, "encrypt": {"true"}, "TrustServerCertificate": {strconv.FormatBool(!connection.TLS)}}
	address := url.URL{Scheme: "sqlserver", Host: net.JoinHostPort(strings.Trim(connection.Host, "[]"), strconv.Itoa(connection.Port))}
	if connection.UsesWindowsAuthentication() {
		if runtime.GOOS != "windows" {
			return "", errors.New("SQL Server Windows 身份验证需要在 Windows 上运行 SQL Studio 后端")
		}
		options.Set("authenticator", "winsspi")
	} else {
		address.User = url.UserPassword(connection.Username, connection.Password)
	}
	address.RawQuery = options.Encode()
	return address.String(), nil
}

func (*Client) Test(ctx context.Context, connection model.Connection) (string, error) {
	db, err := open(ctx, connection, "")
	if err != nil {
		return "", err
	}
	defer db.Close()
	var version string
	err = db.QueryRowContext(ctx, "SELECT CONVERT(nvarchar(128), SERVERPROPERTY('ProductVersion'))").Scan(&version)
	return version, err
}

func (*Client) SetSession(ctx context.Context, connection model.Connection, database *string, enabled bool) error {
	if !enabled {
		return nil
	}
	name := ""
	if database != nil {
		name = *database
	}
	db, err := open(ctx, connection, name)
	if err != nil {
		return err
	}
	defer db.Close()
	return db.PingContext(ctx)
}
