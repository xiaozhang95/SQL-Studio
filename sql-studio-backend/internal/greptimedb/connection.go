package greptimedb

import (
	"database/sql"
	"errors"
	"net"
	"net/url"
	"strconv"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/stdlib"

	"sql-studio-backend/internal/model"
	"sql-studio-backend/internal/mysql"
)

func open(connection model.Connection, database string) (*sql.DB, error) {
	if database == "" {
		database = defaultDatabase(connection)
	}
	switch connection.GreptimeProtocol {
	case "", model.GreptimeProtocolMySQL:
		return mysql.Open(connection, database)
	case model.GreptimeProtocolPostgreSQL:
		return openPostgreSQL(connection, database)
	default:
		return nil, errors.New("GreptimeDB 连接协议无效")
	}
}

func openPostgreSQL(connection model.Connection, database string) (*sql.DB, error) {
	sslMode := "disable"
	if connection.TLS {
		sslMode = "verify-full"
	}
	params := url.Values{"connect_timeout": {"5"}, "sslmode": {sslMode}}
	address := url.URL{
		Scheme: "postgresql", Host: net.JoinHostPort(connection.Host, strconv.Itoa(connection.Port)),
		User: url.UserPassword(connection.Username, connection.Password), Path: "/" + database,
		RawQuery: params.Encode(),
	}
	cfg, err := pgx.ParseConfig(address.String())
	if err != nil {
		return nil, errors.New("PostgreSQL 连接参数无效")
	}
	cfg.User, cfg.Password, cfg.Database = connection.Username, connection.Password, database
	// GreptimeDB does not advertise all parameter statuses pgx needs for
	// simple-protocol Query calls. Use the extended protocol without caching.
	cfg.DefaultQueryExecMode = pgx.QueryExecModeExec
	cfg.RuntimeParams = map[string]string{}
	db := stdlib.OpenDB(*cfg)
	db.SetMaxOpenConns(2)
	db.SetMaxIdleConns(0)
	return db, nil
}

// Only fixed internal metadata queries enter here.
func bindMetadata(connection model.Connection, statement string, args []any) (string, []any) {
	if connection.GreptimeProtocol != model.GreptimeProtocolPostgreSQL {
		return statement, args
	}
	for index := range args {
		statement = strings.Replace(statement, "?", "$"+strconv.Itoa(index+1), 1)
	}
	return statement, args
}
