# 后端架构

整体框架见 [项目框架](ARCHITECTURE.md)，维护规则见 [后端规范](BACKEND_STANDARDS.md)。

## 包与依赖

| 包                    | 职责与依赖                                                         |
| --------------------- | ------------------------------------------------------------------ |
| main.go（后端根目录） | 加载 config、创建 app、处理退出信号                                |
| app                   | 创建存储、各数据库引擎和 AI 客户端，注入业务模块并装配 HTTP |
| httpapi               | Gin 路由、单 JSON 解码、本机同源保护和错误映射；仅调用模块公开入口 |
| modules/connections   | 连接校验、分组、保存与 7 秒测试                                    |
| modules/metadata      | 显式连接与对象范围，目录读取 10 秒，Oracle DDL 30 秒                                      |
| modules/query         | 行数、30 秒超时、全进程 4 并发                                     |
| modules/databasesync  | 同引擎同步的只读检查、复制进度和全进程单任务限制                    |
| modules/redistools    | Redis 键浏览、命令、编辑和发布订阅                                  |
| modules/settings      | 分区校验、32 MiB 对象限制和 AI 配置脱敏                            |
| modules/ai            | 上下文校验、续写/优化/模型发现，共享 4 并发                        |
| model                 | 跨层命名结构、错误与只读定义                                       |
| mysql                 | MySQL 驱动、TLS、SQL 识别、元数据和结果编码                        |
| mariadb               | 独立连接生命周期，组合 MySQL 线协议与 MariaDB 元数据适配           |
| greptimedb            | 使用 MySQL 或 PostgreSQL 线协议，处理 GreptimeDB 语句、表结构和会话 |
| postgresql            | PostgreSQL 驱动、schema 元数据和结果编码                           |
| oracle                | Oracle 服务名、Schema 元数据、SQL/PLSQL、监控和同步                |
| dameng                | 达梦实例连接、Schema 元数据、DMSQL 查询和同会话批次 |
| plsql                 | Oracle 与达梦共用的过程块词法分析 |
| sqlserver             | SQL Server 登录、目录元数据、T-SQL 查询和同会话批次 |
| sqlite                | SQLite 本地文件连接、目录元数据和同会话批次 |
| redis                 | Redis 单机、哨兵、集群连接及键、命令、发布订阅                       |
| database              | 只按连接类型分派，具体实现由 app 注入                              |
| connection            | AES-GCM 密码与原子落盘                                             |
| statefile             | 版本、修订、同进程互斥与分区 JSON 原子替换                         |
| deepseek              | 官方 HTTPS 模型调用，不执行 SQL                                    |
| config                | 环境变量和目录解析                                                 |
| webui                 | 磁盘网页目录与 Gin 静态路由；不依赖业务模块                         |
| localization          | 请求语言选择、完整应用消息及动态错误模板，只依赖标准库，由 HTTP 层使用 |

modules 各自只依赖 model 与最小消费接口，不导入兄弟模块、驱动、Gin 或存储实现。app 创建一次 query/ai 服务，全请求共享其预算。架构测试递归约束依赖与 README/doc.go。

## 请求和资源生命周期

HTTP 层按 Accept-Language 为每次请求独立选择中英文，编码 JSON 错误和 SSE 系统提示时调用 localization；业务错误身份和状态码先按原有规则判定，再翻译展示文案。历史系统事件在返回副本中转换，不修改持久化原文、SQL、查询结果或模型回答，不设置进程级当前语言。

HTTP context 传入模块和驱动，保留取消、超时、游标与连接释放。API 默认只读，SQL 窗口显式允许写入。单语句和同会话批次共用并发预算，结果默认限 1000 行，显式行数最多 5000。SQL 编辑器显式跳过行数限制，所有查询仍使用约 8 MiB 结果预算。精确整数和 DECIMAL 保留文本。输入与状态码见 [接口列表](API.md)。

普通 JSON 请求限制 1 MiB，配置写入信封限制 32 MiB + 1024 字节。配置文件缺失可重建，现存文件严格 CAS，损坏或未知版本拒绝覆盖。密码不进入响应与日志；AI Key 仅保存在后端配置，响应脱敏。

Go 服务默认仅监听 127.0.0.1:18080，提供构建网页及 API。退出给予在途请求 5 秒结束时间。目录、启动、环境变量和测试入口见 [后端 README](../sql-studio-backend/README.md)。

Electron 项目的 `pnpm build` 构建 Vite dist 与 Go 后端，将网页复制到随包的 runtime/web，运行时通过 SQLDESK_WEB_DIR 指定目录。app 调用 webui.Register，以 Gin StaticFS/StaticFileFS 注册前端路由，API 命名空间优先；独立开发运行默认读取 `../sql-studio-frontend/dist`，Go 编译不要求生成网页资源。

rowstream 是引擎共用的导出游标扫描基础设施，只依赖 model 和 database/sql。MySQL、PostgreSQL 和 Oracle 的导出方法负责方言及只读事务，metadata 负责凭据、并发和期限，httpapi 编码 SSE。

modules/workspace 只依赖model和仓库消费接口；statefile 只实现当前分片、CAS索引提交及未引用内容回收。布局/范围是轻量索引，草稿与结果按SHA256独立保存，GET索引不解析返回所有结果，PUT响应也不回传结果。原子性边界为最后的索引替换，崩溃可能留下孤立内容但不会让索引指向尚未写完的内容；只使用当前 workspace-index 与内容分片。未引用内容异步回收，删除前重新核对最新引用。

MariaDB 与 GreptimeDB 复用 MySQL 客户端的连接生命周期。GreptimeDB 根据连接协议选择 MySQL 驱动或 pgx，仍以 GreptimeDB 类型注册。业务模块继续只消费 model 与自身接口。

## 数据库Agent

modules/agent与modules/agentlayout只依赖model/agent。agentstate、deepseek/agent分别实现持久化及官方模型流；app注入现有metadata/query，不引入第二个Go module或内部HTTP。详细边界见[Agent](AGENT.md)。

app为Agent和工作台分别装配独立引擎客户端，隔离连接开关、请求取消及活动租约；元数据与查询仍复用现有业务模块，Agent的query执行范围通过WithExecutor沿用同一4并发预算。物理连接只归属单次操作，返回前释放；模型生成及写入确认期间不保留数据库连接。

Agent 会话按内容分片保存，历史按修订号分页恢复。
