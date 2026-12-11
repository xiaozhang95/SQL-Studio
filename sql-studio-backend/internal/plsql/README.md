# SQL 与过程块切分基础

Oracle 和达梦共用此包的 `Tokens`、`Normalize`、`IsQuery`、`IsReadOnly` 与 `TransactionControl`。解析保留引号、注释和过程块分号，提取事务控制和查询类型。各引擎负责连接、服务端只读事务和错误处理。解析器无 I/O。
