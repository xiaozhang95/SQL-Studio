# SQL Studio 接口列表

Swagger UI：开发时启动前后端后打开 `http://127.0.0.1:15173/swagger.html`；Go 从网页目录提供同源 `/swagger.html`。Electron 打包版由主进程分配本地服务端口。UI 资源随前端构建，不依赖 CDN。

Electron 的 `pnpm build` 将前端网页与 Go 程序一起打包，运行时通过 SQLDESK_WEB_DIR 指定随包网页目录。Gin 为 `/`、`/agent`、`/monitor` 和 `/sync` 提供同一份页面入口，分别展示工作区、AI 助手、监控指标和数据库同步。`/swagger.html` 提供文档页面，`/assets/*` 提供构建静态资源。这些页面和资源支持 GET 与 HEAD。`/api` 命名空间保留给下方接口，未知 API 返回 JSON 404。静态目录不列文件，丢失资源和未知页面路径返回 404。独立开发运行未指定 SQLDESK_WEB_DIR 时，从后端工作目录读取 `../sql-studio-frontend/dist`。

[OpenAPI 3.0 契约](../sql-studio-backend/internal/httpapi/openapi.json) 是字段、请求、响应及状态码的完整说明，运行时从 `GET /api/openapi.json` 获取。修改接口同步契约和本文件；Go 测试校验三者路由一致。

## 路由

路径均相对于 `/api`。开发时经 Vite 同源代理访问 Go。

| 方法   | 路径                                 | 说明                                                                   |
| ------ | ------------------------------------ | ---------------------------------------------------------------------- |
| GET    | `/health`                            | 服务健康（不测试数据库）                                               |
| GET    | `/workspace`                         | 读取 v2 工作区轻量索引                                                 |
| PUT    | `/workspace`                         | revision/index/drafts/results，CAS 增量内容提交                        |
| GET    | `/workspace/parts/{id}`              | 按64位SHA256读取草稿或结果，不执行SQL                                  |
| GET    | `/openapi.json`                      | OpenAPI 文档                                                           |
| GET    | `/connections`                       | 连接列表（无密码）                                                     |
| GET    | `/connection-groups`                 | 共享分组列表，包含空分组及默认分组                                     |
| POST   | `/connection-groups`                 | `{name}` 新建独立分组，返回 string[]                                   |
| POST   | `/connection-groups/rename`          | `{name,newName}` 原子重命名及更新成员，返回 `{groups,connections}`     |
| DELETE | `/connection-groups`                 | 删除分组，成员移入默认分组                                             |
| PATCH  | `/connections/{id}/group`            | `{group}` 移动连接，返回脱敏 Connection                                |
| PATCH  | `/connections/{id}/position`         | `{group, relativeTo?, position?}` 移动并排序连接，返回新的脱敏 Connection 列表 |
| POST   | `/connections`                       | 新增或更新连接                                                         |
| DELETE | `/connections/{id}`                  | 删除本地连接                                                           |
| POST   | `/connections/{id}/session`          | 打开/关闭连接或数据库，关闭等待底层连接释放                            |
| POST   | `/connections/pick-sqlite-file`      | 本机 Web 选择 SQLite 文件，取消时返回空路径 |
| POST   | `/connections/test`                  | 测试表单连接，返回版本                                                 |
| GET    | `/connections/{id}/databases`        | 数据库名称列表，Redis 返回逻辑库编号（含空库）                         |
| GET    | `/connections/{id}/monitor`          | 通过已保存连接读取实例或数据库统计                                     |
| GET    | `/connections/{id}/redis/keys`       | 用 SCAN 按模式浏览键                                                   |
| POST   | `/connections/{id}/redis/key`        | 读取键类型、TTL、大小及预览                                            |
| POST   | `/connections/{id}/redis/key/ttl`    | 使用 `ref` 读取剩余毫秒数，-1 为永久，-2 为已不存在                    |
| POST   | `/connections/{id}/redis/key/change` | 新增 Redis 字符串键，修改键名、值和 TTL，或复制、删除键                |
| POST   | `/connections/{id}/redis/command`    | 执行单条 Redis 命令                                                    |
| GET    | `/connections/{id}/redis/channels`   | 读取活跃频道、订阅者数及模式订阅数                                     |
| POST   | `/connections/{id}/redis/subscribe`  | 以 NDJSON 查看实时频道或模式订阅                                       |
| GET    | `/connections/{id}/schemas`          | 数据库内可访问的 schema（含空 schema）                                 |
| GET    | `/connections/{id}/tables`           | 表和视图列表，PostgreSQL 和 Oracle 视图附可选依赖                      |
| GET    | `/connections/{id}/procedures`       | MySQL/MariaDB 指定库中的可见存储过程                                    |
| GET    | `/connections/{id}/procedure`        | MySQL/MariaDB 指定过程的参数与定义                                      |
| GET    | `/connections/{id}/functions`        | MySQL、MariaDB、PostgreSQL 指定范围内的可见函数                         |
| GET    | `/connections/{id}/function`         | 函数参数、返回类型与定义                                                |
| GET    | `/connections/{id}/columns`          | 字段列表，MySQL 协议文本列附可选字符集和排序规则，SQL Server 字符列附排序规则 |
| GET    | `/connections/{id}/indexes`          | 索引列表，含唯一性、类型及按顺序排列的字段                             |
| GET    | `/connections/{id}/foreign-keys`     | 外键列表，含引用对象、字段映射和更新、删除规则                         |
| GET    | `/connections/{id}/ddl`              | 对象创建语句，包含可用的表和视图定义                                   |
| GET    | `/connections/{id}/export-data`      | `database`、`table` 必填，SSE 分批只读表数据 rows/done/error，支持取消 |
| POST   | `/database-sync/databases`           | 读取受支持同步引擎连接的可见用户库                                     |
| POST   | `/database-sync/check`               | 同引擎同步的只读检查                                                   |
| POST   | `/database-sync/run`                 | 创建目标库，流式返回同步进度                                           |
| POST   | `/connections/{id}/query`            | 执行一条 SQL                                                           |
| POST   | `/connections/{id}/query-batch`      | MySQL、MariaDB、PostgreSQL、Oracle、达梦、SQL Server 和 SQLite 同一会话执行，NDJSON 返回回执 |
| GET    | `/state/{section}`                   | 读取配置分区                                                           |
| PUT    | `/state/{section}`                   | 按修订号保存配置                                                       |
| POST   | `/ai/assist`                         | SQL 续写或优化                                                         |
| POST   | `/ai/models`                         | 获取服务商模型列表                                                     |
| DELETE | `/ai/config`                         | 清除 AI 配置并关闭续写                                                 |

