# SQLite 引擎

`NewClient()` 创建一套独立的连接租约。app 在回环监听时注册 SQLite。连接保存 `filePath`，工作区以 `main` 表示库范围。引擎使用 ncruces SQLite Go 驱动，无需 CGO。测试和对象元数据通过只读连接访问；工作台显式写入使用读写连接。打开均要求已有普通文件。

`PickFile(ctx)` 为本机 Web 请求打开系统文件选择器。macOS 使用 osascript，Windows 使用 PowerShell 和系统文件对话框，Linux 需要 Zenity 或 KDialog。系统调用参数固定，终止时随上下文取消。返回所选文件路径或空字符串（用户取消），系统错误交给连接模块处理。选择操作不打开数据库或上传文件。

表和视图读取 SQLite 目录，字段、索引、外键读取 `PRAGMA` 对应的表值函数。DDL 返回 `sqlite_schema.sql` 保存的定义。字段可空性沿用 SQLite 报告的明确约束，表达式索引和隐式引用主键可返回空字段名。

`Execute` 使用 SQLite 的准备语句和剩余文本检查单条 SQL，按准备结果处理查询、回执和 `RETURNING`。整数作为十进制文本，BLOB 以十六进制显示，NULL 保留。查询继承请求取消、行数限制及 8 MiB 结果预算。多条语句在 `ExecuteBatch` 内共用一个 SQLite 会话，每条独立计时，首个错误停止后续语句。会话释放时 SQLite 回滚未提交事务。

每次请求释放本地句柄，关闭连接或 `main` 会取消并等待该范围中的请求。连接初始化注册驱动内置的 FTS5 和 R-Tree 模块。写入启用外键检查，锁等待最多 3 秒。引擎禁用动态扩展加载、附加数据库和会修改外部文件的相关操作。
