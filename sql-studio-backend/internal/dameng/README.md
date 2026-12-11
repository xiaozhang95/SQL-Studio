# 达梦驱动

`NewClient()` 通过 `database/sql` 使用固定版本的 `gitee.com/chunanyong/dm`。连接测试和实例范围来自握手信息，表单无需维护库。`SetSession` 验证连接范围，各操作使用自己的物理连接。目录读取使用达梦 `SYS.ALL_*` 可见对象视图、绑定参数及 `DBMS_METADATA.GET_DDL`。所有查询和目录读操作继承调用者上下文。

`Execute` 默认只读，限制为单条 SELECT/查询型 WITH 并由服务端设置只读事务。普通工作区写入经显式 `allowWrite` 运行。`ExecuteBatch` 使用同一个连接，逐条返回结果，失败后停止；显式事务的未提交写入在批次结束时回滚。DDL 依服务器规则处理。结果将整数及精确小数序列化为文本，并限制总结果大小；CLOB 与 BLOB 在打开的结果中读取。引擎提供工作区连接和查询能力，监控、同步、Agent、客户端证书表单由各自模块能力控制。
