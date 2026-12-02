# MySQL 存储函数调用草稿

`functionCall(database, schema, definition)` 引用数据库名和函数名，按参数顺序生成 `SELECT` 草稿。每个输入参数使用 `?`，由用户在运行前填写。MariaDB 复用此实现。定义和参数均不可见、参数顺序不完整或含非 IN 参数时返回 `undefined`。函数范围为数据库。
