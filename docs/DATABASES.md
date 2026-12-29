# 数据库连接说明

本地 Docker 测试库的镜像、映射端口和样例数据见 [本地测试数据库](../sql/README.md)。

| 引擎 | type | 默认端口 | 维护数据库 |
| --- | --- | --- | --- |
| MySQL | mysql | 3306 | 不需要 |
| MariaDB | mariadb | 3306 | 不需要；Docker 端口映射按宿主机填写 |
| PostgreSQL | postgresql | 5432 | postgres，可改为账号有权连接的库 |
| Oracle | oracle | 1521 | 服务名 FREEPDB1，可改为监听器注册的服务 |
| 达梦 | dameng | 5236 | 由实例返回，无需填写 |
| SQL Server | sqlserver | 1433 | master，可改为账号有权连接的库 |
| SQLite | sqlite | 本地文件 | main |
| GreptimeDB | greptimedb | 4002（MySQL）或 4003（PostgreSQL） | public，可改为账号有权连接的命名空间 |
| Redis | redis | 6379 | 默认逻辑库 0，集群固定为 0 |

各引擎在前端 `src/databases` 和后端 `internal` 下独立注册，统一入口负责分派。MariaDB 使用 MySQL 线协议，GreptimeDB 支持 MySQL 和 PostgreSQL 线协议。两者各自维护 SQL 与对象能力。

新建连接或切换数据库类型时，SSL / TLS 开关默认关闭。切换类型保留名称、分组、主机和账号输入，重新设置端口与维护库。编辑已有连接时锁定类型并保留原有 SSL 设置。密码仅后端 AES-GCM 保存，编辑留空保留旧密码。连接分组默认“默认分组”，只影响树布局。SSL 启用后校验证书链和主机名。SQL Server TCP 连接始终加密，证书校验方式见下文。暂不支持自定义 CA、客户端证书、SSH 隧道。

连接和加密密码保存在本地 connections.json，密钥位于 master.key。当前连接文件必须明确保存 type/group；未支持类型留在磁盘但不返回可用列表，不自动转换类型。

每个查询页独立保存连接、数据库、表和 SQL。编辑器执行与重新执行按原 SQL 读取结果，行数由 SQL 决定，仍受每条约 8 MiB 的结果大小预算和 30 秒执行期限约束。首行超出结果预算时改为单独的只读预览。双击表、右键「查询数据」或刷新表数据页使用最多 1000 行的只读预览。右键「新建查询」生成可编辑的普通 SELECT。编辑器显式允许查询、DDL 和 DML，API 默认只读。单语句和批次 JSON 请求最大 32 MiB。整数、DECIMAL 和 NUMERIC 保持文本，二进制转十六进制，保留 NULL 和重复列名。语句错误在发起页的消息和摘要中显示，执行请求和对象加载错误显示在顶部。打开已保存连接失败时，具体原因显示在左侧对应连接下方，可就地重试。主动取消在消息、摘要和历史中显示为「执行已取消」。失败或取消停止后续语句，保留已完成结果及已提交写入。

MySQL、MariaDB、PostgreSQL、Oracle、达梦、SQL Server 和 SQLite 的多语句批次使用独立会话，批次内共享会话设置、临时对象及事务。请将事务控制语句和事务内 SQL 放在同一次运行中。批次结果通过原脚本重跑。MySQL 和 MariaDB 支持含 `DELIMITER` 的脚本，选中完整存储程序也可右键「作为单条 SQL 运行」。这两个引擎的 `CALL` 和 `EXECUTE` 返回的数据集各自显示为结果页签，执行历史按语句记录。批量写入事务表时，选中两条以上以 `INSERT` 开头的语句，可右键「在事务中运行 INSERT」，由工作台在同批次加入 `START TRANSACTION` 和 `COMMIT`。

MySQL 和 MariaDB 使用反引号和 SHOW CREATE TABLE。成功的 USE 更新发起查询页的库，批次内后续语句使用服务器当前库，独立请求则显式传入新库。同次运行中，独立的会话级字面量 `SET sql_mode = '…'` 可切换 `NO_BACKSLASH_ESCAPES`，工作台用新规则切分后续字符串。同一形式的 `SET` 设置 `ANSI_QUOTES` 或 `ANSI` 时，双引号内按标识符处理，反斜线保持原义。

