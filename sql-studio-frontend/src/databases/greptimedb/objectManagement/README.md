# GreptimeDB 对象管理

`objectManagement(identifier)` 使用当前连接协议的标识符转义，返回右键操作和带 `TIME INDEX` 的建表草稿。两种协议共用数据库创建、删除、表重命名、删除、清空和视图删除。`public` 与 `information_schema` 保留，数据库保留期限等属性仍由 SQL 操作。模块只负责生成 SQL，目标连接、命名空间、执行与完整名称确认由工作区控制。
