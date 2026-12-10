//go:build !windows || (!amd64 && !386)

package sqlserver

import (
	"context"
	"database/sql"
	"errors"

	"sql-studio-backend/internal/model"
)

func openLocalDB(context.Context, string, string, model.Connection) (*sql.DB, error) {
	return nil, errors.New("SQL Server LocalDB 需要 Windows x64 或 x86 后端")
}
