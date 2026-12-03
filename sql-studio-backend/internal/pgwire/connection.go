package pgwire

import (
	"database/sql"
	"errors"
	"net"
	"net/url"
	"strconv"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/stdlib"

	"sql-studio-backend/internal/model"
)

func Config(connection model.Connection, database string, startupParams map[string]string) (*pgx.ConnConfig, error) {
	address := &url.URL{
		Scheme: "postgresql", Host: net.JoinHostPort(connection.Host, strconv.Itoa(connection.Port)),
		User: url.UserPassword(connection.Username, connection.Password), Path: "/" + database,
	}
	params := url.Values{"connect_timeout": {"5"}, "sslmode": {"disable"}}
	if connection.TLS {
		params.Set("sslmode", "verify-full")
	}
	address.RawQuery = params.Encode()
	cfg, err := pgx.ParseConfig(address.String())
	if err != nil {
		return nil, errors.New("PostgreSQL 连接参数无效")
	}
	cfg.User, cfg.Password, cfg.Database = connection.Username, connection.Password, database
	cfg.ConnectTimeout = 5 * time.Second
	cfg.DefaultQueryExecMode = pgx.QueryExecModeExec
	cfg.RuntimeParams = startupParams
	return cfg, nil
}

func Open(cfg *pgx.ConnConfig) *sql.DB {
	db := stdlib.OpenDB(*cfg)
	db.SetMaxOpenConns(2)
	db.SetMaxIdleConns(0)
	return db
}
