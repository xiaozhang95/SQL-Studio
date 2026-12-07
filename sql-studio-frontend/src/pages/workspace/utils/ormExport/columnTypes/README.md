# ORM 字段类型

`ormColumnType(column, engine)` 根据引擎和原始数据类型返回 Java、C#、Go 的字段类型及 JDBC/Go 的特殊类型写入限制。不确定的字段类型返回 undefined 并由生成器报告。SQLite 根据原声明和类型亲和性映射常见类型。
