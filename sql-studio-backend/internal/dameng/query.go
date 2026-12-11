package dameng

import (
	"context"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"strconv"
	"strings"
	"time"

	dm "gitee.com/chunanyong/dm"

	"sql-studio-backend/internal/model"
	"sql-studio-backend/internal/plsql"
)

const resultByteLimit = 8 * 1024 * 1024

type runner interface {
	QueryContext(context.Context, string, ...any) (*sql.Rows, error)
	ExecContext(context.Context, string, ...any) (sql.Result, error)
}

func setSchema(ctx context.Context, conn *sql.Conn, schema string) error {
	if schema == "" {
		return nil
	}
	if strings.ContainsRune(schema, 0) || len(schema) > 128 {
		return errors.New("达梦 Schema 名称无效")
	}
	_, err := conn.ExecContext(ctx, `SET SCHEMA `+identifier(schema))
	return err
}

func statementError(err error) error {
	var server *dm.DmError
	if errors.Is(err, plsql.ErrSingleStatement) || (errors.As(err, &server) && server.ErrCode < 0) {
		return &model.StatementError{Cause: err}
	}
	return err
}

func (*Client) Execute(ctx context.Context, c model.Connection, input model.QueryRequest) (model.QueryResult, error) {
	text, tokens, err := plsql.Normalize(input.SQL)
	if err != nil {
		return model.QueryResult{}, statementError(err)
	}
	if plsql.TransactionControl(tokens) != "" {
		return model.QueryResult{}, &model.StatementError{Cause: errors.New("请在同一个 SQL 批次中执行达梦事务及其语句")}
	}
	if !input.AllowWrite && !plsql.IsReadOnly(tokens) {
		return model.QueryResult{}, &model.StatementError{Cause: errors.New("达梦默认只读查询仅接受 SELECT 和查询型 WITH")}
	}
	conn, _, release, err := open(ctx, c, input.Database)
	if err != nil {
		return model.QueryResult{}, err
	}
	defer release()
	if err := setSchema(ctx, conn, input.Schema); err != nil {
		return model.QueryResult{}, statementError(err)
	}
	if input.AllowWrite {
		result, err := run(ctx, conn, text, plsql.IsQuery(tokens) || plsql.InlineBlockQuery(tokens), input.Limit)
		return result, statementError(model.QueryContextError(ctx, err))
	}
	tx, err := conn.BeginTx(ctx, nil)
	if err != nil {
		return model.QueryResult{}, err
	}
	defer tx.Rollback()
	if _, err := tx.ExecContext(ctx, "SET TRANSACTION READ ONLY"); err != nil {
		return model.QueryResult{}, statementError(err)
	}
	result, err := run(ctx, tx, text, true, input.Limit)
	return result, statementError(model.QueryContextError(ctx, err))
}

func emptyResult() model.QueryResult {
	return model.QueryResult{Columns: []model.ResultColumn{}, Rows: [][]any{}}
}

func run(ctx context.Context, conn runner, text string, query bool, limit int) (result model.QueryResult, err error) {
	start := time.Now()
	result = emptyResult()
	defer func() { result.DurationMS = time.Since(start).Milliseconds() }()
	if !query {
		receipt, err := conn.ExecContext(ctx, text)
		if err != nil {
			return result, err
		}
		result.AffectedRows, err = receipt.RowsAffected()
		result.WriteFeedbackUnavailable = err != nil
		return result, nil
	}
	rows, err := conn.QueryContext(ctx, text)
	if err != nil {
		return result, err
	}
	defer rows.Close()
	columns, err := rows.ColumnTypes()
	if err != nil {
		return result, err
	}
	result.IsQuery = true
	for _, column := range columns {
		result.Columns = append(result.Columns, model.ResultColumn{Name: column.Name(), Type: column.DatabaseTypeName()})
	}
	raw, dest := make([]any, len(columns)), make([]any, len(columns))
	for i := range raw {
		dest[i] = &raw[i]
	}
	var size int
	for rows.Next() {
		if limit > 0 && len(result.Rows) >= limit {
			result.Truncated, result.TruncatedBy = true, model.QueryRowLimit
			break
		}
		if err := rows.Scan(dest...); err != nil {
			return result, err
		}
		values := make([]any, len(raw))
		for i, value := range raw {
			values[i], err = encodeCell(value)
			if err != nil {
				return result, err
			}
		}
		encoded, err := json.Marshal(values)
		if err != nil {
			return result, err
		}
		size += len(encoded) + 1
		if size > resultByteLimit {
			result.OmitOversizedRow(values)
			break
		}
		result.Rows = append(result.Rows, values)
	}
	result.RowCount = len(result.Rows)
	return result, rows.Err()
}

func encodeCell(input any) (any, error) {
	switch value := input.(type) {
	case nil, string, bool:
		return value, nil
	case int64:
		return strconv.FormatInt(value, 10), nil
	case float64:
		if math.IsNaN(value) || math.IsInf(value, 0) {
			return strconv.FormatFloat(value, 'g', -1, 64), nil
		}
		return value, nil
	case []byte:
		return "0x" + hex.EncodeToString(value), nil
	case time.Time:
		return value.Format(time.RFC3339Nano), nil
	case *dm.DmClob:
		length, err := value.GetLength()
		if err != nil || length == 0 {
			return "", err
		}
		text, err := value.ReadString(1, int(min(length, resultByteLimit+1)))
		if errors.Is(err, io.EOF) {
			err = nil
		}
		return text, err
	case *dm.DmBlob:
		data, err := io.ReadAll(io.LimitReader(value, resultByteLimit/2+1))
		if err != nil {
			return nil, err
		}
		return "0x" + hex.EncodeToString(data), nil
	default:
		return fmt.Sprint(value), nil
	}
}
