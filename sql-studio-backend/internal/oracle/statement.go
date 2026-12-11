package oracle

import (
	"errors"

	"sql-studio-backend/internal/plsql"
)

var errReadOnly = errors.New("Oracle 默认只读查询仅接受 SELECT 和查询型 WITH")
var errTransactionNeedsBatch = errors.New("请在同一个 SQL 批次中执行 Oracle 事务及其语句")
var errSingleStatement = errors.New("Oracle 请求每次只能执行一条 SQL 或一个 PL/SQL 块")

func normalizeStatement(input string) (string, []plsql.Token, error) {
	statement, tokens, err := plsql.Normalize(input)
	if errors.Is(err, plsql.ErrSingleStatement) {
		err = errSingleStatement
	}
	return statement, tokens, err
}
