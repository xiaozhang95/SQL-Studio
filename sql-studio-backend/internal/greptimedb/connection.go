package greptimedb

import (
	"database/sql"
	"errors"
	"strconv"
	"strings"

	"sql-studio-backend/internal/model"
	"sql-studio-backend/internal/mysql"
	"sql-studio-backend/internal/pgwire"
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
	// GreptimeDB handles the extended protocol without PostgreSQL startup parameters.
	cfg, err := pgwire.Config(connection, database, nil)
	if err != nil {
		return nil, err
	}
	return pgwire.Open(cfg), nil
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