## 公共约定

JSON 与 SSE 请求可发送 `Accept-Language: zh-CN` 或 `en-US`，支持语言范围与 q 权重，未提供或无法匹配时默认简体中文。响应以 Content-Language 标明所选语言，并设置 Vary: Accept-Language。应用错误、导出流错误、Agent 系统状态、停止与继续确认提示按请求语言返回；读取历史时只转换响应中的系统事件。SQL、字段与行数据、用户命名、模型回答及未知的数据库/系统原始错误保留原文，状态码、字段名和持久化格式不随语言变化。

`appearance` 分区的 data 为 `{theme, fontSize, language}`，theme 支持 system/light/dark，fontSize 支持 small/standard/large，language 支持 zh-CN/en-US。前端只应用包含三个有效值的当前格式；主题、字号和语言通过同一次显式保存提交。状态接口保持原有版本化信封和修订冲突约定，存储说明见 [用户状态配置](USER_STATE.md)。

成功直接返回 JSON，错误为 `{"error":"原因"}`。已识别的 SQL 语句或 Redis 命令错误附加 `statementError: true`，供工作台在本次回执中展示。输入/数据库/AI 上游错误 400，跨站或非本机 Host 403，连接不存在 404，配置修订冲突 409，并发超限 429，模块未装配 503。仅面向本机单用户，不提供开放 CORS。

请求必须为单个 JSON 对象；null、未知顶层字段和多个 JSON 对象返回 400。普通 JSON 请求上限为 1 MiB，`query` 和 `query-batch` 均为 32 MiB。超出相应路由的 JSON 请求体上限返回 413，`error` 包含本地化上限。配置 PUT 的 HTTP 信封上限为 32 MiB + 1024 字节，data 对象最多 32 MiB。

## 请求与行为边界

