package oracle

import "testing"

func TestNormalizeInlinePLSQL(t *testing.T) {
	const query = "WITH FUNCTION twice(x NUMBER) RETURN NUMBER IS BEGIN RETURN x*2; END;\nSELECT twice(6) FROM dual"
	for _, suffix := range []string{"", ";", ";\n/"} {
		text, tokens, err := normalizedStatement(query + suffix)
		if err != nil || text != query {
			t.Fatalf("normalized query = %q, %v", text, err)
		}
		if !inlinePLSQL(tokens) || readOnlySelect(tokens) {
			t.Fatal("inline PL/SQL should require explicit write access")
		}
	}
}
