package sqlserver

import "strings"

// Accept one SELECT, optionally preceded by a CTE. Reject statements that
// change data/session state or can invoke commands, even without a semicolon.
func readOnlySelect(input string) bool {
	scanner := strings.NewReader(input)
	first, selectSeen, ended := true, false, false
	for scanner.Len() > 0 {
		rest := input[len(input)-scanner.Len():]
		if strings.HasPrefix(rest, "--") {
			length := strings.IndexAny(rest, "\r\n")
			if length < 0 {
				break
			}
			_, _ = scanner.Seek(int64(length), 1)
			continue
		}
		if strings.HasPrefix(rest, "/*") {
			length, depth := 2, 1
			for length < len(rest) && depth > 0 {
				switch {
				case strings.HasPrefix(rest[length:], "/*"):
					depth++
					length += 2
				case strings.HasPrefix(rest[length:], "*/"):
					depth--
					length += 2
				default:
					length++
				}
			}
			if depth != 0 {
				return false
			}
			_, _ = scanner.Seek(int64(length), 1)
			continue
		}
		ch, _ := scanner.ReadByte()
		if strings.ContainsRune(" \t\r\n", rune(ch)) {
			continue
		}
		if ended {
			return false
		}
		if strings.ContainsRune(`['"`, rune(ch)) {
			if first {
				return false
			}
			if ch == '[' {
				ch = ']'
			}
			closed := false
			for scanner.Len() > 0 {
				next, _ := scanner.ReadByte()
				if next != ch {
					continue
				}
				if scanner.Len() == 0 || input[len(input)-scanner.Len()] != ch {
					closed = true
					break
				}
				_, _ = scanner.ReadByte()
			}
			if !closed {
				return false
			}
			continue
		}
		if ch == ';' {
			if first {
				return false
			}
			ended = true
			continue
		}
		if !wordByte(ch) {
			if first {
				return false
			}
			continue
		}
		length := 1
		for length < len(rest) && wordByte(rest[length]) {
			length++
		}
		_, _ = scanner.Seek(int64(length-1), 1)
		word := strings.ToUpper(rest[:length])
		if first && word != "SELECT" && word != "WITH" {
			return false
		}
		first = false
		switch word {
		case "SELECT":
			selectSeen = true
		case "INTO", "INSERT", "UPDATE", "DELETE", "MERGE", "EXEC", "EXECUTE", "CREATE", "ALTER", "DROP", "TRUNCATE", "GRANT", "DENY", "REVOKE", "USE", "SET", "BEGIN", "COMMIT", "ROLLBACK", "SAVE", "DECLARE", "NEXT", "OPENROWSET", "OPENQUERY", "OPENDATASOURCE", "BULK", "BACKUP", "RESTORE", "DBCC", "KILL", "RECONFIGURE", "SHUTDOWN", "WAITFOR":
			return false
		}
	}
	return selectSeen
}

func wordByte(ch byte) bool {
	return ch >= 'A' && ch <= 'Z' || ch >= 'a' && ch <= 'z' || ch >= '0' && ch <= '9' || ch == '_' || ch == '@' || ch == '$' || ch == '#' || ch >= 128
}
