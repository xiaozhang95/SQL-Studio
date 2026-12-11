# 表字段定义

[源码](index.ts)

`splitFieldType(type)` 把常用列类型拆为基础类型、长度或精度及小数位，保留时区、UNSIGNED 等后缀。枚举、数组和其他复杂类型保留原定义。`joinedField(field, original?)` 恢复引擎所需的类型表达式，参数未改时返回原类型字符串，避免提交无关的结构改动。

`fieldChanges(fields, original)` 按原始字段名称定位新增、保留和删除，校验重复名称及非法约束。`tableDefinitions(ddl)` 读取 CREATE TABLE 顶层列定义与表约束，供确需保留已有特殊字段的引擎使用。类型、默认值和事务规则由各引擎维护。
