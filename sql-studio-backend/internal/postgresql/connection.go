package postgresql

import (
	"context"
	"database/sql"
	"errors"
	"sync"

	"github.com/jackc/pgx/v5"

	"sql-studio-backend/internal/model"
	"sql-studio-backend/internal/pgwire"
)

// Client 每次请求使用独立连接，避免不同查询之间共享会话状态。
type Client struct {
	mu      sync.Mutex
	control chan struct{}
	active  map[*requestLease]bool
	closed  map[string]bool
	closing map[string]bool
	open    func(model.Connection, string) (*sql.DB, error)
}

func NewClient() *Client {
	return &Client{control: make(chan struct{}, 1), active: make(map[*requestLease]bool), closed: make(map[string]bool), closing: make(map[string]bool), open: Open}
}

// Open 集中维护底层连接参数，业务代码应使用 Client 的请求方法。
func Open(c model.Connection, schema string) (*sql.DB, error) {
	cfg, err := driverConfig(c, schema)
	if err != nil {
		return nil, err
	}
	return pgwire.Open(cfg), nil
}

func driverConfig(c model.Connection, database string) (*pgx.ConnConfig, error) {
	if model.NormalizeDatabaseType(c.Type) != model.TypePostgreSQL {
		return nil, errors.New("不支持的数据库类型")
	}
	if database == "" {
		database = c.Database
	}
	if database == "" {
		database = "postgres"
	}
	return pgwire.Config(c, database, map[string]string{
		"application_name": "SQL Studio", "standard_conforming_strings": "on", "client_encoding": "UTF8",
	})
}

func (c *Client) Test(ctx context.Context, connection model.Connection) (string, error) {
	ctx, db, release, err := c.openScopedRequest(ctx, connection, "", true)
	if err != nil {
		return "", err
	}
	defer release()
	if err = db.PingContext(ctx); err != nil {
		return "", err
	}
	var version string
	err = db.QueryRowContext(ctx, "SELECT VERSION()").Scan(&version)
	return version, err
}
