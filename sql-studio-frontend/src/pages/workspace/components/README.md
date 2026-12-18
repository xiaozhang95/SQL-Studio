# 工作区组件

一个组件一个目录，入口 index.tsx，文档 README.md。

- [连接弹窗](connectionModal/README.md)：左侧选择数据库类型，右侧填写表单。支持选择本机 SQLite 文件，编辑已有连接时锁定类型。
- [连接分组弹窗](connectionGroupModal/README.md)
- [连接与对象侧栏](connectionSidebar/README.md)
- [数据库对象树](databaseExplorer/README.md)
- [当前查询连接与数据库选择器](scopeSelects/README.md)
- [查询工具栏](queryToolbar/README.md)
- [SQL 编辑与执行](queryEditor/README.md)
- [Redis 查询工具](redisQuery/README.md)
- [工具栏图标按钮](toolbarButton/README.md)：查询、结果、表设计、历史和 SQL 预览等操作共用，使用图标和可访问名称。
- [运行按钮](runButton/README.md)：SQL 窗口与 Redis 编辑器共用的播放图标按钮，快捷键通过可访问属性提供。
- [主区域页面标签](workspaceTabs/README.md)统一切换查询、对象和设计页，右侧「更多」可搜索和管理全部已打开的页面。
- [结果、字段与 DDL](queryResults/README.md)
- [视图设计](viewDesigner/README.md)、[函数定义](functionDefinition/README.md)与[存储过程定义](procedureDefinition/README.md)，函数与过程共用[例程定义面板](routineDefinition/README.md)。
- [查询结果导出弹框](resultExport/README.md)
- [结果视图标签](resultTabs/README.md)使用线形 Tabs 切换消息、摘要和数据结果。
- [执行历史抽屉](queryHistory/README.md)按历史列宽和窗口尺寸布局，面板铺满窗口高度，桌面端标题和操作按钮避开原生窗口控件。
- [底部可伸缩面板](resultsDock/README.md)

- [逐条执行消息](queryMessages/README.md)在标题显示状态和耗时，展开可查看 SQL、错误详情及已记录的影响行数。
- [批次执行摘要](querySummary/README.md)
- [只读 SQL 高亮与复制](sqlPreview/README.md)，复制成功后按钮短暂显示绿色对勾。

- [库表管理弹窗](objectManagementModal/README.md)：可视化库表编辑、名称确认与 SQL 预览。

- [对象管理共享表单](objectManagementForm/README.md)：弹窗与页面复用的库表字段展示。
- [表设计标签页](tableDesigner/README.md)：新建表和设计表共用字段编辑卡片及保存、预览工具栏。

- [dataCellEditor](dataCellEditor/README.md)：数据页双击后的单元格输入与保存/取消。

- [newRowCell](newRowCell/README.md)：新增行常驻输入表单。

操作文案采用简短动作：预览、复制、运行选中内容、转储文件；语句结果提示使用“执行语句”，文件格式与技术错误说明按需保留 SQL。

- [AI 配置](../../../components/aiSettings/README.md)：顶部模型与 API Key 弹窗。

- [优化预览](sqlOptimization/README.md)：原文、建议和说明。

- [AI 服务商图标](../../../components/aiProviderIcon/README.md)：按服务商 profile 展示亮暗主题图标。

- [dataExport](dataExport/README.md)：转储摘要、实时日志、进度及取消弹框。
- [ORM 导出](ormExport/README.md)：选择框架、目标包名及查看生成结果。

- [SQL 语法补全下拉](sqlCompletionSelect/README.md)：Ant Design Select 候选展示。

- [时间字段输入](temporalInput/README.md)：表设计默认值、数据单元格与新增行复用日期时间选择。
