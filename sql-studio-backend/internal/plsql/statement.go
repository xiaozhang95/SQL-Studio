package plsql

import (
	"errors"
	"strings"
	"unicode/utf8"
)

var ErrSingleStatement = errors.New("请求每次只能执行一条 SQL 或一个过程块")

type Token struct {
	Word       string
	Start, End int
}

// SQL*Plus commands are handled by the editor; the server receives a SQL or PL/SQL unit.
func Tokens(input string) ([]Token, error) {
	var tokens []Token
	for i := 0; i < len(input); {
		start := i
		switch {
		case input[i] <= ' ':
			i++
			continue
		case strings.HasPrefix(input[i:], "--"):
			offset := strings.IndexAny(input[i+2:], "\n\r")
			if offset < 0 {
				return tokens, nil
			}
			i += 2 + offset
			continue
		case strings.HasPrefix(input[i:], "/*"):
			offset := strings.Index(input[i+2:], "*/")
			if offset < 0 {
				return nil, ErrSingleStatement
			}
			i += 4 + offset
			continue
		case input[i] == '\'' || input[i] == '"':
			offset := quotedEnd(input, i)
			if offset < 0 {
				return nil, ErrSingleStatement
			}
			i = offset
			tokens = append(tokens, Token{Start: start, End: i})
			continue
		case wordByte(input[i]):
			for i < len(input) && wordByte(input[i]) {
				i++
			}
			word := strings.ToUpper(input[start:i])
			if (word == "Q" || word == "NQ") && i < len(input) && input[i] == '\'' {
				i = alternativeQuoteEnd(input, i+1)
				if i < 0 {
					return nil, ErrSingleStatement
				}
				word = ""
			}
			tokens = append(tokens, Token{Word: word, Start: start, End: i})
		default:
			i++
			tokens = append(tokens, Token{Word: input[start:i], Start: start, End: i})
		}
	}
	return tokens, nil
}

func wordByte(char byte) bool {
	return char >= 'a' && char <= 'z' || char >= 'A' && char <= 'Z' || char >= '0' && char <= '9' ||
		char == '_' || char == '$' || char == '#' || char >= utf8.RuneSelf
}

func quotedEnd(input string, start int) int {
	quote := input[start]
	for i := start + 1; i < len(input); i++ {
		if input[i] == quote {
			if i+1 >= len(input) || input[i+1] != quote {
				return i + 1
			}
			i++
		}
	}
	return -1
}

func alternativeQuoteEnd(input string, start int) int {
	if start >= len(input) {
		return -1
	}
	delimiter, width := utf8.DecodeRuneInString(input[start:])
	switch delimiter {
	case '[':
		delimiter = ']'
	case '{':
		delimiter = '}'
	case '(':
		delimiter = ')'
	case '<':
		delimiter = '>'
	}
	end := string(delimiter) + "'"
	if offset := strings.Index(input[start+width:], end); offset >= 0 {
		return start + width + offset + len(end)
	}
	return -1
}

func InlineBlockQuery(tokens []Token) bool {
	return len(tokens) >= 2 && tokens[0].Word == "WITH" && (tokens[1].Word == "FUNCTION" || tokens[1].Word == "PROCEDURE")
}

func procedural(tokens []Token) bool {
	switch tokens[0].Word {
	case "BEGIN", "DECLARE":
		return true
	case "CREATE":
		i := 1
		if len(tokens) > i+1 && tokens[i].Word == "OR" && tokens[i+1].Word == "REPLACE" {
			i += 2
		}
		if len(tokens) > i && (tokens[i].Word == "EDITIONABLE" || tokens[i].Word == "NONEDITIONABLE") {
			i++
		}
		if len(tokens) > i {
			switch tokens[i].Word {
			case "FUNCTION", "PROCEDURE", "PACKAGE", "TRIGGER", "TYPE":
				return true
			}
		}
	}
	return false
}

func Normalize(input string) (string, []Token, error) {
	tokens, err := Tokens(input)
	if err != nil || len(tokens) == 0 {
		return "", nil, ErrSingleStatement
	}
	last := tokens[len(tokens)-1]
	if last.Word == "/" {
		lineStart := strings.LastIndexAny(input[:last.Start], "\r\n") + 1
		if strings.TrimSpace(input[lineStart:last.Start]) == "" {
			tokens = tokens[:len(tokens)-1]
			if len(tokens) == 0 {
				return "", nil, ErrSingleStatement
			}
			last = tokens[len(tokens)-1]
		}
	}
	if !procedural(tokens) {
		if last.Word == ";" {
			tokens = tokens[:len(tokens)-1]
			if len(tokens) == 0 {
				return "", nil, ErrSingleStatement
			}
			last = tokens[len(tokens)-1]
		}
		if !InlineBlockQuery(tokens) {
			for _, token := range tokens {
				if token.Word == ";" {
					return "", nil, ErrSingleStatement
				}
			}
		}
	}
	return strings.TrimSpace(input[:last.End]), tokens, nil
}

func IsQuery(tokens []Token) bool {
	if tokens[0].Word == "SELECT" {
		return true
	}
	if tokens[0].Word != "WITH" {
		return false
	}
	depth := 0
	for _, token := range tokens[1:] {
		switch token.Word {
		case "(":
			depth++
		case ")":
			depth--
		case "FUNCTION", "PROCEDURE":
			return false
		case "SELECT":
			if depth == 0 {
				return true
			}
		}
	}
	return false
}

func IsReadOnly(tokens []Token) bool {
	if !IsQuery(tokens) {
		return false
	}
	for i, token := range tokens {
		if token.Word == "NEXTVAL" || (token.Word == "FOR" && i+1 < len(tokens) && tokens[i+1].Word == "UPDATE") {
			return false
		}
	}
	return true
}

func TransactionControl(tokens []Token) string {
	switch tokens[0].Word {
	case "COMMIT", "ROLLBACK", "SAVEPOINT":
		return tokens[0].Word
	case "SET":
		if len(tokens) > 1 && tokens[1].Word == "TRANSACTION" {
			return "SET TRANSACTION"
		}
	}
	return ""
}
