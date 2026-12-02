# MySQL

[源码](index.ts) · [配置](profile/README.md) · [查询语句](query/README.md) · [脚本切分](statements/README.md) · [历史 SQL 清理](history/README.md) · [编辑器补全](completion/README.md)

入口按 DatabaseAdapter 契约组装当前 MySQL 实现。profile 为产品元数据，splitStatements 返回有效语句数组，cleanHistory 去除编辑器来源标记，tableDataSQL 生成限定库表的预览 SQL，completion 返回 CodeMirror 扩展。

专属逻辑在对应子模块实现，入口只负责组合；外部通过 databases/getDatabaseAdapter 调用。通用连接表单、结果表格、HTTP 传输及连接分组不归属 MySQL，不在此复制。本模块只实现 MySQL；SQL 窗口显式允许写入；元数据和表数据预览沿用默认读取请求，对象管理确认后显式写入，并按读取的 SQL mode 转义。

- [对象管理](objectManagement/README.md)：MySQL 库表元数据、差异 DDL 和结构转储。
- [视图编辑](viewEditor/README.md)和[存储过程调用草稿](procedures/README.md)也供 MariaDB 适配器使用。
- [存储函数调用草稿](storedFunctions/README.md)由 MySQL 和 MariaDB 共用。

- [数据编辑](dataEditing/README.md)支持新增，以及按主键或原始整行更新和删除。

- [数据转储](dataDump/README.md)：生成精确值 INSERT。

- [结果 SQL 列](resultSQL/README.md)：识别查询结果中的 SQL 定义与语句列，统一高亮和复制。

dumpFile 封装数据库默认字符集/排序规则、外键检查与 NO_AUTO_VALUE_ON_ZERO 的保存恢复，prepare 按表生成结构与数据批次，不把方言放入工作区。

- [监控](monitor/README.md)：同一概览、趋势及分类状态布局，指标和统计口径由本引擎维护。
