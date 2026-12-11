package connections

import (
	"context"
	"errors"
	"net"
	"strconv"
	"strings"

	"sql-studio-backend/internal/model"
)

// 未支持的连接保留在本地文件中，不作为可用连接返回。
func (s *Service) ListConnections() []model.Connection {
	return visibleConnections(s.connections.List())
}

func visibleConnections(connections []model.Connection) []model.Connection {
	items := make([]model.Connection, 0, len(connections))
	for _, c := range connections {
		if model.SupportedDatabaseType(c.Type) {
			c.Group = model.NormalizeConnectionGroup(c.Group)
			items = append(items, c)
		}
	}
	return items
}

func (s *Service) SaveConnection(c model.Connection) (model.Connection, error) {
	c.Type = model.NormalizeDatabaseType(c.Type)
	c.Group = model.NormalizeConnectionGroup(c.Group)
	if err := validateConnection(&c); err != nil {
		return model.Connection{}, err
	}
	return s.connections.Save(c)
}

func (s *Service) DeleteConnection(id string) error { return s.connections.Delete(id) }

func (s *Service) SetSession(ctx context.Context, id string, database *string, open bool) error {
	if database != nil && strings.TrimSpace(*database) == "" {
		return errors.New("数据库名称不能为空")
	}
	connection, err := s.connections.Get(id)
	if err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(ctx, connectionTimeout)
	defer cancel()
	return s.database.SetSession(ctx, connection, database, open)
}

// TestConnection 支持编辑时密码留空复用旧密码，但不向客户端返回已保存密码。
func (s *Service) TestConnection(ctx context.Context, c model.Connection) (string, error) {
	c.Type = model.NormalizeDatabaseType(c.Type)
	if err := validateConnection(&c); err != nil {
		return "", err
	}
	if c.ID != "" && c.Type != model.TypeSQLite && !c.UsesWindowsAuthentication() && (c.Password == "" || (c.RedisMode == model.RedisSentinel && c.RedisSentinelPassword == "")) {
		old, err := s.connections.Get(c.ID)
		if err != nil {
			return "", err
		}
		if c.Password == "" {
			c.Password = old.Password
		}
		if c.RedisMode == model.RedisSentinel && old.RedisMode == model.RedisSentinel && c.RedisSentinelPassword == "" {
			c.RedisSentinelPassword = old.RedisSentinelPassword
		}
	}
	if err := c.ValidateRedisCredentials(); err != nil {
		return "", err
	}
	ctx, cancel := context.WithTimeout(ctx, connectionTimeout)
	defer cancel()
	return s.database.Test(ctx, c)
}

func validateConnection(c *model.Connection) error {
	if !model.SupportedDatabaseType(c.Type) {
		return errors.New("不支持的数据库类型")
	}
	if c.Type == model.TypeSQLite {
		if strings.TrimSpace(c.Name) == "" {
			return errors.New("请输入连接名称")
		}
		if !model.ValidSQLiteFilePath(c.FilePath) {
			return errors.New("请输入 SQLite 文件的本地绝对路径")
		}
		*c = model.Connection{ID: c.ID, Type: c.Type, Name: c.Name, Group: c.Group, FilePath: c.FilePath}
		return nil
	}
	c.FilePath = ""
	localDB := false
	if c.Type == model.TypeSQLServer {
		_, localDB = model.SQLServerLocalInstance(c.Host)
		if localDB {
			c.Port = 0
			c.TLS = false
			if c.SQLServerAuth == "" {
				c.SQLServerAuth = model.SQLServerAuthWindows
			}
		}
		switch c.SQLServerAuth {
		case "", model.SQLServerAuthPassword:
		case model.SQLServerAuthWindows:
			c.Username, c.Password = "", ""
		default:
			return errors.New("SQL Server 身份验证方式无效")
		}
	} else {
		c.SQLServerAuth = ""
	}
	if c.Type == model.TypeGreptimeDB {
		switch c.GreptimeProtocol {
		case "", model.GreptimeProtocolMySQL, model.GreptimeProtocolPostgreSQL:
		default:
			return errors.New("GreptimeDB 连接协议无效")
		}
	} else {
		c.GreptimeProtocol = ""
	}
	if c.Type == model.TypeGreptimeDB || c.Type == model.TypeRedis || c.UsesWindowsAuthentication() {
		if strings.TrimSpace(c.Name) == "" || strings.TrimSpace(c.Host) == "" {
			return errors.New("请填写连接名称和主机")
		}
	} else if strings.TrimSpace(c.Name) == "" || strings.TrimSpace(c.Host) == "" || strings.TrimSpace(c.Username) == "" {
		return errors.New("请填写连接名称、主机和用户名")
	}
	if !localDB && (c.Port < 1 || c.Port > 65535) {
		return errors.New("端口必须在 1–65535 之间")
	}
	if c.Type == model.TypeDameng {
		if c.TLS {
			return errors.New("达梦不支持在连接表单中配置证书校验")
		}
		c.Database = ""
	}
	if c.Type == model.TypeOracle {
		c.Database = strings.TrimSpace(c.Database)
		if c.Database == "" {
			c.Database = model.DefaultOracleService
		}
		if !model.ValidOracleService(c.Database) {
			return errors.New("Oracle 服务名无效")
		}
	}
	if c.Type == model.TypeRedis && c.Database != "" {
		if _, err := strconv.ParseUint(c.Database, 10, 31); err != nil {
			return errors.New("Redis 逻辑库编号无效")
		}
	}
	if c.Type == model.TypeRedis {
		return validateRedisConnection(c)
	}
	c.RedisMode, c.RedisNodes = "", nil
	c.RedisMasterName, c.RedisSentinelUsername, c.RedisSentinelPassword = "", "", ""
	c.HasRedisSentinelPassword = false
	return nil
}

func validateRedisConnection(c *model.Connection) error {
	c.RedisMode = c.RedisModeValue()
	switch c.RedisMode {
	case model.RedisStandalone:
		c.RedisNodes = nil
	case model.RedisSentinel:
		c.RedisMasterName = strings.TrimSpace(c.RedisMasterName)
		c.RedisSentinelUsername = strings.TrimSpace(c.RedisSentinelUsername)
		if c.RedisMasterName == "" {
			return errors.New("请输入 Redis 哨兵监控的主节点名称")
		}
	case model.RedisCluster:
		if db := strings.TrimLeft(c.Database, "0"); db != "" {
			return errors.New("Redis 集群仅支持 DB 0")
		}
		c.Database = "0"
	default:
		return errors.New("Redis 连接模式无效")
	}
	if c.RedisMode != model.RedisSentinel {
		c.RedisMasterName, c.RedisSentinelUsername, c.RedisSentinelPassword = "", "", ""
	}
	c.HasRedisSentinelPassword = false
	nodes := make([]string, 0, len(c.RedisNodes))
	for _, address := range c.RedisNodes {
		host, port, err := net.SplitHostPort(strings.TrimSpace(address))
		number, parseErr := strconv.Atoi(port)
		if err != nil || host == "" || strings.ContainsAny(host, " \t\r\n/@") || parseErr != nil || number < 1 || number > 65535 {
			return errors.New("Redis 节点地址必须为主机:端口")
		}
		address = net.JoinHostPort(host, strconv.Itoa(number))
		nodes = append(nodes, address)
	}
	c.RedisNodes = nodes
	return nil
}
