package sqlite

import (
	"context"
	"encoding/hex"
	"errors"
	"math"
	"regexp"
	"strconv"
	"strings"
	"time"

	sqlite3 "github.com/ncruces/go-sqlite3"

	"sql-studio-backend/internal/model"
)

func (c *Client) Execute(ctx context.Context, connection model.Connection, input model.QueryRequest) (model.QueryResult, error) {
	if input.Schema != "" {
		return model.QueryResult{}, errScope
	}
	if input.MatchRows {
		return model.QueryResult{}, errors.New("SQLite 不支持匹配行计数选项")
	}
	return withDB(ctx, c, connection, queryDatabase(input.Database), input.AllowWrite, false, func(ctx context.Context, db *sqlite3.Conn) (model.QueryResult, error) {
		result, err := execute(ctx, db, input.SQL, input.Limit, input.AllowWrite)
		if err == nil && !db.GetAutocommit() {
			err = &model.StatementError{Cause: errors.New("请在同一次运行中执行完整的 SQLite 事务")}
		}
		return result, err
	})
}

func (c *Client) ExecuteBatch(ctx context.Context, connection model.Connection, input model.QueryBatchRequest, timeout time.Duration, emit func(model.QueryBatchStep) error) error {
	if input.Schema != "" {
		return errScope
	}
	if !input.AllowWrite {
		return errors.New("批量 SQL 执行需要显式允许写入")
	}
	_, err := withDB(ctx, c, connection, queryDatabase(input.Database), true, false, func(ctx context.Context, db *sqlite3.Conn) (struct{}, error) {
		for index, statement := range input.Statements {
			if err := ctx.Err(); err != nil {
				return struct{}{}, err
			}
			stepCtx, cancel := context.WithTimeoutCause(ctx, timeout, model.QueryStatementTimeout)
			result, err := execute(stepCtx, db, statement, input.Limit, true)
			err = model.QueryContextError(stepCtx, err)
			cancel()
			step := model.QueryBatchStep{Index: index, Result: &result}
			if err != nil {
				step.Result = nil
				step.Error = err.Error()
				step.StatementError = model.IsStatementError(err)
			}
			if emitErr := emit(step); emitErr != nil {
				return struct{}{}, emitErr
			}
			if err != nil {
				return struct{}{}, nil
			}
		}
		if !db.GetAutocommit() {
			return struct{}{}, &model.StatementError{Cause: errors.New("SQL 批次未结束 SQLite 事务，未提交的更改已回滚")}
		}
		return struct{}{}, nil
	})
	return err
}

func queryDatabase(database string) string {
	if database == "" {
		return databaseName
	}
	return database
}

func execute(ctx context.Context, db *sqlite3.Conn, sql string, limit int, write bool) (result model.QueryResult, err error) {
	started := time.Now()
	result = model.QueryResult{Columns: []model.ResultColumn{}, Rows: [][]any{}}
	defer func() { result.DurationMS = time.Since(started).Milliseconds() }()
	old := db.SetInterrupt(ctx)
	defer db.SetInterrupt(old)

	stmt, err := prepareOne(db, sql)
	if err != nil {
		return result, statementError(ctx, err)
	}
	defer stmt.Close()
	readOnly := stmt.ReadOnly()
	if !write && !readOnly {
		return result, statementError(ctx, errors.New("只读查询不允许该语句；写入需通过显式写入操作提交"))
	}
	result.IsQuery = stmt.ColumnCount() != 0
	budget := 8 * 1024 * 1024
	for i := 0; i < stmt.ColumnCount(); i++ {
		column := model.ResultColumn{Name: stmt.ColumnName(i), Type: stmt.ColumnDeclType(i)}
		budget -= 32 + len(column.Name) + len(column.Type)
		result.Columns = append(result.Columns, column)
	}
	before := db.TotalChanges()
	db.SetLastInsertRowID(0)
	for stmt.Step() {
		if !result.Truncated {
			if limit >= 0 && len(result.Rows) >= limit {
				result.Truncated, result.TruncatedBy = true, model.QueryRowLimit
			} else {
				row, size := readRow(stmt, result.Columns)
				budget -= size
				if budget < 0 {
					result.OmitOversizedRow(row)
				} else {
					result.Rows = append(result.Rows, row)
				}
			}
		}
		// A write with RETURNING must finish stepping even when rows were truncated.
		if result.Truncated && readOnly {
			break
		}
	}
	if err := stmt.Err(); err != nil {
		return result, statementError(ctx, err)
	}
	result.RowCount = len(result.Rows)
	if db.TotalChanges() != before {
		result.AffectedRows = db.Changes()
	}
	if id := db.LastInsertRowID(); id != 0 {
		result.LastInsertID = strconv.FormatInt(id, 10)
	}
	return result, nil
}