PostgreSQL 在顶部数据库选择器切换连接目标，默认未选库时连接维护库。其表/视图使用完整 `"schema"."table"` 身份，预览 SQL 仅限定 schema/table，数据库通过请求字段传递。不同 schema 的同名表互不混淆。脚本切分支持美元引号、E 字符串与嵌套块注释。普通字符串默认使用 `standard_conforming_strings=on`，同次运行可用字面量 `SET`、`SET LOCAL` 或 `RESET` 改变解析规则，并遵循事务作用域。选区内的语句共用一次运行，依赖会话设置时应把设置语句一并选中。

PostgreSQL 当前支持连接测试、数据库/表/视图/字段/索引浏览、查询与补全、基础表数据编辑、DDL 查看与结构参考导出；右键支持新建/编辑/删除数据库、删除或重命名表及视图、清空表。编辑数据库可修改所有者、连接数上限和注释，名称、编码和排序规则只读，权限由数据库校验。可从 schema 下新建表并设计已有字段；复杂定义边界见 [表设计说明](../sql-studio-frontend/src/databases/postgresql/tableDesign/README.md)。库、Schema 和表菜单支持结构和数据转储，分批读取并保留精确值、BYTEA、NULL、自有 SERIAL/IDENTITY 和生成列定义。视图可导出结构。流式限制与文件提交条件见 [SQL 转储](#sql-转储)。依赖类型/函数/外键目标需预先存在；分区表、外部/共享序列等不能完整转储时提示使用 pg_dump。读取不是并发写入下的一致备份，完整备份仍使用 pg_dump。

MySQL、MariaDB、PostgreSQL 和 Oracle 的基础表按引擎能力在数据页开放查看、新增、编辑和删除。无主键时，编辑和删除按原始整行匹配。修改同一行的多个字段会一起保存，内容完全相同的记录每次只更新或删除一条。整行数据缺失或存在无法精确匹配的值时，界面会显示原因。

真实 MySQL 和 MariaDB 回归使用随机临时库，PostgreSQL 回归使用随机 schema，环境变量见 [后端 README](../sql-studio-backend/README.md)。默认跳过真实数据库测试。

当前目录元数据实现要求 PostgreSQL 12 或更新版本（含 identity/generated 目录字段）。PostgreSQL 15 和 18 可使用相同的连接配置。18 的虚拟生成列显示为 `VIRTUAL GENERATED`，查看 DDL 与结构转储保留 `VIRTUAL`。15 的存储生成列保留 `STORED`。

PostgreSQL 对象树按数据库 → schema → 表/视图 → 对象展示；从真实 schema 列表保留空 schema。表标签仅显示本层名称，API/缓存仍保留完整身份。MySQL、MariaDB、PostgreSQL 和 Oracle 的表可展开外键分类，悬停查看引用库或 Schema、表、复合字段映射和更新、删除规则。

PostgreSQL 数据库结构页展示 schema 列表，schema 结构页展示该 schema 内的表和视图。MySQL 和 MariaDB 数据库结构页展示表列表。

PostgreSQL 支持新建、重命名和删除 Schema；删除采用 RESTRICT，只允许删除空 Schema。重命名更新相关页面范围，但不改写 SQL 草稿或历史结果。

PostgreSQL 查询页可独立选择 schema。物理数据库与 schema 分别保存/请求，未限定表名在所选 schema 中解析；清空使用服务器默认搜索路径。结构列表分列 Schema/表名，对象页标签为 schema.table，历史与刷新记录执行时 schema。工作区恢复直接读取当前结果快照。

## Oracle

新建连接选择 **Oracle**，输入监听地址、端口、服务名和数据库账号。默认端口为 `1521`，Oracle Free 的应用容器数据库服务名为 `FREEPDB1`。其他实例按监听器公布的服务填写。启用 TLS 时使用 Oracle TCPS 监听端口，并验证系统信任链及主机名。应用使用纯 Go 驱动，适配以 Oracle 19c 及之后版本为目标。连接可使用服务端允许的长密码，密码内容由连接仓库加密保存。

在仓库根目录可用 Compose 启动带测试数据的 Oracle Free。

```powershell
docker compose -f sql/oracle/docker-compose.yml up -d
```

容器状态变为 `healthy` 后，在应用中填 `127.0.0.1`、`11521`、`FREEPDB1`、`SQL_STUDIO_DEMO` 和密码 `00000000`。该项目同时提供 Oracle XE 21c。端口及版本选择见 [本地测试数据库](../sql/README.md)。

- 对象树按服务 → Schema → 表/视图显示，可展开列、主键、索引和外键。结构页独立读取列。查看 DDL 使用 `DBMS_METADATA`，读取期限为 30 秒，跨 Schema 读取完整定义由数据库权限决定。结构或 DDL 加载失败可在原页重试。
- SQL 窗口支持 SELECT、DDL、DML、PL/SQL、选区运行、补全、历史、结果导出和取消。表预览使用 `FETCH FIRST 1000 ROWS ONLY`，数据页标注「无排序预览」。表头排序只处理当前已加载的结果。脚本通过分号切分 SQL，PL/SQL 块、程序定义及带 `WITH FUNCTION`／`WITH PROCEDURE` 声明的查询用独立一行的 `/` 分隔。工作台普通写入逐条提交，显式事务与其语句放在同一次运行。Oracle DDL 会隐式提交，已提交的操作会保留。
- 支持表设计、重命名、清空、删除表或视图，以及数据网格编辑。复杂字段可通过 SQL 窗口处理。转储包含表和视图 DDL，也可流式导出表数据。恢复前需准备同名 Schema 和外部依赖；完整实例级备份使用 Oracle Data Pump。
- 同步可以将一个源 Schema 的普通表复制到目标账号所属的已有空 Schema。支持常用字符、数字、日期、时间戳、RAW、CLOB 和 BLOB 数据，保留主键及延后建立的外键。视图跳过，依赖范围外的外键、外部表、分区表和需另行迁移的复杂类型会在检查时被拒绝。数据按表提交，DDL 和已经提交的表数据会保留。
- 监控包括登录用户的表、视图、索引和无效对象。有 `V$SESSION` 读取权限时显示当前容器的用户会话。AI SQL 使用 Oracle 方言，Agent 支持发现连接、读取元数据和查询，写入沿用逐次确认。

## 达梦

新建连接选择「达梦」，填写主机、端口和账号，默认端口 `5236`。数据库名称由驱动握手提供。对象树和查询工具栏按实例、Schema、表与视图导航。支持查询、DDL/DML、DMSQL 过程块和同会话批次、字段、索引、外键、DDL、常用右键操作与结果导出。新建表和已有字段可在[表设计器](../sql-studio-frontend/src/databases/dameng/tableDesign/README.md)内操作。普通连接的传输协商由驱动与服务器完成。

连接使用固定版本的 [Go 驱动模块](https://pkg.go.dev/gitee.com/chunanyong/dm@v1.8.23)。实库验证覆盖 DM8 8.1.4.48 和 8.1.5.60，包括查询、批量执行和表结构读取。DM7、DM9 尚未完成实库验证。容器配置见[达梦测试夹具](../sql/README.md#达梦)。

## SQL Server

本地可用仓库的测试配置启动 SQL Server 2019、2022 或 2025，并自动加载 `sql_studio_demo`。 [启动与清理说明](../sql/README.md#sql-server)

新建连接选择 **SQL Server**。TCP 默认端口是 `1433`，维护库是 `master`。命名实例（如 SQLEXPRESS）填写其实际 TCP 端口。TCP 连接始终加密。SSL 页的「信任服务器证书」默认关闭，客户端会验证服务器证书和主机名。仅在本地测试自签名证书时按需开启此项。

- **Windows LocalDB** 的主机填写 `(localdb)\MSSQLLocalDB` 或当前 Windows 账户的私有实例名，例如 `(localdb)\MyInstance`。认证下拉默认选 Windows 身份验证，也可使用 SQL Server 身份验证。用户名与密码须对应实例接受的 SQL 登录。端口和 SSL 页签隐藏。后端须在装有 SQL Server Express LocalDB 的 Windows x64 或 x86 上运行，使用该账户解析并启动实例，再通过本机命名管道连接。连接本机管道时允许实例不提供 TLS。[Microsoft LocalDB 说明](https://learn.microsoft.com/sql/database-engine/configure-windows/sql-server-express-localdb)

- **Windows 身份验证**使用运行 SQL Studio 后端的 Windows 账户。桌面版直接启动时通常就是当前登录账号，该账户需要在 SQL Server 上有登录权限。连接表单会隐藏用户名和密码。将原有连接切换为 Windows 身份验证并保存时，会清除之前保存的 SQL Server 密码。 [Microsoft 登录说明](https://learn.microsoft.com/en-us/sql/database-engine/configure-windows/logging-in-to-sql-server)
- **SQL Server 身份验证**使用数据库登录名和密码。Docker 映射到本机时，主机填 `127.0.0.1`，端口填宿主机映射端口。 [Microsoft SQL Server Docker 快速入门](https://learn.microsoft.com/sql/linux/quickstart-install-connect-docker)

- 对象树按数据库 → Schema → 表/视图展示，支持查看字段、主键和索引。右键可新建、重命名、删除数据库，新建或删除空 Schema，重命名、清空、删除表和删除视图。新建表和已有字段可在[表设计器](../sql-studio-frontend/src/databases/sqlserver/tableDesign/README.md)内操作。系统库的编辑和删除由菜单隐藏。操作权限、对象依赖和独占访问由 SQL Server 校验。对象身份使用 `[schema].[object]`，表数据使用 `TOP (1000)` 预览。视图 DDL 返回数据库保存的定义，表 DDL 页提供列结构参考。
- SQL 编辑器使用 T-SQL。分号保留在服务器批次内，独占一行的 `GO` 分隔批次，批次共用会话。支持多结果、选区、取消、历史和查询结果导出。当前不接受 `GO n` 重复写法。显式事务请在同一次运行内提交或回滚。
- Schema 选择器用于浏览和生成限定名称。手写的未限定名称由 SQL Server 按登录用户的默认 Schema 解析。数据网格编辑、结构转储、监控、同步和 Agent 连接暂未接入。AI SQL 补全和优化按 T-SQL 处理。

## MariaDB 11.4

MariaDB 为独立 mariadb 类型，前端 src/databases/mariadb、后端 internal/mariadb 分别组装适配器。底层显式复用 MySQL 线协议、反引号及数据库即 schema 的层级；补全使用 MariaSQL。支持连接测试/保存、库表/视图/字段/索引、SQL 窗口 DDL/DML、USE、多结果、INSERT/DELETE/REPLACE RETURNING、表设计、主键数据编辑及 SQL 转储。

字段默认值按 MariaDB 的带引号字面值规则解析；复杂表达式及含反斜线的默认字面值保持锁定，避免改变未知 SQL mode 下的定义。排序规则从 COLLATION_CHARACTER_SET_APPLICABILITY 读取完整名称与字符集映射，保留 UCA1400 并优先 utf8mb4；表列表不把 SEQUENCE 冒充普通表。/*! 与 /*M! 在脚本中保留，默认只读 API 拒绝它们；显式写入仍由服务器执行。

转储范围为表/视图，不包含独立序列、系统版本历史、例程、触发器、事件和授权；系统版本表带数据转储明确提示使用 mariadb-dump。单表流式读取有界内存并支持取消，跨表不保证一致快照。

Docker 使用 -p 3307:3306 时，新建连接选择 MariaDB，主机填 127.0.0.1，端口填 3307，账号使用授权账号；打开后可选择容器初始化的 testdb。产品默认端口仍为 3306，映射端口由连接配置决定。密码不进入源码、文档或工作区快照。

## Redis

在新建连接中选择 Redis 和连接模式。查询页右上方的键详情、命令行、发布订阅按钮前显示当前模式。用户名可留空以使用 default 用户，连接可启用证书验证的 TLS。

连接 Redis 5 时，用户名留空或填 `default`，使用服务端配置的密码。具名 ACL 用户和 Redis 自带的 TLS 由 Redis 6 及更新版本提供。键详情的复制和保留 TTL 的字符串编辑支持 Redis 5。命令行中手写的命令仍按服务端版本执行。

- **单机**填写 Redis 主机及端口，默认 6379，逻辑库默认 0。以前保存但缺少模式字段的 Redis 连接按单机加载。
- **哨兵**填写首个哨兵地址，默认端口 26379，并填写被监控的主节点名称。其他哨兵可逐行填写 `主机:端口`。Redis 数据节点凭据与哨兵凭据分开，密码留空时编辑可沿用已保存值。客户端通过哨兵发现当前主节点，后续请求可以跟随主从切换。
- **集群**填写首个种子节点及可选的其他节点，默认端口 6379。查询和键操作按槽路由，逻辑库固定为 DB 0。键浏览逐个主分片扫描。跨槽的多键命令按 Redis 的规则返回错误。集群监控标明本次采样的主节点，其指标为该节点的统计。

客户端需要能访问哨兵或集群公布的节点地址。启用 TLS 时这些地址也须通过主机名验证。双击连接展开或收起逻辑库。双击逻辑库或右键选择「打开查询」可进入查询标签。命令编辑器支持 SQL 文件导入导出、选区执行、逐行运行、补全和格式化。终端按 Enter 执行，方向键翻历史，输入 `clear` 清屏。单机和哨兵可使用 `SELECT` 切库。键详情支持新增字符串键、编辑可完整预览的 UTF-8 键值、修改 TTL、重命名、复制和删除。键名和可编辑键值各限 16 KiB，按 UTF-8 字节计算。TTL 以秒为单位，0 表示永久，过期的键自动从当前列表移除。

键列表提供「扫描下一批」或「连续扫描」。连续扫描可随时停止，已读的键和当前游标会保留，可以继续扫描。集群主节点变化导致游标失效时，键列表会保留已读的键，并提供「重新扫描」从头扫描。常用命令和键读取复用连接；终端的连接或请求错误可从对应的失败回执中展开查看。

## SQLite

仓库提供可生成本地数据库文件的 SQLite 样例。 [样例库生成命令](../sql/README.md#sqlite)

新建连接选择 **SQLite**。网页版点击「数据库文件」输入框右侧的文件夹图标，桌面版点击「选择文件」。选中已有数据库后自动填入绝对路径，连接名称为空时会自动填入文件名。取消选择会保留原值。

Web 文件选择器在运行 Go 后端的电脑上打开，不上传文件。需要本机图形会话，Linux 还需 Zenity 或 KDialog。也可手动输入绝对路径。文件不需要特定扩展名。SQLite 只在后端监听回环地址时可用，无需 Docker、端口、账号或 SSL。测试、预览及连接管理不会创建数据库文件。

支持标准 SQLite 3 文件，包括 WAL、严格表、生成列、FTS5 和 R-Tree。旧版 SQLite 能否重新打开文件取决于文件中使用的特性。SQLite 2、SQLCipher 加密库及 FTS3/FTS4 虚拟表未接入。[SQLite 文件格式兼容性](https://www.sqlite.org/formatchng.html)

左侧从 `main` 展开表和视图。支持数据预览、字段、索引、外键、原始 DDL 及查询结果导出。右键可进入[表设计器](../sql-studio-frontend/src/databases/sqlite/tableDesign/README.md)新建或编辑表，也可重命名、删除或清空表，以及删除视图。SQL 编辑器支持 DDL、DML、`RETURNING`、触发器定义和同会话事务。涉及其他文件的 `ATTACH`、`VACUUM INTO` 和动态扩展加载受限。网格编辑、整库转储、监控、同步和 Agent 数据库工具未接入。

## GreptimeDB

新建连接选择 GreptimeDB，再选连接协议。MySQL 默认端口为 `4002`，PostgreSQL 默认端口为 `4003`，已有连接缺少协议字段时继续使用 MySQL。Docker 连接填写宿主机映射到所选协议的端口，并确认容器监听地址允许容器外访问。维护库默认 `public`。未启用鉴权时用户名和密码可留空，启用后填写配置的账号。见 [GreptimeDB Docker 文档](https://docs.greptime.com/getting-started/installation/greptimedb-standalone/)及 [PostgreSQL 协议说明](https://docs.greptime.com/user-guide/protocols/postgresql/)。

两种协议都用工作台顶部的数据库下拉框选择命名空间，对象树在所选命名空间下直接展示表和视图。支持字段和索引浏览、数据预览、CSV／Excel／JSON 结果导出、原始 DDL、SQL 和 TQL 执行。查询结构可显示视图列名和类型。工作台可用 `USE "库名"` 切换命名空间。两种协议的右键菜单支持新建和删除数据库、重命名、清空或删除表以及删除视图。[表设计器](../sql-studio-frontend/src/databases/greptimedb/tableDesign/README.md)支持可视化创建表和时间索引，以及已有表的普通字段编辑。网格行编辑、SQL 转储和 Agent 数据库工具暂未接入。同步通过 MySQL 协议支持普通 Mito 表，可选复制数据，跳过视图。Metric 表需要另行处理。

## 视图设计、函数与存储过程

MySQL、MariaDB 和 PostgreSQL 普通视图可从对象树的「视图」分类新建。双击已有视图仍打开数据预览。右键「编辑定义」打开 SQL 编辑页，预览或保存时显示实际提交的语句。编辑保留服务器返回的视图选项，保存前重新读取定义以检测变动。物化视图和无法识别的定义以只读方式展示。

MySQL 和 MariaDB 在库下展示「函数」，PostgreSQL 在 Schema 下展示「函数」。展开后可浏览当前账号可见的自定义函数。双击查看参数、返回类型、定义与注释，右键或定义页可生成 `SELECT` 草稿。PostgreSQL 按签名区分重载，具体类型的输入参数附显式转换。生成草稿后由用户填写实参并运行。

MySQL 和 MariaDB 的「存储过程」分类在首次展开时加载。双击查看参数和定义。使用「生成调用 SQL」可在同一库的新查询页填入调用草稿。`?` 由用户替换为实际输入值，有输出参数时用会话变量读取，需整段执行。账号只能看到过程名称时，定义页会说明权限限制。生成草稿时不会调用过程。

## ORM 代码导出

在已打开的 SQL 数据库、Schema 或表上点击右键，选择「导出 ORM 代码」，再选择框架并填写包名或命名空间。导出的 ZIP 包含源码及使用说明。

| 框架 | 文件 |
| --- | --- |
| MyBatis-Plus 3.x | Java 实体和 Mapper。单主键使用 `BaseMapper` 的 CRUD。复合主键生成显式 CRUD，查询、更新和删除按完整主键定位。 |
| EF Core 8+ | C# 实体、映射注册和 `SqlStudioDbContext`，沿用 `DbSet` 与 `SaveChanges`。保留复合主键，无可用主键时生成 `HasNoKey` 映射。 |
| GORM v2 | Go struct、列和主键标签及 `TableName()`，沿用 GORM 的 CRUD。保留复合主键，精确小数使用文本。 |

字段声明之间留出空行，数据库列注释使用目标语言注释格式。ZIP 的说明列出各表的主键顺序和可用操作。没有可用唯一行标识的表仅提供查询。部分引擎或类型受写入映射限制，仍会标为查询用模型。

Schema 和数据库批量导出当前账号可访问的表，跳过视图和扩展管理的对象。无法无歧义映射的类型或名称会列出原因，剩余表可正常导出。生成的源码加入已有项目，由项目配置对应的数据库驱动和连接。导出使用现有字段与索引元数据，不包含业务行、凭据、迁移脚本或关联导航属性。

## SQL 转储

导出开始时固定连接、数据库、Schema 和对象范围，先按引擎收集结构，再通过专用 SSE 接口逐批读取表数据并写入文件。视图只导出结构。MySQL/MariaDB 先创建占位视图再恢复定义，PostgreSQL 和 Oracle 按依赖顺序恢复转储内的视图。关闭所属连接或数据库会取消导出。

每个对象完成后复核 DDL，结构变化或数据列不匹配时停止。后端独立限制为 2 路并发、30 分钟和单行 8 MiB，事件及错误约定见 [流式转储 API](API.md#流式转储)。原生文件流只在全部成功后提交，失败或取消中止写入；兼容下载模式缓存上限 256 MiB，超限不下载部分文件，触发下载也不代表已核验落盘。

转储保留已适配的精确值、二进制、NULL、生成列、自增和自有序列定义，以及字符集、Schema 和延后外键等必要结构。它不提供跨表一致性快照，不包含完整的例程、触发器、事件、授权及外部依赖。完整备份应使用对应数据库的原生工具。

PostgreSQL 的库和 Schema 转储只创建用户 Schema，跳过扩展自身管理的表和视图，并在日志报告跳过数量。恢复需要预先安装所依赖的扩展。

MySQL 数据库转储包含原库名。恢复到空实例时可在查询页清空当前库选择，再执行完整脚本，由脚本建库和切库。已有同名表会报错并停止。编辑器导入上限为 16 MiB，较大的转储可用 MySQL 客户端执行。

实现见 [转储编排](../sql-studio-frontend/src/pages/workspace/hooks/useDataExport/README.md)与[文件写入](../sql-studio-frontend/src/utils/exportWriter/README.md)。