- **连接**支持 `mysql`、`mariadb`、`postgresql`、`oracle`、`dameng`、`sqlserver`、`sqlite`、`greptimedb` 和 `redis`。TCP 连接必填 `name`、`host`、`port`（1–65535），GreptimeDB 未启用鉴权时 `username` 和密码可留空，Redis 用户名可留空以使用 default 用户，初始逻辑库为空时为 0。SQL Server 的 `sqlServerAuth` 在 TCP 下默认 `password`，LocalDB 下默认 `windows`。传 `windows` 时使用后端进程的 Windows 账户，并忽略 `username` 和 `password`。其余 TCP 连接需要用户名。`type` 省略或为空按 `mysql`，`group` 留空归入默认分组。PostgreSQL、SQL Server 和 GreptimeDB 的维护库分别默认 `postgres`、`master` 和 `public`。Oracle 的 `database` 是服务名，默认 `FREEPDB1`。更新传 `id`，密码留空保留原值，切换为 Windows 身份验证时清除原密码，响应以 `hasPassword` 表示是否有密码。测试最长 7 秒。SQL Server TCP 始终加密，`tls` 控制证书验证。SQL Server LocalDB 在 `host` 使用 `(localdb)\实例名`，使用本机管道和请求选定的认证方式，忽略端口和 TCP 证书选项。
- **分组**：名称去首尾空白，拒绝空名称、控制字符、重名；默认分组为固定回退项，不可重命名。空分组独立保存，连接表单输入新分组后保存也会登记。重命名更新全部成员。删除接收 `{name}`，将成员移回默认分组并返回 `{groups,connections}`。删除默认分组返回 400，写入失败保留原状态。移动只修改归属，不打开/关闭数据库会话、不修改凭据；不存在连接/原分组返回 404，不存在移动目标返回 400。
- **GreptimeDB 协议**支持 `greptimeProtocol: "mysql" | "postgresql"`，省略时使用 MySQL。两种协议的默认端口分别为 4002、4003，查询范围都通过 `database` 指定。
- **SQLite 文件选择**由 Web 页面同源 POST `{}` 触发，须提供与 Host 一致的 Origin，服务监听地址和请求对端均须为回环地址。每次只打开一个系统文件选择器，最多等待 2 分钟。返回 `{filePath:string}`，用户取消时为空字符串。请求不接受文件、目录或命令参数。
- **SQLite 连接**使用 `{type:"sqlite", name, filePath, group?, id?}`。路径指向后端所在机器上的已有文件，固定使用 `main`，没有单独的 `schema`。后端须监听回环地址，测试和元数据使用只读文件连接。写入和同会话批次须显式允许写入。
- **元数据**：按显式 id/database/table 取对象，最长 10 秒，不以当前前端页面推断目标。
- **索引**返回 `name`、`unique`、`type`、可选的 `primary` 及 `columns`。列项为 `{name,position,prefixLength,order}`，位置从 1 开始，顺序为 `A`、`D` 或空字符串。MySQL 和 MariaDB 的主键索引名为 `PRIMARY`，表达式字段的 `name` 为空。PostgreSQL 保留实际索引名，以 `primary` 标记主键，`name` 保存索引列定义（含表达式），`prefixLength` 为 `null`。无索引返回空数组。
- **外键**按显式 `database`、`table` 读取，返回 `name`、`referencedSchema`、`referencedTable`、`onUpdate`、`onDelete` 和按定义顺序排列的 `columns`（`{name,referencedName}`）。MySQL、MariaDB、PostgreSQL、Oracle、达梦和 SQLite 支持外键读取。无外键或引擎未实现外键读取时返回空数组。
- **查询** `{"database":"","sql":"SELECT 1","limit":1000,"allowWrite":false}`。每次仅一条 SQL，默认只读。`limit <= 0` 时默认返回 1000 行，显式行数最多 5000。`unlimitedRows: true` 跳过应用行数上限，优先于 `limit`，保留原 SQL 和约 8 MiB 结果预算。每条 30 秒，共享 4 个并发槽。`rows` 为二维数组，整数和 DECIMAL 使用文本，保留 NULL 和重复列名。`truncated` 表示截断。显式写入自动提交，取消后已提交的写入保留。单元格更新可传 `matchRows: true`，使 MySQL/MariaDB 的 UPDATE 将匹配行数作为 `affectedRows`。该选项默认关闭，PostgreSQL 使用原生计数。
- **配置**：分区名匹配 `^[a-z][a-z0-9-]{0,47}$`。GET 返回 `{schemaVersion:1,revision,updatedAt,data,extensions?}`，缺失时 revision=0、data=null。PUT 提交 `{revision,data:{...}}`；现存分区严格比较修订号，缺失文件允许按当前会话修订连续重建。损坏和未知版本拒绝覆盖。
- **AI 配置**：ai-models 分区使用 `{configurations:[{id,provider,model,modelName,apiKey}],activeId,completionEnabled?}`，最多 64 条。model 是实际调用 ID，modelName 为显示名称。相同供应商与模型 ID 不得重复。编辑空 Key 保留该行原值，完整列表一次 CAS 保存，空数组清空。仅支持列表格式。activeId 是 SQL 工具栏与 AI 助手共享的默认记录 ID，可从系统设置模型列表或 AI 助手切换。列表非空且 activeId 为空时，读取和调用使用首条可用记录，保存时写入该 ID。响应逐行清除 Key。DELETE 提交 `{revision}` 清空记录并关闭补全。
- **AI 调用**：assist 的 action 为 complete/optimize，分别使用 prefix/suffix 或 sql，可附 document、database、table、tables。SQL 三字段合计最多 48000 字节，document 最多 64000 字节，最多 12 表/每表 128 字段。提供 connectionId 时后端解析名称与引擎，忽略客户端伪造的 connection。续写 12 秒，优化 30 秒，模型发现 10 秒，共享 4 并发。不执行生成 SQL，不发送数据库密码或查询结果。模型发现使用本次 Key，或在空 Key 时以 configId 精确指定记录，未知记录拒绝。发现列表在前端无已有选择时默认选中第一项，由用户确认并保存为记录。SQL 和 AI 助手调用当前默认记录。

