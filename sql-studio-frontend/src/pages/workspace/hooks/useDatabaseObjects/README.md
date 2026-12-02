# 连接与库表元数据缓存

存储过程列表按连接与数据库延迟加载，共用数据库代次取消机制。关闭或刷新范围时丢弃旧列表。定义读取接收外部取消信号。`loadFunctions(id, database, schema?)` 按连接、库及 Schema 缓存并合并同一范围的并发列表请求。`loadFunction(id, database, schema, functionId, signal?)` 使用函数 ID 单独读取定义。关闭或刷新库后失效相应函数缓存及在途请求。

[源码](index.ts)

## 调用与返回

`useDatabaseObjects(connectionId, database, onDatabasesLoaded, onConnectionReset, schemaConnections, foreignKeyConnections)`。前两个参数确定当前消费范围。连接因故障关闭时由 onConnectionReset 清除对应树分支的子节点状态。

返回 snapshots（按连接 ID 的 loading/connected/error、库列表、表缓存、structures 和错误）、openConnection、closeConnection、refreshConnection、loadTables(database, connectionId?)、loadStructure(database, table, connectionId?)，以及当前范围的 connected、databases、tables、currentTables、loading、tablesLoading、error、tableError。

## 生命周期与边界

各连接独立维护请求控制器、库表缓存和并发去重。对象树展开连接和查询页选择连接均通过 `openConnection(id)` 打开会话并加载库列表，成功后标记 connected，空列表也属于成功。打开失败时通过连接级关闭接口释放连接与数据库会话，再在树节点下显示原始错误。查询或元数据操作遇到疑似断线时，`verifyConnection(id)` 在后台重新读取连接级库列表，同一会话的并发复核合并。复核失败则取消旧请求、清除该连接的展开与选中子节点并释放驱动资源，重试成功后重新加载库列表。关闭请求失败时重试连接先尝试清理。切换查询范围时保留其他已打开连接的缓存。

loadTables 仅访问已打开连接；按连接/库缓存和去重，树箭头或双击连接/库节点时触发，选择文本本身不请求列表。关闭/刷新连接会取消并废弃该连接的所有旧代请求，迟到响应不能重新点亮节点或回填缓存；卸载取消全部请求。关闭不删除本机保存的连接，也不发送数据库写入。

onDatabasesLoaded 仅在当前请求代有效且库列表成功返回时触发，用于工作区校验草稿范围并清理已消失数据库及后代的树展开/选中记录；调用方提供稳定回调。加载中、失败或已取消的旧请求不得用空列表清理布局。关闭由工作区清空相关查询范围，缓存 hook 只管理元数据和请求。

loadStructure 将字段和 DDL 作为一份结构缓存，按连接与 JSON 编码的库表身份去重；structures 保存已完成的结构数据，失败不缓存，允许重试；不参与库/表图标颜色判断。范围变化时消费方废弃旧范围结果，共享请求可继续完成；关闭或刷新连接统一取消共享请求并清缓存，旧代结果不能回填。

查询页选择库也会调用 loadTables 供表/视图补全，与树的展开请求共享缓存和并发去重。恢复工作区时，已打开连接和活动查询页绑定的连接共用元数据恢复流程，树子项按已保存的展开记录加载。数据库会话按需重建，SQL 仍由用户执行。

loadTableDetails(database, table, connectionId?) 返回 Promise<TableDetails>，展开表时并行读取字段、索引及支持引擎的外键。第六参数 foreignKeyConnections 为支持外键元数据的连接 ID 列表。snapshots.details/detailErrors 按 JSON 库表身份保存完成结果与错误；会话内并发去重，成功缓存、失败允许重试。与 loadStructure 复用已完成字段；索引或外键失败不影响 DDL/补全流程。外键失败仍保留字段和索引，外键分类内可单独重试。关闭、刷新连接或卸载会取消并废弃旧会话，迟到响应不能回填；详情不持久化，也不读取表数据。

closeConnection/closeDatabase 为异步操作：先取消对应前端元数据请求，再等待 session 关闭接口确认底层驱动资源释放，最后清理缓存。库级请求使用独立请求代，其他库不受影响，迟到响应及旧 finally 不能覆盖或删除新请求。loadTables 首次请求会显式打开数据库，openConnection 会显式打开连接。closedDatabases 标记本会话关闭的库，菜单可重新打开。

refreshDatabases(id) 在保留连接、现有数据库缓存和打开状态的前提下重读库列表，按连接去重；仅取消并清理确实已删除的库。refreshTables(database,id?,force=false) 仅刷新目标库：保留旧表列表直至新列表返回，不重建连接；默认不加载从未打开的库，force 仅供手动刷新使用。其他连接与库缓存保留。

第五参数 schemaConnections 为需要 schema 层的连接 ID 只读列表，useWorkspace 按所属引擎 explorer 能力提供。loadTables 在同一数据库作用域下并行读取表/schema，共用请求去重、取消及失效检查，完成后原子更新 snapshots.schemas[database] 与 tables；空 schema 也保存。刷新/关闭同步失效 schema 缓存，不跨连接，MySQL 不增加 schema 请求。
