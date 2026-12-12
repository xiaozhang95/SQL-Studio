package connections

import (
	"context"
	"errors"
	"sync"

	"sql-studio-backend/internal/model"
)

// SQLitePicker 由本机 Web 服务共用，同一时刻只打开一个系统文件选择器。
type SQLitePicker struct {
	mu   sync.Mutex
	open func(context.Context) (string, error)
}

func NewSQLitePicker(open func(context.Context) (string, error)) *SQLitePicker {
	return &SQLitePicker{open: open}
}

// Pick 仅返回用户确认的本地绝对路径。取消时不覆盖客户端原值。
func (p *SQLitePicker) Pick(ctx context.Context) (string, error) {
	if !p.mu.TryLock() {
		return "", errors.New("SQLite 文件选择器已打开")
	}
	defer p.mu.Unlock()
	path, err := p.open(ctx)
	if ctx.Err() != nil {
		return "", errors.New("文件选择已中止，请重试")
	}
	if err != nil {
		return "", errors.New("无法打开本机文件选择器，请手动填写 SQLite 文件的绝对路径")
	}
	if path != "" && !model.ValidSQLiteFilePath(path) {
		return "", errors.New("请输入 SQLite 文件的本地绝对路径")
	}
	return path, nil
}
