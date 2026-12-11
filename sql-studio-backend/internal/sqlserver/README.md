# SQL Server 引擎

`connection.go` 使用 Microsoft Go 驱动建立加密 TCP 连接，维护库默认 `master`。连接字段 `tls` 控制服务器证书验证。`sqlServerAuth=windows` 在 Windows 上显式选择 WinSSPI，并使用后端进程的账户。`metadata.go` 读取数据库、Schema、表、视图、字段和索引。对象标识使用 `[schema].[object]`，目录查询参数化。字符字段附实际排序规则，供表设计器发出保留原排序规则的变更。视图定义由数据库返回，表定义为带注释的列结构参考。

Windows x64/x86 的 `(localdb)\实例名` 使用安装注册表中最新的 LocalDB API 解析和启动私有实例，在每次建立连接时取得本机管道地址。Windows 身份验证使用 WinSSPI，SQL Server 身份验证发送配置的 SQL 用户名和密码。缺省使用 Windows 身份验证。本机管道允许 LocalDB 不提供 TLS。测试、目录读取和 SQL 执行共用此登录路径。

`query.go` 使用同一物理连接执行客户端拆分的 T-SQL 批次，保留批次内多个结果集及大整数、精确小数和二进制值。批次结束会检查显式事务，关闭连接时由 SQL Server 回滚未提交的改动。默认只读查询仅接受 `readonly.go` 校验的单条 SELECT 或查询型 CTE，并在执行后回滚事务。数据库权限仍由登录账户和服务端配置控制。

批次记录实际数据库和事务状态。遇到 `NOEXEC`、`FMTONLY` 或执行计划模式时，内部查询可能不返回状态数据，之后有正常响应时再更新状态。

该引擎由工作区注册。面向用户的操作范围见 [数据库连接说明](../../../docs/DATABASES.md#sql-server)。
