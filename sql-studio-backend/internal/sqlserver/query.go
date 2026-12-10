package sqlserver

import (
	"context"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"math"
	"strconv"
	"strings"
	"time"

	mssql "github.com/microsoft/go-mssqldb"
	"sql-studio-backend/internal/model"
)

const resultByteLimit = 8 * 1024 * 1024
const resultSetLimit = 32

type querier interface {
	QueryContext(context.Context, string, ...any) (*sql.Rows, error)
}

var openTransaction = errors.New("SQL Server 事务未结束，未提交的更改已回滚")

type sessionState struct {
	database     string
	transactions int
}

func (state *sessionState) update(ctx context.Context, conn *sql.Conn) error {
	rows, err := conn.QueryContext(ctx, "SELECT DB_NAME() AS sql_studio_database, @@TRANCOUNT AS sql_studio_transactions")
	if err != nil {
		return err
	}
	defer rows.Close()
	columns, err := rows.Columns()
	if err != nil {
		return err
	}
	// NOEXEC and FMTONLY can suppress the row; SHOWPLAN can replace the
	// result with a plan. Keep the last actual state until a probe can run.
	if len(columns) != 2 || columns[0] != "sql_studio_database" || columns[1] != "sql_studio_transactions" || !rows.Next() {
		return rows.Err()
	}
	return rows.Scan(&state.database, &state.transactions)
}

func statementError(err error) error {
	var server mssql.Error
	if errors.As(err, &server) && server.Class < 20 {
		return &model.StatementError{Cause: err}
	}
	return err
}

func (*Client) Execute(ctx context.Context, connection model.Connection, input model.QueryRequest) (model.QueryResult, error) {
	if !input.AllowWrite && !readOnlySelect(input.SQL) {
		return model.QueryResult{}, &model.StatementError{Cause: errors.New("只读请求仅支持单条无副作用的 SELECT")}
	}
	db, err := open(ctx, connection, input.Database)
	if err != nil {
		return model.QueryResult{}, err
	}
	defer db.Close()
	if input.AllowWrite {
		conn, err := db.Conn(ctx)
		if err != nil {
			return model.QueryResult{}, err
		}
		defer conn.Close()
		result, err := run(ctx, conn, input.SQL, input.Limit)
		if err != nil {
			return result, err
		}
		var state sessionState
		if err := state.update(ctx, conn); err != nil {
			return result, err
		}
		if state.transactions > 0 {
			return result, &model.StatementError{Cause: openTransaction}
		}
		return result, nil
	}
	// SQL Server has no server-enforced read-only transaction switch. The
	// restricted SELECT grammar is the first guard and the transaction rolls back.
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return model.QueryResult{}, err
	}
	defer tx.Rollback()
	return run(ctx, tx, input.SQL, input.Limit)
}

func (*Client) ExecuteBatch(ctx context.Context, connection model.Connection, input model.QueryBatchRequest, timeout time.Duration, emit func(model.QueryBatchStep) error) error {
	if !input.AllowWrite {
		return errors.New("批量 SQL 执行需要显式允许写入")
	}
	db, err := open(ctx, connection, input.Database)
	if err != nil {
		return err
	}
	defer db.Close()
	setup, cancel := context.WithTimeoutCause(ctx, timeout, model.QuerySessionTimeout)
	conn, err := db.Conn(setup)
	if err != nil {
		err = model.QueryContextError(setup, err)
		cancel()
		return err
	}
	defer conn.Close()
	var state sessionState
	err = state.update(setup, conn)
	err = model.QueryContextError(setup, err)
	cancel()
	if err != nil {
		return err
	}
	for index, sqlText := range input.Statements {
		if err := ctx.Err(); err != nil {
			return err
		}
		stepCtx, finish := context.WithTimeoutCause(ctx, timeout, model.QueryStatementTimeout)
		result, err := run(stepCtx, conn, sqlText, input.Limit)
		step := model.QueryBatchStep{Index: index}
		if err == nil {
			previous := state.database
			err = state.update(stepCtx, conn)
			if err == nil && state.database != previous {
				database := state.database
				step.Database = &database
			}
		}
		err = model.QueryContextError(stepCtx, err)
		finish()
		if err != nil {
			step.Error, step.StatementError = err.Error(), model.IsStatementError(err)
		} else {
			step.Result = &result
		}
		if err := emit(step); err != nil {
			return err
		}
		if err != nil {
			return nil
		}
	}
	if state.transactions > 0 {
		return &model.StatementError{Cause: openTransaction}
	}
	return nil
}

func run(ctx context.Context, db querier, sqlText string, limit int) (result model.QueryResult, err error) {
	start := time.Now()
	defer func() { result.DurationMS = time.Since(start).Milliseconds() }()
	result.Columns, result.Rows = []model.ResultColumn{}, [][]any{}
	rows, err := db.QueryContext(ctx, sqlText)
	if err != nil {
		return result, statementError(err)
	}
	defer rows.Close()
	used, sets := 0, 0
	for {
		types, err := rows.ColumnTypes()
		if err != nil {
			return result, statementError(err)
		}
		if len(types) > 0 && sets < resultSetLimit && (used < resultByteLimit || sets == 0) {
			set := model.QueryResult{IsQuery: true, Columns: make([]model.ResultColumn, len(types)), Rows: [][]any{}}
			for i, typ := range types {
				set.Columns[i] = model.ResultColumn{Name: typ.Name(), Type: typ.DatabaseTypeName()}
				used += len(typ.Name()) + 32
			}
			values, pointers := make([]any, len(types)), make([]any, len(types))
			for i := range values {
				pointers[i] = &values[i]
			}
			for rows.Next() {
				if limit > 0 && len(set.Rows) >= limit {
					set.Truncated, set.TruncatedBy = true, model.QueryRowLimit
					break
				}
				if err := rows.Scan(pointers...); err != nil {
					return result, statementError(err)
				}
				row := make([]any, len(values))
				for i, v := range values {
					row[i] = encodeValue(types[i].DatabaseTypeName(), v)
				}
				encoded, err := json.Marshal(row)
				if err != nil {
					return result, err
				}
				if used+len(encoded)+1 > resultByteLimit {
					set.OmitOversizedRow(row)
					used = resultByteLimit
					break
				}
				used += len(encoded) + 1
				set.Rows = append(set.Rows, row)
			}
			set.RowCount = len(set.Rows)
			if sets == 0 {
				result = set
			} else {
				result.AdditionalResults = append(result.AdditionalResults, set)
			}
			sets++
		} else if len(types) > 0 {
			result.ResultSetsTruncated = true
		}
		if !rows.NextResultSet() {
			break
		}
	}
	if !result.IsQuery {
		result.WriteFeedbackUnavailable = true
	}
	return result, statementError(rows.Err())
}

func encodeValue(kind string, value any) any {
	switch v := value.(type) {
	case int64:
		return strconv.FormatInt(v, 10)
	case []byte:
		switch strings.ToUpper(kind) {
		case "BINARY", "VARBINARY", "IMAGE", "TIMESTAMP", "ROWVERSION":
			return "0x" + hex.EncodeToString(v)
		default:
			return string(v)
		}
	case time.Time:
		return v.Format(time.RFC3339Nano)
	case float64:
		if math.IsNaN(v) || math.IsInf(v, 0) {
			return strconv.FormatFloat(v, 'g', -1, 64)
		}
	}
	return value
}