func prepareOne(db *sqlite3.Conn, sql string) (*sqlite3.Stmt, error) {
	if strings.ContainsRune(sql, 0) {
		return nil, errors.New("SQL 不能包含空字符")
	}
	if prefix := pragmaPrefix.FindStringIndex(sql); prefix != nil {
		if !singlePragma(sql[prefix[1]:]) {
			return nil, errors.New("SQLite 每次请求只支持一条完整 SQL")
		}
	}
	stmt, tail, err := db.Prepare(sql)
	if err != nil {
		return nil, err
	}
	if stmt == nil {
		return nil, errors.New("SQL 不能为空")
	}
	if !emptySQLTail(tail) {
		_ = stmt.Close()
		return nil, errors.New("SQLite 每次请求只支持一条完整 SQL")
	}
	return stmt, nil
}

// SQLite may apply a PRAGMA during preparation. Ordinary statements use the
// native prepare tail, which also understands trigger bodies.
const sqliteGap = `(?:[ \t\r\n\v\f;]|--[^\n]*(?:\n|$)|/\*(?:[^*]|\*+[^*/])*\*+/)*`

var pragmaPrefix = regexp.MustCompile(`(?i)^\x{FEFF}?` + sqliteGap + `(?:EXPLAIN\b` + sqliteGap + `(?:QUERY\b` + sqliteGap + `PLAN\b` + sqliteGap + `)?)?PRAGMA\b`)
var pragmaTokens = regexp.MustCompile("--[^\\n]*|/\\*[\\s\\S]*?\\*/|'(?:''|[^'])*'|\"(?:\"\"|[^\"])*\"|`(?:``|[^`])*`|\\[[^\\]]*\\]|;")

func singlePragma(arguments string) bool {
	for {
		bounds := pragmaTokens.FindStringIndex(arguments)
		if bounds == nil {
			return true
		}
		token := arguments[bounds[0]:bounds[1]]
		arguments = arguments[bounds[1]:]
		if token == ";" {
			return emptySQLTail(arguments)
		}
	}
}

func emptySQLTail(tail string) bool {
	for {
		tail = strings.TrimLeft(tail, " \t\r\n\v\f;\ufeff")
		switch {
		case strings.HasPrefix(tail, "--"):
			end := strings.IndexByte(tail, '\n')
			if end < 0 {
				return true
			}
			tail = tail[end+1:]
		case strings.HasPrefix(tail, "/*"):
			end := strings.Index(tail[2:], "*/")
			if end < 0 {
				return false
			}
			tail = tail[end+4:]
		default:
			return tail == ""
		}
	}
}

func readRow(stmt *sqlite3.Stmt, columns []model.ResultColumn) ([]any, int) {
	row := make([]any, len(columns))
	size := 24 + 16*len(columns)
	for i := range row {
		kind := stmt.ColumnType(i)
		if columns[i].Type == "" && kind != sqlite3.NULL {
			columns[i].Type = strings.ToUpper(kind.String())
		}
		switch kind {
		case sqlite3.INTEGER:
			row[i] = strconv.FormatInt(stmt.ColumnInt64(i), 10)
			size += 24
		case sqlite3.FLOAT:
			value := stmt.ColumnFloat(i)
			if math.IsInf(value, 0) {
				row[i] = strconv.FormatFloat(value, 'g', -1, 64)
			} else {
				row[i] = value
			}
			size += 24
		case sqlite3.TEXT:
			value := stmt.ColumnText(i)
			row[i] = value
			size += len(value)
		case sqlite3.BLOB:
			value := stmt.ColumnRawBlob(i)
			row[i] = "0x" + hex.EncodeToString(value)
			size += 2*len(value) + 2
		}
	}
	return row, size
}

func contextError(ctx context.Context, err error) error {
	if err != nil && ctx.Err() != nil {
		return ctx.Err()
	}
	return err
}

func statementError(ctx context.Context, err error) error {
	if ctx.Err() != nil {
		return ctx.Err()
	}
	return &model.StatementError{Cause: err}
}
