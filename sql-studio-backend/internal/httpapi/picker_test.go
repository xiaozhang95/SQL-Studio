package httpapi

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"

	"sql-studio-backend/internal/modules/connections"
)

func TestSQLitePicker(t *testing.T) {
	const origin = "http://127.0.0.1:15173"
	const local = "127.0.0.1:1234"
	path := filepath.Join(t.TempDir(), "测试 file.db")
	for _, tt := range []struct {
		name, peer, origin, body, selection string
		status                              int
		called                              bool
	}{
		{"select", local, origin, "{}", path, 200, true},
		{"cancel", local, origin, "{}", "", 200, true},
		{"relative", local, origin, "{}", "file.db", 400, true},
		{"unknown input", local, origin, `{"path":"file.db"}`, "", 400, false},
		{"no origin", local, "", "{}", "", 403, false},
		{"different origin", local, "http://localhost:15173", "{}", "", 403, false},
		{"not loopback", "192.0.2.1:1234", origin, "{}", "", 403, false},
	} {
		t.Run(tt.name, func(t *testing.T) {
			called := false
			picker := connections.NewSQLitePicker(func(context.Context) (string, error) {
				called = true
				return tt.selection, nil
			})
			req := httptest.NewRequest(http.MethodPost, origin+"/api/connections/pick-sqlite-file", strings.NewReader(tt.body))
			req.RemoteAddr = tt.peer
			req.Header.Set("Origin", tt.origin)
			req.Header.Set("Content-Type", "application/json")
			rec := httptest.NewRecorder()
			New(Services{SQLitePicker: picker}).ServeHTTP(rec, req)
			if rec.Code != tt.status || called != tt.called {
				t.Fatalf("status %d, called %v", rec.Code, called)
			}
			if tt.status == 200 {
				var body struct {
					FilePath *string `json:"filePath"`
				}
				if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil || body.FilePath == nil || *body.FilePath != tt.selection {
					t.Fatal("unexpected selection response")
				}
			}
		})
	}
}
