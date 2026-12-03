# PostgreSQL 线协议

`Config` 和 `Open` 统一 pgx 连接参数、证书验证、扩展协议执行模式及连接池上限。PostgreSQL 与 GreptimeDB 分别传入各自的启动参数，并自行处理数据库范围和 SQL 方言。`MarkStatementError` 保留服务端原始错误，并标识可以在工作台显示为语句失败的 SQLSTATE。
