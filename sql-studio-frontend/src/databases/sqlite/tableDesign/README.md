# SQLite 表设计

`tableDesign` 在 `main` 创建普通表，支持普通字段、单列或复合主键，以及单字段 INTEGER 主键的 AUTOINCREMENT。已有表使用原生 ALTER 支持增删普通字段、重命名和调整普通字段的 NOT NULL 约束。已有列类型、默认值、主键、自增和生成列按原定义保留。

多步结构修改在同一个 SQLite 事务内提交。依赖检查由 SQLite 负责，新增非空列须提供非 NULL 常量默认值。SQLite 没有独立的列注释属性。