会话控制 POST `/connections/{id}/session` 接收 `{open:boolean,database?:string}`；省略 database 为整个连接，指定库名只关闭该库。关闭取消在途请求并等待本服务驱动连接释放，超时或失败不返回成功；关闭后请求拒绝，显式打开会测试真实连通性。不会删除保存的连接，也不会终止其他客户端会话。

Redis 的逻辑库列表、监控和发布订阅使用实例范围，关闭整个连接时停止。关闭单个逻辑库会拒绝针对该库的键操作、命令及切入该库的 SELECT。

普通状态接口拒绝 `connections`、`workspace-index` 和 `ai` 分区。连接及工作区通过各自的专用 API 读写，`master.key` 不通过接口返回。

`GET /connections/{id}/ddl` 按显式数据库和对象身份读取定义。Oracle DDL 的期限为 30 秒，其他引擎为 10 秒。请求取消会传递至驱动。

PostgreSQL 表名使用完整的 `"schema"."table"`。DDL 提供目录结构参考，分区子表和外部表返回错误。查询和 AI 辅助请求可携带 `schema`，PostgreSQL 查询验证 USAGE 后设置本次连接的搜索路径。MySQL、MariaDB 和 GreptimeDB 查询使用数据库范围，拒绝非空的独立 `schema`。GreptimeDB 接受单条 SQL 或 TQL。MySQL 协议执行双引号 `USE` 时转换为反引号写法，PostgreSQL 协议使用原语句。返回原始表或视图 DDL。目录缺少视图字段时，字段接口返回协议中的列名和类型，未知的可空性及其他目录属性留空。

Oracle 使用配置的服务名作为 `database`。对象标识为完整的 `"OWNER"."OBJECT"`，查询的可选 `schema` 设置该次 Oracle 会话的 CURRENT_SCHEMA。默认只读接受 SELECT 和查询型 WITH，在 Oracle 只读事务中执行。显式写入允许单条 DML、DDL、完整 PL/SQL 块，或带 `WITH FUNCTION`／`WITH PROCEDURE` 声明的查询。表预览使用 Oracle 的 `FETCH FIRST 1000 ROWS ONLY`。查询编码保留 NUMBER 精确文本及 RAW/BLOB 十六进制。

达梦连接的 `type` 为 `dameng`，默认端口 5236，认证使用用户名和密码。保存和测试时清空 `database`，不接受 `tls: true`。库列表返回已连接实例提供的数据库名，查询的 `schema` 设置本次会话的对象解析范围。对象标识为 `"SCHEMA"."OBJECT"`。支持字段、索引、外键、表和视图 DDL，以及同一会话的 SQL 批次。表预览使用 `ROWNUM <= 1000`。默认只读查询使用服务端只读事务，整数和精确小数以字符串返回。

SQL Server 对象使用 `[schema].[object]`。Schema 由元数据和界面用于浏览，查询中未限定的对象按服务器规则解析。只读请求仅接受单条 SELECT 或查询型 CTE。查询 API 每条 `sql` 接收一个服务端 T-SQL 批次，客户端先移除分隔符 `GO`。

SQL 编辑器运行及重新执行传 `allowWrite: true` 和 `unlimitedRows: true`，按原 SQL 执行，包括语句自带的行数限制。打开或刷新表数据使用方言对应的 1000 行只读预览。Oracle 使用 `FETCH FIRST 1000 ROWS ONLY`，达梦使用 `ROWNUM <= 1000`，SQL Server 使用 `TOP (1000)`，其余 SQL 引擎使用 `LIMIT 1000`。PostgreSQL 和 MariaDB 支持各自方言的 `RETURNING`，返回的列与行作为结果集。`truncatedBy` 可区分行数上限（`row-limit`）、结果大小上限（`byte-limit`）和超限首行（`oversized-row`）。首行超出预算时，`rowPreview` 单独返回最多前 8 列的文本预览，每列最多 512 UTF-8 字节，`shortened` 标示值是否截短，`value: null` 继续表示 SQL NULL。

