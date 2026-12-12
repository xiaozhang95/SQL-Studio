package httpapi

import (
	"context"
	"net"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"

	"sql-studio-backend/internal/modules/connections"
)

func pickSQLiteFile(picker *connections.SQLitePicker) gin.HandlerFunc {
	return func(c *gin.Context) {
		// 除全局 Host 校验外，要求同源 POST 和实际回环对端，不采信转发头。
		host, _, err := net.SplitHostPort(c.Request.RemoteAddr)
		if picker == nil || err != nil || !net.ParseIP(host).IsLoopback() || c.GetHeader("Origin") != "http://"+c.Request.Host {
			respond(c, http.StatusForbidden, gin.H{"error": "仅允许本机同源页面选择 SQLite 文件"})
			return
		}
		var input struct{}
		if err := decode(c, &input); err != nil {
			fail(c, err)
			return
		}
		// 给用户浏览文件留出时间，仅放宽当前请求的写入期限。
		ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Minute)
		defer cancel()
		_ = http.NewResponseController(c.Writer).SetWriteDeadline(time.Now().Add(125 * time.Second))
		path, err := picker.Pick(ctx)
		if err != nil {
			fail(c, err)
			return
		}
		respond(c, http.StatusOK, gin.H{"filePath": path})
	}
}
