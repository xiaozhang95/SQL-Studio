# SQLite 适配器

以 `sqlite` 注册本地文件引擎。导出 SQLite 的 CodeMirror 方言、查询预览和语句切分。切分保留字符串、方括号标识符、注释及 `CREATE TRIGGER` 体内的分号。工作台查询范围固定为 `main`，预览使用双引号表名。多条语句走同会话批次。

连接表单通过 Web 本机选择器、桌面文件选择器或文本输入设置 `filePath`，无需主机、端口或凭据。对象树支持表、视图、字段、索引、外键、原始 DDL、[右键对象管理](objectManagement/README.md)及[可视化表设计](tableDesign/README.md)。

引擎 profile 通过 [EngineIcon](../../components/engineIcon/README.md) 显示官网蓝色羽毛标志。未打开的连接使用白色羽毛版本。