MySQL 和 MariaDB 在显式写入路径读取 `CALL` 和 `EXECUTE` 的结果集。第一个数据集使用常规结果字段，后续数据集按顺序放在可选的 `additionalResults` 中。同条语句的结果集共享行数与大小预算，超限导致整个后续数据集省略时返回 `resultSetsTruncated: true`。这两类语句成功但没有数据列时，`writeFeedbackUnavailable: true` 表示驱动游标未提供影响行数和插入 ID，调用者应把该结果显示为成功回执。

批次接收 `{database, schema?, statements, allowWrite: true, limit?, unlimitedRows?}`，最多 10000 条，共享 4 个查询槽，每条 30 秒、整批 30 分钟。`unlimitedRows` 的默认值及行数策略与单语句一致，作用于批次中的每条语句。PostgreSQL、Oracle 和达梦通过 `schema` 设置初始对象范围。每个 NDJSON `statement` 事件包含零基 `index` 和 `result` 或 `error`。已识别的语句错误附 `statementError: true`，MySQL、MariaDB、SQL Server 执行后切库时附 `database`。遇到语句错误停止并发送 `done`，流开启后出现批次错误发送 `error`。每批独立物理连接，脚本内共享会话设置、临时对象与显式事务。PostgreSQL、Oracle、达梦、SQL Server 和 SQLite 在成功执行全部语句后检查事务，未结束的事务回滚并返回错误。已提交的写入保留。

单条请求与批次按请求语言展示应用设置的语句超时、批次超时或会话初始化超时。单条请求或批次流开启前的超时返回 HTTP 400。批次流内沿用对应语句或批次错误事件。

MySQL 和 MariaDB 默认只读请求仅接受查询类语句及 USE，并在数据库访问前拒绝 DDL、事务控制、SET、CALL 等非查询语句和可执行版本注释（含 MariaDB 的 `/*M!`），避免 DDL 隐式提交绕过只读事务。字符串内的注释文本、普通注释及优化器提示保持可查询。显式 allowWrite=true 的对象/数据操作不受此只读入口限制。

## 视图、函数与存储过程

视图设计复用 `GET /connections/{id}/ddl` 和显式允许写入的单语句查询接口。PostgreSQL 返回普通视图的已保存选项，供编辑器保留。MySQL 和 MariaDB 返回服务器原始视图定义。

两个过程接口均要求 `database`，定义接口另需 `name`。列表返回 `[{name,comment}]`，定义返回 `{name,comment,parameters,ddl}`，参数顺序以 `position` 为准，另含 `name`、`mode`、`type`。账号能发现过程却无法读取定义时，`ddl` 为空字符串。接口读取目录和定义，调用由 SQL 工作台处理。

`GET /connections/{id}/functions` 和 `GET /connections/{id}/function` 分别读取函数列表和定义，均要求 `database`。PostgreSQL 还要求 `schema`。详情请求传入列表项的 `id` 作为 `functionId`。列表项为 `{id,name,signature}`，MySQL 和 MariaDB 以函数名作为 ID，PostgreSQL 以当前库中的 OID 字符串标识重载。详情另含 `comment`、`returnType`、有序 `parameters` 和 `ddl`。参数可带 `castType`，供调用草稿将具体类型的输入值显式转换。可见范围由数据库权限决定，MySQL 和 MariaDB 无权读定义时 `ddl` 为空。请求继承目录读取的超时和取消。

## 流式转储

流式 SQL 转储适用于 MySQL、MariaDB、PostgreSQL 和 Oracle。

`GET /connections/{id}/export-data` 必须携带 database/table。响应为 text/event-stream，data JSON 的 type 为 rows（result 为普通 QueryResult，无截断）、done 或 error（error 字符串）。只有 done 表示成功，约每 10 秒发送注释心跳。断开取消，后端独立限制 2 路并发、30 分钟和单行 8 MiB。客户端分批写入文件，失败或取消时放弃文件。数据库/Schema 导出顺序读取各表，不提供全库同一时间快照，不包含例程、触发器、事件、授权及外部类型/函数依赖。

## 数据库监控

