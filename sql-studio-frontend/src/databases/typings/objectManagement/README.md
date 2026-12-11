# 对象管理契约

[源码](index.ts) · [父级数据库契约](../README.md)

ObjectAction 是只读操作常量。ObjectTarget 必须显式携带 connectionId/database/table，可选 view 区分视图。ObjectFormValues 保存名称、可选 Schema、字符集和排序规则、字段数组及危险操作确认文本。FieldDefinition 包含原始字段名、类型、可选长度或精度及小数位、空值、主键、自增或时间索引、默认值、注释和额外属性。locked 表示只能原样保留的字段。

ObjectFormValues 可选 owner/connectionLimit/comment 用于独立数据库属性表单；DatabaseDefinition 在原 name/charset/collation 之上可带 owner/connectionLimit/comment/ctype。PostgreSQL 将编码映射到只读 charset。MySQL 既有字段、生成器和默认值保持兼容。

DatabaseObjectAdapter 由引擎实现，提供只读元数据 SQL、结果解码、字段初始化、单语句生成与结构转储。新建/编辑库只改库默认字符集/排序规则；表设计只生成差异 ALTER，不重建表，不删除其他索引。字段与默认值校验由引擎负责，HTTP 与可变 UI 状态不进入该契约。

TableDesignAdapter 提供类型选项、初始字段、元数据解码、SQL 及建表后的对象标识。canApply 可限制对象范围，canEditField 可限制已有字段属性，supportsParameter 约束可单独输入的类型参数。SQL 生成器接收已经合并参数的类型，并独立校验变更。

dumpData(database,table,result,columns) 将未截断结果转换为可导入的数据语句。

defaultCollation(options)、initialFields() 和 dumpWithData(database,table,ddl,result,columns) 将引擎默认字段、排序规则选择与数据转储会话包装留在引擎内，工作区只组合调用。
