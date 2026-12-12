# 数据库 API 服务

[源码](index.ts)

统一封装连接列表/保存/删除/测试、库表/字段/DDL 与 SQL 请求。请求走 /api，元数据和查询接受 AbortSignal。具体路径与结果见根目录 docs/API.md。

`pickLocalSQLiteFile(signal?)` 向 `/connections/pick-sqlite-file` 提交空对象，在本机打开文件选择器，返回 `Promise<string | null>`。取消返回 null，失败抛出错误。只传递路径，不传输数据库文件。

`getProcedures` 和 `getProcedure` 接收显式连接、数据库和可选取消信号。定义读取还需过程名称，返回有序参数与可能因权限为空的 DDL。

getConnectionGroups(signal?) 返回含默认和空分组的 string[]；createConnectionGroup(name) 返回最新列表；renameConnectionGroup(name,newName) 返回 groups 和脱敏 connections；moveConnectionGroup(id,group) PATCH 指定连接归属并返回脱敏连接。这些操作仅保存本地元数据，不请求数据库。

导入使用 `@/services/database`，不追加 /index 或扩展名；改契约时同步调用方及本说明。

executeObjectSQL(id, database, sql, signal?) 用于对象管理或数据页确认提交，使用 query API 显式传 `allowWrite: true`。`executeQuery` 默认只读。元数据读取可指定 `limit`，服务端最多接受 5000 行。SQL 编辑器传 `unlimitedRows: true` 跳过行数上限。

executeObjectSQL 也供表数据单元格点击保存使用，传递显式连接、库和限定目标的单行更新；普通 executeQuery 默认只读。

getIndexes(id, database, table, signal?) 返回 Promise<DBIndex[]>；显式携带原始连接、库、表范围，支持取消。无索引返回空数组，失败由调用方展示和重试，不以 DDL 文本推测索引。getForeignKeys(id, database, table, signal?) 返回 Promise<DBForeignKey[]>，同样继承显式范围和取消信号，无外键返回空数组。

setConnectionSession(id, open, database?, signal?) 返回 Promise<{open:boolean}>；省略库为整个连接，指定库仅控制该库。等待后端释放驱动连接后关闭才成功，失败保留前端窗口；打开验证真实连通性。

getSchemas(id,database,signal?) 调用 /connections/{id}/schemas，返回可访问的 schema 字符串数组，包含无表 schema；复用显式连接/库和取消。

deleteConnectionGroup(name) DELETE /connection-groups，返回 groups 与脱敏 connections；删除组内连接移入默认分组，不删除连接。

`executeObjectSQL(id, database, sql, signal?, matchRows=false)` 的 `matchRows` 由数据页 UPDATE 显式开启。普通 SQL 和其他对象操作使用默认影响行数语义。

getDatabaseMonitor(id,database,signal?) 读取已保存连接的监控采样，支持取消。

监控响应可选 details 提供 SQL 引擎的版本、角色、统计身份、分类状态及可选采样告警；Redis 继续使用 redis 对象。服务只传输，不在请求层计算速率。
