# 跨层业务契约

[包索引](../README.md) · [架构说明](../../../docs/BACKEND_ARCHITECTURE.md)

## 职责

Connection、QueryRequest/QueryResult、TableRef/Table/Column，以及数据库类型校验。

## 约束与调用

保持 JSON 字段兼容，表身份包含数据库与表名；精确数值使用文本，不能在 HTTP 层转为 float64。

Connection.group 为可选连接分组字符串，NormalizeConnectionGroup 去除首尾空白并将省略/空值归入 DefaultConnectionGroup（“默认分组”）；落盘连接必须包含规范化的分组名称。分组不参与数据库连接参数。

实现按 connection/metadata/query 等职责分文件，测试同目录；包外只使用实际导出方法。修改公开参数/错误行为时同步 model、httpapi、API 文档及相关测试。真实服务回归入口为 go test ./...、go vet ./... 和 go build ./...，集成参数见后端 README。

StateDocument/StateWrite 定义用户配置 schemaVersion/revision/updatedAt/data/extensions 信封与 CAS 提交。

AIRequest/AIResult/AITable/AIMessage 定义模型输入输出，不携带数据库密码或查询结果。

AIConfig 定义 configurations/activeId/completionEnabled 列表格式。AIConfiguration.modelName 为显示名称，model 为调用 ID，响应逐行清除 Key。SelectedConfiguration 解析已保存的默认记录，activeId 为空时使用首条可用记录。AIModelsRequest.configId 精确定位要复用 Key 的记录。

AIRequest.document/table携带注释草稿与选中表，AIConnectionContext仅包含Name/Type安全字段，由AI模块按ConnectionID填充。

Index/IndexColumn 为索引只读契约，保存名称、唯一性、类型以及按 position 排列的组成字段（name、可空 prefixLength、order）；PRIMARY 表示主键，表达式字段名为空。ForeignKey/ForeignKeyColumn 保存约束名、引用库或 Schema、引用表、更新与删除规则，以及按约束定义顺序排列的本地列、引用列映射。

`SupportedDatabaseType` 接受[已注册的数据库类型](../../../docs/DATABASES.md)，空类型兼容 MySQL。PostgreSQL 的 `Connection.Database` 是可选维护库，缺省 postgres。PostgreSQL Table.Name 为双引号 schema/table 对，TableRef 原样传递；schema 不混入物理数据库。

Index.Primary 是可选 JSON primary 主键标志；PostgreSQL 保留实际索引名称并显式设置，MySQL 兼容 PRIMARY 名称。

QueryRequest.Schema 和 AIRequest.Schema 是可选 schema 字段，区别于物理数据库。旧客户端省略时兼容原范围。

`QueryRequest.UnlimitedRows` 和 `QueryBatchRequest.UnlimitedRows` 默认关闭。查询模块在显式开启时将 `Limit` 规范化为 `UnlimitedQueryRows`，驱动跳过行数判断，仍控制结果大小。

QueryError 为引擎识别的失败附加统一类别，Cause 保留原始错误，Error 和 Unwrap 延续原有文案及错误链。Agent 仅依据类别生成安全提示。

StatementError 为特定 SQL 或 Redis 命令的失败保留错误归属与原始错误链。JSON 错误和 QueryBatchStep 可用 statementError 标记给工作台。

查询使用带原因的上下文区分语句、批次与会话初始化超时。QueryContextError 保留 context.DeadlineExceeded 错误身份，HTTP 层本地化对应消息。MySQL 和 MariaDB 的 QueryResult 可携带 AdditionalResults、ResultSetsTruncated 和 WriteFeedbackUnavailable，批次仍每条语句一个回执。

workspace.go 定义v2 WorkspacePage/WorkspaceIndex/WorkspaceDocument/WorkspaceCommit：标签元数据与草稿/结果散列引用、布局、修订号及仅变化部分的提交。结果为不执行的JSON对象，草稿为文本；不包含连接密码。

TypeMariaDB=mariadb，TypeGreptimeDB=greptimedb，各自保留独立连接身份。IsMySQLProtocol 描述可使用 MySQL 驱动的引擎类型。GreptimeDB 的 Connection.GreptimeProtocol 可为 mysql 或 postgresql，省略使用 mysql。Connection.Database 是维护库，缺省为 public。

TypeSQLite=sqlite 使用 Connection.FilePath 指定本地数据库文件。ValidSQLiteFilePath 校验绝对路径的形式，文件存在性及读取权限由 SQLite 引擎检查。

- [agent](agent/README.md)：Agent工具、模型流与会话契约；独立子包避免与SQL结果/配置同名类型冲突。

QueryRequest.MatchRows（JSON matchRows）默认为false；只供显式单元格UPDATE请求MySQL/MariaDB匹配行计数，不改变普通SQL语义或权限限制。

database_sync.go 定义 同引擎同步的连接范围、选项、检查摘要和进度计数。

monitor.go 定义数据库监控采样和指标契约，数值使用十进制字符串。MonitorSnapshot.Redis 可选，RedisMonitor 提供版本/模式/角色/runId、白名单 MonitorSection 和 RedisKeyspace；键空间 keyspaces=null 表示未知，空数组表示无非空逻辑库，AverageTTLMS 为毫秒字符串。其他引擎不返回 redis。

redis.go 定义二进制键引用、详情和键修改。`RedisKeyTextMaxBytes` 与 `RedisKeyTTLMaxSeconds` 分别是键编辑的 16 KiB 文本上限和 315360000 秒 TTL 上限。`ErrRedisScanCursorExpired` 表示集群游标与当前扫描范围不匹配。RedisKeyDetail.editable 表示当前完整预览可按原类型修改；RedisKeyChange.valueType 缺省 string，集合类型支持 list/set/hash/zset，value 使用 JSON 字符串数组或二元字符串数组，before 携带原 preview。target 可与值同时变更，省略 ttl 保留原期限；格式、大小及并发边界由 Redis 工具服务和引擎校验。

MonitorDetails 为非 Redis 引擎的可选扩展，包含 Version/Role/Identity、白名单 Sections 和可选 Warnings；数值指标留在 Metrics，文本字段仅在详情。SelectMonitorSection 按显式键序选择可用字段，不填充未知值，不修改原采样。
