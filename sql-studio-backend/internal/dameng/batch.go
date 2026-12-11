package dameng

import (
	"context"
	"database/sql"
	"errors"
	"strings"
	"time"

	"sql-studio-backend/internal/model"
	"sql-studio-backend/internal/plsql"
)

type statement struct {
	text    string
	tokens  []plsql.Token
	control string
	err     error
}

func (*Client) ExecuteBatch(ctx context.Context, c model.Connection, input model.QueryBatchRequest, timeout time.Duration, emit func(model.QueryBatchStep) error) error {
	if !input.AllowWrite {
		return errors.New("批量 SQL 执行需要显式允许写入")
	}
	statements := make([]statement, len(input.Statements))
	manual := false
	for i, text := range input.Statements {
		text, tokens, err := plsql.Normalize(text)
		statements[i] = statement{text: text, tokens: tokens, err: err}
		if err == nil {
			statements[i].control = plsql.TransactionControl(tokens)
			manual = manual || statements[i].control != ""
		}
	}
	setupCtx, cancel := context.WithTimeoutCause(ctx, timeout, model.QuerySessionTimeout)
	conn, _, release, err := open(setupCtx, c, input.Database)
	if err == nil {
		defer release()
		err = setSchema(setupCtx, conn, input.Schema)
	}
	err = model.QueryContextError(setupCtx, err)
	cancel()
	if err != nil {
		return err
	}
	session := batchSession{ctx: ctx, conn: conn, manual: manual}
	defer session.rollback()
	for i, sql := range statements {
		if err := ctx.Err(); err != nil {
			return err
		}
		stepCtx, cancel := context.WithTimeoutCause(ctx, timeout, model.QueryStatementTimeout)
		result, err := session.run(stepCtx, sql, input.Limit)
		err = model.QueryContextError(stepCtx, err)
		cancel()
		step := model.QueryBatchStep{Index: i, Result: &result}
		if err != nil {
			step.Result, step.Error, step.StatementError = nil, err.Error(), model.IsStatementError(statementError(err))
		}
		if err := emit(step); err != nil {
			return err
		}
		if err != nil {
			return nil
		}
	}
	if session.tx != nil {
		session.rollback()
		return errors.New("达梦批次未提交事务，未提交的更改已回滚")
	}
	return nil
}

type batchSession struct {
	ctx    context.Context
	conn   *sql.Conn
	tx     *sql.Tx
	manual bool
}

func (s *batchSession) rollback() {
	if s.tx != nil {
		_ = s.tx.Rollback()
		s.tx = nil
	}
}

func (s *batchSession) run(ctx context.Context, sql statement, limit int) (model.QueryResult, error) {
	if sql.err != nil {
		return model.QueryResult{}, sql.err
	}
	query := plsql.IsQuery(sql.tokens) || plsql.InlineBlockQuery(sql.tokens)
	if !s.manual {
		return run(ctx, s.conn, sql.text, query, limit)
	}
	words := make([]string, len(sql.tokens))
	for i, token := range sql.tokens {
		words[i] = token.Word
	}
	switch strings.Join(words, " ") {
	case "COMMIT", "COMMIT WORK", "ROLLBACK", "ROLLBACK WORK":
		if s.tx == nil {
			return emptyResult(), nil
		}
		if err := ctx.Err(); err != nil {
			s.rollback()
			return model.QueryResult{}, err
		}
		tx := s.tx
		s.tx = nil
		if sql.control == "COMMIT" {
			return emptyResult(), tx.Commit()
		}
		return emptyResult(), tx.Rollback()
	}
	if s.tx == nil {
		if query && plsql.IsReadOnly(sql.tokens) {
			return run(ctx, s.conn, sql.text, true, limit)
		}
		tx, err := s.conn.BeginTx(s.ctx, nil)
		if err != nil {
			return model.QueryResult{}, err
		}
		s.tx = tx
	}
	return run(ctx, s.tx, sql.text, query, limit)
}
