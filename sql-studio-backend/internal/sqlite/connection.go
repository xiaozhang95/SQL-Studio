package sqlite

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	sqlite3 "github.com/ncruces/go-sqlite3"
	"github.com/ncruces/go-sqlite3/ext/fts5"
	"github.com/ncruces/go-sqlite3/ext/rtree"

	"sql-studio-backend/internal/model"
)

const databaseName = "main"

var errScope = errors.New("SQLite 仅支持主数据库 main")

type lease struct {
	scope  sessionKey
	cancel context.CancelFunc
	done   chan struct{}
}

type sessionKey struct{ id, database string }

type Client struct {
	mu      sync.Mutex
	control chan struct{}
	active  map[*lease]struct{}
	closed  map[sessionKey]bool
	closing map[sessionKey]bool
}

func NewClient() *Client {
	return &Client{
		control: make(chan struct{}, 1),
		active:  make(map[*lease]struct{}),
		closed:  make(map[sessionKey]bool),
		closing: make(map[sessionKey]bool),
	}
}

func open(ctx context.Context, connection model.Connection, write bool) (*sqlite3.Conn, error) {
	path := connection.FilePath
	if !model.ValidSQLiteFilePath(path) {
		return nil, errors.New("请输入 SQLite 文件的本地绝对路径")
	}
	path, err := filepath.EvalSymlinks(path)
	if err != nil {
		return nil, err
	}
	if !model.ValidSQLiteFilePath(path) {
		return nil, errors.New("请输入 SQLite 文件的本地绝对路径")
	}
	info, err := os.Stat(path)
	if err != nil {
		return nil, err
	}
	if !info.Mode().IsRegular() {
		return nil, errors.New("SQLite 路径必须指向普通文件")
	}
	flags := sqlite3.OPEN_READONLY
	if write {
		flags = sqlite3.OPEN_READWRITE
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	db, err := sqlite3.OpenFlags(path, flags)
	if err != nil {
		return nil, err
	}
	db.SetInterrupt(ctx)
	if err = configure(db, write); err != nil {
		_ = db.Close()
		return nil, err
	}
	return db, nil
}

func configure(db *sqlite3.Conn, write bool) error {
	if err := fts5.Register(db); err != nil {
		return err
	}
	if err := rtree.Register(db); err != nil {
		return err
	}
	if err := db.BusyTimeout(3 * time.Second); err != nil {
		return err
	}
	if _, err := db.Config(sqlite3.DBCONFIG_DEFENSIVE, true); err != nil {
		return err
	}
	if _, err := db.Config(sqlite3.DBCONFIG_TRUSTED_SCHEMA, false); err != nil {
		return err
	}
	if err := db.Exec("PRAGMA foreign_keys=ON; PRAGMA temp_store=MEMORY"); err != nil {
		return err
	}
	return db.SetAuthorizer(func(action sqlite3.AuthorizerActionCode, first, second, _, _ string) sqlite3.AuthorizerReturnCode {
		return authorize(write, action, first, second)
	})
}

func authorize(write bool, action sqlite3.AuthorizerActionCode, first, second string) sqlite3.AuthorizerReturnCode {
	switch action {
	case sqlite3.AUTH_ATTACH, sqlite3.AUTH_DETACH:
		return sqlite3.AUTH_DENY
	case sqlite3.AUTH_PRAGMA:
		switch strings.ToLower(first) {
		case "data_store_directory", "temp_store_directory", "temp_store", "writable_schema", "trusted_schema":
			if second != "" {
				return sqlite3.AUTH_DENY
			}
		case "optimize", "incremental_vacuum", "wal_checkpoint", "shrink_memory":
			if !write {
				return sqlite3.AUTH_DENY
			}
		case "table_info", "table_xinfo", "index_list", "index_info", "index_xinfo", "foreign_key_list", "foreign_key_check", "table_list", "integrity_check", "quick_check":
			// These inspection pragmas also accept an argument.
		default:
			if !write && second != "" {
				return sqlite3.AUTH_DENY
			}
		}
	case sqlite3.AUTH_FUNCTION:
		if strings.EqualFold(second, "load_extension") {
			return sqlite3.AUTH_DENY
		}
	}
	return sqlite3.AUTH_OK
}

func withDB[T any](ctx context.Context, client *Client, connection model.Connection, database string, write, probe bool, run func(context.Context, *sqlite3.Conn) (T, error)) (result T, err error) {
	if database != "" && database != databaseName {
		return result, errScope
	}
	client.mu.Lock()
	root, scope := sessionKey{id: connection.ID}, sessionKey{id: connection.ID, database: database}
	if client.closing[root] || client.closing[scope] || (!probe && (client.closed[root] || client.closed[scope])) {
		client.mu.Unlock()
		return result, errors.New("连接或数据库已关闭，请重新打开")
	}
	requestCtx, cancel := context.WithCancel(ctx)
	request := &lease{scope: scope, cancel: cancel, done: make(chan struct{})}
	client.active[request] = struct{}{}
	client.mu.Unlock()
	defer func() {
		cancel()
		client.mu.Lock()
		delete(client.active, request)
		close(request.done)
		client.mu.Unlock()
	}()
	db, err := open(requestCtx, connection, write)
	if err != nil {
		if requestCtx.Err() != nil {
			return result, requestCtx.Err()
		}
		return result, err
	}
	defer func() { err = errors.Join(err, db.Close()) }()
	return run(requestCtx, db)
}

func (c *Client) SetSession(ctx context.Context, connection model.Connection, database *string, activate bool) error {
	if database != nil && *database != databaseName {
		return errScope
	}
	select {
	case c.control <- struct{}{}:
		defer func() { <-c.control }()
	case <-ctx.Done():
		return ctx.Err()
	}
	root := sessionKey{id: connection.ID}
	key := root
	if database != nil {
		key.database = *database
	}
	if activate {
		c.mu.Lock()
		parentClosed := database != nil && c.closed[root]
		for request := range c.active {
			if c.closed[key] && (request.scope == key || (key == root && request.scope.id == root.id)) {
				c.mu.Unlock()
				return errors.New("连接仍在关闭，请稍后重试")
			}
		}
		c.mu.Unlock()
		if parentClosed {
			return errors.New("请先打开连接")
		}
		if _, err := c.Test(ctx, connection); err != nil {
			return err
		}
		c.mu.Lock()
		delete(c.closed, key)
		c.mu.Unlock()
		return nil
	}
	c.mu.Lock()
	c.closed[key], c.closing[key] = true, true
	pending := make([]*lease, 0)
	for request := range c.active {
		if request.scope == key || (key == root && request.scope.id == root.id) {
			request.cancel()
			pending = append(pending, request)
		}
	}
	c.mu.Unlock()
	defer func() {
		c.mu.Lock()
		delete(c.closing, key)
		c.mu.Unlock()
	}()
	for _, request := range pending {
		select {
		case <-request.done:
		case <-ctx.Done():
			return ctx.Err()
		}
	}
	return nil
}
