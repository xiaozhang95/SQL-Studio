# PostgreSQL 存储函数调用草稿

`functionCall(database, schema, definition)` 使用 Schema 和函数名生成 `SELECT` 草稿。具体类型的输入参数用服务器提供的类型生成 `CAST(? AS …)`，保留重载区分。变参保留 `VARIADIC`，纯输出和 TABLE 列无需填写。多态参数由用户提供合适的显式实参类型。缺少 Schema 或参数模式无效时返回 `undefined`。

返回表或集合的函数使用 `SELECT * FROM`，按返回记录展开列。
