# SQL Server 前端适配器

入口注册端口 `1433`、维护库 `master` 和 CodeMirror MSSQL 方言。TCP 默认验证服务器证书，[连接表单](../../pages/workspace/hooks/useConnectionForm/README.md)独立处理「信任服务器证书」。对象树按数据库和 Schema 浏览。适配器向工作区提供 [查询与对象标识](query/README.md)、[脚本分批](statements/README.md)、[右键对象管理](objectManagement/README.md)和[可视化表设计](tableDesign/README.md)。