`GET /connections/{id}/monitor?database=...` 使用已保存连接的认证信息读取统计。MySQL 和 MariaDB 返回实例连接、线程、查询、连接失败、网络流量和运行时间。PostgreSQL 还统计库级事务、缓存、大小、死锁、临时文件写入和行变更，GreptimeDB 汇总表、主分片、估算行数、磁盘和写入缓冲占用及 SST 文件数。PostgreSQL 和 GreptimeDB 使用可选 `database`，省略时使用连接默认库。Oracle 使用服务名作为范围，统计登录用户的表、视图、索引和无效对象，具备 `V$SESSION` 权限时追加当前容器中的用户会话。响应包含实际数据库名（实例级为空）、UTC 采样时间 sampledAt 和 metrics 列表，每项包含稳定的 key 和十进制字符串 value。接口执行固定的只读系统查询，超时 10 秒。各引擎可附带 details:{version,role,identity,sections:[{key,fields:[{key,value}]}],warnings?}，身份和状态字段保持文本，不含凭据。可选服务器变量或扩展目录失败保留基础 metrics，并返回提示；基础采样失败仍返回错误。MySQL/MariaDB 从全局状态/变量读取语句、连接、网络、InnoDB 和配置；PostgreSQL 增加会话可见性、锁、扫描、维护与统计重置；GreptimeDB 扩展构建和主分片存储/累计活动，缺失统计保持未知。前端按实际间隔计算累计计数速率，首点与重置断开，不新增采样或写入接口。

## Redis 查询

`redisMode` 可为 `standalone`、`sentinel` 或 `cluster`，省略按单机。哨兵模式的 `host` 和 `port` 指首个哨兵，设置 `redisMasterName`，可传独立的 `redisSentinelUsername` 和 `redisSentinelPassword`。集群模式的 `host` 和 `port` 指首个种子节点，逻辑库固定为 0。两种模式均可在 `redisNodes` 中附加 `host:port` 地址。哨兵密码独立加密，响应以 `hasRedisSentinelPassword` 标识。键扫描的 cursor 原样回传，集群游标绑定主节点拓扑和筛选条件。集群监控用 `redis.node` 标识采样主节点。

所有 Redis 路由使用已保存的 Redis 连接。键和命令接口接受十进制字符串 `database`，省略时使用保存的初始编号。频道、订阅与监控使用实例范围。

