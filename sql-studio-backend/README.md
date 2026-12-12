# SQL Studio 后端

[包索引](internal/README.md) · [后端规范](../docs/BACKEND_STANDARDS.md) · [后端 skill](../.agents/skills/sql-studio-backend/SKILL.md)

Go + Gin 模块化单体：一个 Go module、进程和 HTTP 服务，连接管理、数据库对象、SQL 查询为独立业务模块。每个模块维护自己的入口、最小消费接口、规则、README、包注释和测试；模块之间不直接导入，app 在进程内注入具体实现。

根目录 [main.go](main.go) 为唯一启动入口，只加载配置、创建 app 和处理退出；`internal/app` 装配模块和生命周期；`internal/httpapi` 负责路由、参数与响应；`internal/modules` 按业务拆分；`internal/model` 是共享契约；`internal/database` 分派 SQL 引擎，Redis 由 `internal/redis` 单独实现；`internal/connection` 负责加密连接仓库；`internal/config` 读取环境变量。依赖与请求边界见 [架构说明](../docs/BACKEND_ARCHITECTURE.md)，HTTP 契约见 [API](../docs/API.md)。

## 启动

从仓库进入后端目录，使用原生命令：

```sh
cd sql-studio-backend
go run main.go
```

服务监听 `127.0.0.1:18080`，日志直接输出终端，Ctrl+C 退出并给予在途请求 5 秒结束时间。当前不提供启停脚本、后台 PID、日志文件和部署配置。

开发时从后端根目录启动，网页目录为 `../sql-studio-frontend/dist`。连接、密钥和布局配置默认保存在 `~/.sql-studio-dev/state/`，Windows 路径为 `%USERPROFILE%\.sql-studio-dev\state`。Electron 打包后端的默认环境为 production，配置位于 `~/.sql-studio/state/`。`SQLDESK_ENV=development|production` 可显式选择环境，目录覆盖参数优先，已有文件不自动迁移。没有保存连接时可在网页创建。数据库范围见 [数据库支持](../docs/DATABASES.md)，可选的 MySQL 首次连接参数见 [运行配置](internal/config/README.md)。

## 桌面打包与网页目录

在 [Electron 项目](../sql-studio-electron/README.md#调试与打包)执行 `pnpm build`，统一构建当前前端与 Go 后端，再生成桌面分发产物。前端网页放在随包的 runtime/web，桌面主进程通过 SQLDESK_WEB_DIR 指定该目录，并管理后端的端口与生命周期。

Go 服务从磁盘目录提供 `/` 工作台、`/swagger.html` 文档和静态资源。独立开发运行时，网页目录默认相对于后端工作目录为 `../sql-studio-frontend/dist`；SQLDESK_WEB_DIR 可指定其他目录。开发调试通常直接使用 Vite 页面，无需提前构建 dist。

监听地址默认 `127.0.0.1:18080`，可通过 `SQLDESK_ADDR` 指定其他地址（例如 `127.0.0.1:18081`）以避开已有服务；不会自动停止已有进程。

显式配置的相对目录以启动工作目录为基准。日志和保存错误包含实际 PID 和程序路径。出现 Access is denied 或双击退出时见 [启动失败与配置保存提示](../README.md#启动失败与配置保存提示)。

静态网页的文件、目录与 HTTP 方法边界见 [webui](internal/webui/README.md)。Go 编译和普通测试不要求预先生成前端 dist。

## 检查

在 `sql-studio-backend` 直接执行：

```sh
gofmt -w .
gofmt -l .
go test -count=1 ./...
go vet ./...
go build ./...
```

`gofmt -l .` 应无输出。普通测试只用临时目录和替身；架构测试独立约束模块导入方向及递归包文档，不依赖 Node。`go build ./...` 不覆盖当前运行的二进制。不保留检查包装脚本，有效回归归入 Go 测试。

真实 MySQL 测试位于 `tests/integration`，默认跳过；需要时在终端设置 `SQLDESK_INTEGRATION=1` 及实际连接环境变量，再运行 `go test -count=1 ./...`。它只操作随机创建的 `sqldesk_test_<随机ID>` 临时库，结束清理；运行后移除本次设置的环境变量。重构不改变 HTTP 契约、凭据格式和数据目录。

PostgreSQL 由 internal/postgresql 独立实现，经 internal/database 分派；维护库、能力范围和 schema 身份见 [数据库支持](../docs/DATABASES.md)。真实 PostgreSQL 回归设置 `SQLDESK_PG_INTEGRATION=1` 和 `SQLDESK_PG_PASSWORD`，通过 `SQLDESK_PG_PORT` 指定本机测试端口，默认 5432，使用 postgres 账号及 postgres 数据库；测试创建随机 schema 并在结束时清理。默认测试使用替身，不连接真实数据库。

MariaDB 11.4 由 internal/mariadb 独立组装，共用 MySQL 线协议。真实回归：设置 SQLDESK_MARIADB_INTEGRATION=1、SQLDESK_MARIADB_PASSWORD，可选 SQLDESK_MARIADB_HOST/SQLDESK_MARIADB_PORT（测试默认 127.0.0.1:3307），执行 `go test -count=1 -v ./tests/integration -run TestMariaDBIntegration`。仅创建随机 sqldesk_mariadb_ 临时库，覆盖真实元数据、精确值、RETURNING、6102 行流式读取、只读边界、取消及关闭重开，并验证清理；不读取现有业务表。

GreptimeDB 通过 MySQL 或 PostgreSQL 线协议读取对象并执行 SQL/TQL。真实回归覆盖视图投影字段及双引号 `USE`，隔离实例和启用方式见[集成测试](tests/integration/README.md)。

Oracle 由 [internal/oracle](internal/oracle/README.md) 使用纯 Go 驱动接入。容器配置和服务名见 [Oracle 连接说明](../docs/DATABASES.md#oracle)。隔离联调运行 `go test -count=1 -v ./internal/oracle -run TestOracleIntegration`，测试账户和端口通过该包文档列出的环境变量指定。
