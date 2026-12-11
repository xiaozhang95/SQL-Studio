package oracle

import (
	"sql-studio-backend/internal/plsql"
	"testing"
)

func TestNormalizeInlinePLSQL(t *testing.T) {
	const query = "WITH FUNCTION twice(x NUMBER) RETURN NUMBER IS BEGIN RETURN x*2; END;\nSELECT twice(6) FROM dual"
	for _, suffix := range []string{"", ";", ";\n/"} {
		text, tokens, err := plsql.Normalize(query + suffix)
		if err != nil || text != query {
			t.Fatalf("normalized query = %q, %v", text, err)
		}
		if !plsql.InlineBlockQuery(tokens) || plsql.IsReadOnly(tokens) {
			t.Fatal("inline PL/SQL should require explicit write access")
		}
	}
}
