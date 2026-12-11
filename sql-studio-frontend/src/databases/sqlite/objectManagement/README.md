# SQLite 对象管理

`simpleObjects` 在 `main` 中生成表重命名、删除、清空以及视图删除 SQL，内部 `sqlite_` 对象不显示管理动作。清空执行 `DELETE FROM`，沿用完整对象名称确认与 SQLite 的触发器和外键规则。`createTableTemplate()` 返回查询页的建表草稿。此模块不访问数据库文件。
