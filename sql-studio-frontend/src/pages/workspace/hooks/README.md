# 工作区 hooks

- [useWorkspace](useWorkspace/README.md)：业务编排与标签范围。
- [useDesktopExit](useDesktopExit/README.md)：仅 Electron 的退出确认、草稿保存与连接收尾。
- [useWorkspacePersistence](useWorkspacePersistence/README.md)：工作区索引及分片的本地保存与恢复。
- [useQueryHistory](useQueryHistory/README.md)：只读取当前页面连接的历史，按连接分别保存。
- [useDatabaseObjects](useDatabaseObjects/README.md)：按连接隔离的元数据缓存、打开/关闭、断线复核与取消。
- [useConnectionForm](useConnectionForm/README.md)：连接表单、切换引擎时的 SSL 初始化、测试、保存与关闭后的清理。
- [useConnectionGroups](useConnectionGroups/README.md)：共享分组列表的新建、重命名与连接移动。
- [useConnectionDrag](useConnectionDrag/README.md)：连接节点的拖拽排序和跨分组放置。
- [useSidebarResize](../../../hooks/useSidebarResize/README.md)：对象栏拖动、键盘调整与宽度边界。
- [useSQLCompletion](useSQLCompletion/README.md)：当前连接元数据组织与数据库补全扩展。

每个 hook 使用独立入口及文档；组件只消费其公开返回值。

- [结果表格尺寸](useTableViewportLayout/README.md)：表格挂载及尺寸变化时，按视口和当前表头分配虚拟表体高度。

- [导入 SQL](useSQLImport/README.md)：本地读取文件并创建独立查询，不自动执行。

- [useObjectManagement](useObjectManagement/README.md)：库表可视化表单、显式写入、取消和刷新。

- [useTableDesigner](useTableDesigner/README.md)：独立表设计页草稿、提交、重载及状态回报。
- [useViewDesigner](useViewDesigner/README.md) 管理视图草稿。[useRoutineDefinition](useRoutineDefinition/README.md) 读取函数和过程定义，[useProcedureDefinition](useProcedureDefinition/README.md) 适配存储过程读取入口。

- [useDataEditing](useDataEditing/README.md)：表数据单元格显式保存、主键和原值冲突校验。

- [useAISettings](../../../hooks/useAISettings/README.md)：读取与保存 AI 配置。

- [useAISQL](useAISQL/README.md)：AI 续写扩展、优化请求和应用。

- [对象树虚拟视口](useTreeViewport/README.md)：实际高度、滚动恢复及延迟保存。

- [useDataExport](useDataExport/README.md)：数据库、Schema、表的结构/数据转储与独立取消。
- [useOrmExport](useOrmExport/README.md)：按表、Schema 或数据库读取结构并打包 ORM 源码。

- [useWorkspaceEditor](useWorkspaceEditor/README.md)：当前编辑实例、延迟草稿同步和光标/滚动批量提交。

- [useResultTableScroll](useResultTableScroll/README.md)：新增、保存及虚拟行测量后的定位。
- [useQueryMessageScroll](useQueryMessageScroll/README.md)：连续执行消息自动跟随与手动阅读暂停。
- [useSQLCompletionPopup](useSQLCompletionPopup/README.md)：原生补全状态与 Ant Design 候选同步。

- [useQueryShortcut](useQueryShortcut/README.md)：可见查询编辑器内的执行快捷键。
- [useQueryExecution](useQueryExecution/README.md)：固定页面范围的多语句执行及历史。
- [useWorkspaceConnections](useWorkspaceConnections/README.md)：连接列表、分组与加载错误。

- [useQuerySession](useQuerySession/README.md)：查询页面、结果、运行请求及草稿保护状态。