- 键列表接受 `cursor` 和 `pattern`，初始游标为 `0`。服务器返回 `{keys:[{name,ref}],cursor}`。游标回到 `0` 表示扫描结束。集群扫描范围变化导致旧游标失效时返回 HTTP 409，从 `cursor=0` 重新开始。每一页可能为空，也可能返回重复的键。二进制键使用 Base64 显示，`ref` 为可逆的 URL 安全 Base64。预览请求为 `{database,ref}`，返回 `type`、毫秒 `ttlMillis`（`-1` 表示永久）、字节或元素 `size`（`-1` 表示未提供）、`preview` 、`truncated` 和 `editable`。
- 键修改接受 `{database,ref,action}`。`create` 新建字符串键，`value` 编辑完整 UTF-8 String/List/Set/Hash/ZSet（集合最多 50 项），`valueType` 缺省 string，必须匹配当前类型。`target`、`value` 和 `before` 分别限制为 16 KiB，按 UTF-8 字节计算。String 的 `value` 为原文，List/Set 为 JSON 字符串数组，Hash/ZSet 为 `[字段或成员,值或有限分数字符串]` 的 JSON 数组；集合不能为空，Set 成员和 Hash/ZSet 字段或成员不可重复。集合编辑必须携带原始 `preview` 作为 `before`，String 可选；WATCH 检查旧值与类型，保留未显式修改的 TTL，可随 `target` 一并改名。`ttl` 使用 0–315360000 的整数秒，0 表示永久；`rename`、`copy` 和 `delete` 继续可用。rename 可携带 TTL，在监视源键及目标键后同事务提交改名和过期时间；省略则保留原期限。复制及重命名需要 `target`，现有目标键会保留。截断、二进制及 Stream 值不直接编辑，键名和 TTL 可独立修改。
- 命令请求为 `{database,command}`。命令文本上限为 64 KiB，按 UTF-8 字节计算，超限返回带明确原因的 400。支持引号、转义和 `SELECT`，以 `{database,output,truncated,result}` 返回逻辑库、终端文本和查询结果表。结果表最多 1000 行，受输出大小限制，空值以 JSON null 表示，整数使用十进制字符串。GET、SET 等常用非阻塞命令按连接和逻辑库复用连接，阻塞及其他命令按请求使用独立客户端。依赖持续会话的事务、认证及订阅指令通过其他入口处理。Redis ACL 决定允许执行的命令。
- 频道列表接受可选 `pattern`，显示最多 200 个活跃频道及其直接订阅者数量，并返回实例模式订阅数。订阅请求为 `{channel,pattern}`，`pattern` 为布尔值。NDJSON 事件按 `ready`、`message`、`heartbeat` 和 `error` 识别，消息包含 `channel`、`payload` 和可选 `truncated`，断开请求释放订阅。
- Redis 不提供 AI 续写和 SQL 优化；`POST /ai/assist` 对 Redis 连接返回不支持的数据库引擎错误，不调用模型。编辑器和命令行只提供本地命令候选及用法提示。
- 监控沿用 `/connections/{id}/monitor`，单次 Redis `INFO` 读取客户端、命令/秒、内存/RSS/峰值/数据集/开销/上限/碎片率、阻塞与拒绝连接、网络字节速率与累计流量、累计命令、过期/淘汰键及查找命中率。可选 `redis` 对象包含 `version/mode/role/runId`、`sections:[{key,fields:[{key,value}]}]` 和 `keyspaces:[{database,keys,expires,averageTtlMillis}]`，后者计数与 TTL 均为十进制字符串，TTL 单位为毫秒。`keyspaces:null` 表示未返回统计，`[]` 表示无非空逻辑库；`redis_keys` 汇总本节点所有返回逻辑库的键数。状态仅返回已定义的 INFO 字段，不返回服务器文件路径或任意模块输出；不执行 SCAN/CONFIG、不汇总集群其他节点。字段含义参照 [Redis INFO](https://redis.io/docs/latest/commands/info/)。

## 数据库同步

同步支持 MySQL、MariaDB、PostgreSQL、Oracle 和 GreptimeDB。源和目标必须是同一类型。`databases` 接收 `{connectionId}` 或 `{external}`。check 和 run 接收 `sourceDatabase`、`targetDatabase`、`structure`、`data` 和 `createDatabase`，两端各自从已保存连接 ID 和外部连接二选一。外部连接接受 `{type?,host,port,username?,password?,tls?,database?}`，省略 type 为 MySQL。只有 GreptimeDB 允许空用户名。PostgreSQL 和 GreptimeDB 可指定维护库，默认分别为 postgres 和 public。Oracle 连接字段 `database` 是服务名。凭据仅用于当前请求，TLS 沿用连接的证书验证。

MySQL、MariaDB、PostgreSQL 和 GreptimeDB 需要尚未存在的目标库，`structure` 和 `createDatabase` 均为 true，run 重新检查后排他创建目标库。GreptimeDB 通过 MySQL 协议同步。Oracle 的 `sourceDatabase` 和 `targetDatabase` 是 Schema 名称，目标须由目标账号拥有且为空，`createDatabase` 为 false。全部引擎的 check 仅读取，返回 `{tables,skippedViews}`，Oracle 另返回 `existingTarget: true`。run 的 Oracle 进度同样带 `existingTarget: true`，`created` 为 false。各引擎复制可访问的普通表，视图计入跳过数量。复杂对象和依赖见[数据库说明](DATABASES.md)。

run 按 NDJSON 返回 heartbeat、progress、done 或 error。progress 中的 phase 为 checking、created、structure、data 或 table_done，并提供可选 table、created、completed、tables、skippedViews 和 rows。只有 done 表示成功。断开或取消会停止后续传输，已经写入的目标库、结构和批次保留。最后一个在途批次可能已经落库，界面计数表示已收到回执的记录数。单进程同时执行一个任务，最长 30 分钟。

## 工作区

`GET /workspace` 返回 `{revision,index}`。`index.version` 为 2，`tabs` 保存页面元数据及 `draftRef`、`resultRef`，索引同时保存活动页、布局和执行状态。缺少当前索引时返回空工作区。`GET /workspace/parts/{id}` 按 64 位 SHA-256 十六进制散列读取 `{sql}` 草稿或 `RunState` 结果，无内容引用为空字符串。缺失返回 404，校验失败返回 400，成功响应使用 `Cache-Control: no-store`。

PUT /workspace 接受 {revision,index,drafts:{pageId:sql},results:{pageId:RunState|null}}。索引中原ref必须匹配当前版本，新增页须提供草稿；服务生成新ref，全部内容写入后才严格CAS提交索引。返回新revision/index，冲突409，失败保留旧索引。每份内容32MiB，请求96MiB+1MiB；布局与未变化内容不传全文。删除标签时从 `index` 移除对应记录。模块不可用返回 503。

只读写当前索引和分片。后台最多每 5 秒安排一次回收，清理超过 24 小时的未引用分片，并将未引用内容控制在 128 MiB 回收目标内。已引用内容保留。

## 数据库 Agent

| 方法   | 路径                           | 说明                                                                    |
| ------ | ------------------------------ | ----------------------------------------------------------------------- |
| GET    | `/agent/sessions`              | 会话索引                                                                |
| POST   | `/agent/sessions`              | 创建会话，{ensure:true}仅在空列表原子创建默认会话                       |
| GET    | `/agent/sessions/{id}`         | 分页读取会话事件                                                        |
| DELETE | `/agent/sessions/{id}`         | 删除空闲会话                                                            |
| PATCH  | `/agent/sessions/{id}`         | {title}重命名空闲会话，返回更新后的索引信息                             |
| POST   | `/agent/chat`                  | SSE思考、工具与回答                                                     |
| POST   | `/agent/write-confirmation`    | {approvalId,allow} 确认或取消当前待执行写入                             |
| POST   | `/agent/continue-confirmation` | {approvalId,allow} 确认或停止当前继续请求，确认令牌按用途隔离且只用一次 |
| GET    | `/agent/workspace`             | 恢复Agent布局                                                           |
| PUT    | `/agent/workspace`             | CAS保存Agent布局                                                        |
| GET    | `/agent/settings`              | 读取共享DeepSeek脱敏配置                                                |
| PUT    | `/agent/settings`              | 用 `{configId}` 选择已添加模型                                          |
| DELETE | `/agent/settings`              | 清除共享DeepSeek配置                                                    |

同源 `/api/agent` 路由复用单进程服务；Chat 请求 `{sessionId,message,mode?}`，SSE data为JSON，最后done表示结束，error不代表成功。会话布局PUT要求{revision,state}，冲突409；设置与 SQL 续写共用新 ai-models 列表，Agent 设置 PUT 只接收 `{configId}` 切换已添加的模型记录。只读查询使用 `allowWrite: false`、上限 100 行，与 SQL 窗口共享 4 路数据库查询预算。Agent 自身有 2 路执行名额，接收提问前检查，等待确认时释放，获准后重新获取。

消息与草稿按 UTF-8 字节计算，单条最多 256 KiB。超过 64 KiB 的输入、超过 32 KiB 的单次工具结果和可压缩的上下文会发送 `continue_confirmation`，携带 `approvalId`、`kind` 和 `detail`。当前后端发出 `input`、`result` 或 `context`。同意后仅继续对应步骤，拒绝以 `stopped` 和 `done` 结束。列库时连接读取失败返回含 `warning` 和 `connectionId` 的 `tool_result`，同批其他工具继续走各自的流程。其他工具失败返回含 `warning` 的 `tool_result`，跳过同批后续工具，并把警告与已取得的结果交回模型。模型可在已确认范围内重新规划一次只读操作。写入失败或恢复阶段再次失败时，仅请求模型总结。会话处理错误通过 `error` 和 `done` 结束。

Agent数据库连接与工作台会话状态独立，只复用已保存的连接配置和进程查询并发预算。每次数据库操作结束（含失败、取消）即释放物理连接；不改变工作台打开/关闭状态，也不要求先在工作台打开连接。Agent会话保存目标，不保留物理连接，等待模型回复和用户写入确认期间不占用连接。

会话详情默认返回 `events`、`busy`、`revision`、`eventVersion` 及可选的 `nextOffset`。本轮执行及最终保存期间 `busy` 为真。后续请求携带 `offset`、`revision`、`eventVersion`，版本变化返回 409。每页最多 256 个事件、约 256 KiB，较大的单条事件独占一页。当前 v2 会话按内容散列保存消息和事件，每个分片上限 32 MiB。

会话重命名去除首尾空白，限 1–80 字符且不含控制字符。手动命名持久保存，优先于首条消息生成的标题。会话索引、详情和重命名响应可包含布尔字段 `customTitle`，表示名称是否由用户指定。前端仅翻译明确为非手动命名的空闲默认标题。首次空历史及删除最后一条后，前端调用 ensure 创建并选中默认会话，此操作只保存会话记录。

Agent操作模式：POST /api/agent/chat 的 mode（readonly默认，write为完全访问模式，允许非删除数据及结构操作）。任何模式拒绝DELETE/DROP/TRUNCATE/REPLACE及删除性DDL；删除仅提供命令及风险提示，不自动执行。刷新和往返工作台恢复上次确认的模式。支持单条INSERT/UPDATE/CREATE/ALTER/COMMENT及表达式和子查询；多语句、存储程序、动态SQL不执行，以防绕过删除限制；取消不保证回滚。查询回答提示生成真实二维JSON表格，前端校验后展示，支持导出当前已加载结果xlsx，截断明确提示。
