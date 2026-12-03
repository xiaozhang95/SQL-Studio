package pgwire

import (
	"errors"

	"github.com/jackc/pgx/v5/pgconn"

	"sql-studio-backend/internal/model"
)

// MarkStatementError distinguishes statement failures from connection errors.
func MarkStatementError(err error) error {
	var serverError *pgconn.PgError
	if !errors.As(err, &serverError) || len(serverError.Code) < 2 {
		return err
	}
	if serverError.Severity == "FATAL" || serverError.SeverityUnlocalized == "FATAL" || serverError.Code == "3D000" {
		return err
	}
	switch serverError.Code[:2] {
	case "08", "28", "53", "57", "58", "XX":
		return err
	}
	return &model.StatementError{Cause: err}
}
