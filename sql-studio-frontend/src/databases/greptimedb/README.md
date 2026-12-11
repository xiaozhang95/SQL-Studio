# GreptimeDB 适配器

默认导出 MySQL 协议的 `DatabaseAdapter`，`greptimePostgreSQL` 提供 PostgreSQL 协议适配。两者的引擎身份均为 `greptimedb`。`greptimeProtocols` 提供默认端口，MySQL 为 4002，PostgreSQL 为 4003。维护库默认 `public`，未启用鉴权时用户名和密码可留空。

引擎使用 [GreptimeDB 官方 SVG](../../assets/databases/greptimedb.svg)，通过共享 `EngineIcon` 显示官方紫色。未打开的连接在灰色底板上显示同一图标的白色版本。

表预览和补全按协议生成反引号或双引号标识符。查询工具栏用一个下拉框选择命名空间，对象树在对应命名空间下直接展示表和视图。脚本沿用 GreptimeDB 的切分逻辑，成功执行 `USE` 后，后续语句使用查询页的新库范围。编辑器及执行历史保留原文。表和视图的字段、索引及 DDL 来自后端，目录缺少视图字段时显示协议返回的列名及类型。数据预览支持 CSV。[右键对象管理](objectManagement/README.md)与[可视化表设计](tableDesign/README.md)按协议生成 SQL。

- [监控](monitor/README.md)：同一概览、趋势及分类状态布局，指标和统计口径由本引擎维护。
