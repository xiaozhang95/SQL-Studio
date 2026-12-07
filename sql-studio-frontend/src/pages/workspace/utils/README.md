# 工作区工具

- [页面标题](pageTitle/README.md)：查询页签按该页数据库/Schema 联动显示，保留原始名称。

- [查询/对象输出及耗时读取](queryOutput/README.md)

- [AI 续写扩展](aiCompletion/README.md)：灰色预览与 Tab 接受。
- [AI 表结构上下文](aiContext/README.md)：请求时线性选择当前库表。
- [执行历史规则](queryHistory/README.md)：每连接 50 条及已删除连接清理。
- [编辑器外观](editorAppearance/README.md)：CodeMirror 原生样式扩展，隔离编辑与只读预览。
- [编辑器 Tab 键位](editorKeymap/README.md)：光标插入与选区缩进。
- [对象树标识与索引说明](objectTree/README.md)。

- [单库请求代](databaseLifecycle/README.md)。
- [范围关闭与 SQL 汇总](scopeClose/README.md)。
- [Electron 退出编排](desktopExit/README.md)：逐标签保存/关闭后统一释放连接，保留连接分组展开状态。

- [目标范围状态更新](workspaceTransitions/README.md)。
- [纯数据对象树](explorerTree/README.md)。

- [编辑内容同步缓冲](editorBuffer/README.md)：延迟全文读取、固定期限合并和切页同步。
- [页面撤销历史](editorHistory/README.md)：会话内按页面保留撤销/重做变化，关闭时释放。
- [结果行映射](resultRows/README.md)：筛选下标缓存、虚拟表数据和完整CSV数据。

- [转储可用状态](exportAvailability/README.md)：连接和目标库成功打开后的统一门禁。
- [ORM 源码生成](ormExport/README.md)：由表元数据生成 MyBatis-Plus、EF Core 和 GORM 文件。

- [workspacePages](workspacePages/README.md)：提交前校正失效schema和标签显示，保持无变化引用稳定。
