package dameng

import (
	"context"
	"database/sql"
	"errors"
	"net"
	"net/url"
	"strconv"
	"strings"

	dm "gitee.com/chunanyong/dm"

	"sql-studio-backend/internal/model"
)

type Client struct{}

func NewClient() *Client { return &Client{} }

type serverInfo struct{ database, version, schema string }

func connectionURL(c model.Connection) string {
	address := url.URL{
		Scheme: "dm",
		User:   url.UserPassword(c.Username, c.Password),
		Host:   net.JoinHostPort(strings.Trim(c.Host, "[]"), strconv.Itoa(c.Port)),
		RawQuery: url.Values{
			"connectTimeout": {"5000"},
			"socketTimeout":  {"30"},
			"autoCommit":     {"true"},
		}.Encode(),
	}
	return address.String()
}

func open(ctx context.Context, c model.Connection, database string) (*sql.Conn, serverInfo, func(), error) {
	db, err := sql.Open("dm", connectionURL(c))
	if err != nil {
		return nil, serverInfo{}, nil, errors.New("达梦连接地址无效")
	}
	conn, err := db.Conn(ctx)
	if err != nil {
		db.Close()
		return nil, serverInfo{}, nil, err
	}
	release := func() { conn.Close(); db.Close() }
	var info serverInfo
	err = conn.Raw(func(driverConn any) error {
		dmConn, ok := driverConn.(*dm.DmConnection)
		if !ok {
			return errors.New("无法读取达梦连接信息")
		}
		info = serverInfo{dmConn.DbName, dmConn.ServerVersion, dmConn.Schema}
		if info.database == "" {
			info.database = "DAMENG"
		}
		return nil
	})
	if err == nil && database != "" && database != info.database {
		err = errors.New("达梦连接只支持当前实例的数据库")
	}
	if err != nil {
		release()
		return nil, serverInfo{}, nil, err
	}
	return conn, info, release, nil
}

func (*Client) Test(ctx context.Context, c model.Connection) (string, error) {
	_, info, release, err := open(ctx, c, "")
	if err != nil {
		return "", err
	}
	defer release()
	return info.version, nil
}

func (*Client) Databases(ctx context.Context, c model.Connection) ([]string, error) {
	_, info, release, err := open(ctx, c, "")
	if err != nil {
		return nil, err
	}
	defer release()
	return []string{info.database}, nil
}

func (*Client) SetSession(ctx context.Context, c model.Connection, database *string, enabled bool) error {
	if !enabled {
		return nil
	}
	scope := ""
	if database != nil {
		scope = *database
	}
	_, _, release, err := open(ctx, c, scope)
	if err != nil {
		return err
	}
	defer release()
	return nil
}
