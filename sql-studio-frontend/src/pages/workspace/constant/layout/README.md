# 工作区尺寸配置

[源码](index.ts)

侧栏尺寸已移至共享[sidebarLayout](../../../../constant/sidebarLayout/README.md)：默认272px，范围200–560px，主区域至少保留520px，键盘步进24px。工作台与Agent使用同一份配置及宽度偏好。

此配置仅服务工作区，不放入全局主题；不包含可变页面状态或浏览器存储逻辑。

resultPanelLayout 为结果区只读尺寸：默认/最小 260px，编辑器预留 280px，键盘步进 24px。SQL 与 Redis 使用 `queryEditorPanelStyle` 保留这一高度，窗口较矮时查询页可纵向滚动。useWorkspace 恢复快照与 resultsDock 展示和拖动使用相同下限，旧记录不会继续压缩表头和数据区。

resultSQLLayout 仅定义普通查询 SQL 单元格列宽 520px；只读 SQL 完整展开、自动换行，没有独立限高或滚动条。独立 DDL 页铺满表体，长内容由外层表体滚动。

resultTableLayout 定义结果表的行号列 64px、普通数据列 200px、复选框列 32px；虚拟表格据此合计数值横向滚动宽度，避免表头、固定列与虚拟表体宽度不一致。列宽下限和键盘步进由 [useColumnResize](../../../../hooks/useColumnResize/README.md) 提供。

resultTabLayout.maximumVisibleTabs 为 8。超过 8 个数据结果集时使用 Select 切换，标签栏保留当前结果。执行回执不占结果标签。弹性布局使用 260px 的页签基准宽度。选择器与筛选框同时出现时，通过子网格共用列宽，面板小于 580px 时页签单独占行，小于 520px 时选中行提示或编辑操作也独立占行。`resultControlProps` 为结果集选择器和筛选框提供同一组中号尺寸（宽 220px，高 30px），`resultToolbarSpacing` 提供共用的 4px 垂直留白和 8px 组间距。

`resultExportLayout` 提供查询结果导出弹框的 460px 宽度、格式按钮组的 304px 最大宽度，以及中文 88px 和英文 120px 的标签列宽。标签列由 horizontalForm 限制为最多 45%，长标签允许换行。

`resultErrorTextStyle(token)` 提供结果状态、摘要和消息共用的 `colorErrorText`，详情支持换行。`resultTableViewportStyle(token)` 为数据结果和摘要表提供相同的内嵌边框、圆角及 12px 左右留白。它复用 `workspaceContentInsetStyle(token)` 的边框和圆角。亮色下数据区使用近白表身，SQL 编辑器和执行消息使用浅灰底板，并在窗口中心共用画布的局部渐变。暗色下这些区域共用半透明底板。

resultToolbarIconInset 由默认按钮尺寸与图标字号计算，提供结果页签的水平内边距。执行状态图标按 `controlHeight` 居中，与操作按钮采用相同宽度。

workspaceTabLayout.width=200：顶部工作区主标签固定等宽，长标题省略并保留悬停完整说明，关闭按钮位置保持一致；不改变下方消息、摘要和结果导航的宽度。

主页面签导航高度为标准控件高度加两倍 `workspaceToolbarGap`（当前为 46px）。`workspaceCardSections(token)` 让 SQL、Redis 和表设计的页签、工具栏和正文共享连续边缘。外沿分别读取主题边框，页签栏接缝独立保留透明底边占位，正文接缝无顶边，切换主题时各边独立更新。页签到工具栏使用 `workspaceToolbarGap`（主题 `paddingXS`，8px），SQL 工具栏到编辑器留出 `paddingSM`（12px），其他页面的工具栏到正文使用 `workspaceToolbarGap`，左右对齐使用 `paddingSM`（12px）。选择器和工具按钮的交互阴影可越过接缝。`workspaceTabLayout` 统一设置页签宽度和更多面板尺寸。`workspaceInset` 供消息、摘要、结果状态和工具栏使用。结果表和编辑器使用主题内嵌边框。

scopeCloseDialogLayout.width=560：关闭数据库或连接前的保存确认弹窗宽度。

`connectionModalLayout` 提供 940px 的弹窗宽度和 208px 的数据库列表宽度。弹窗常规高 636px，随视口收缩，最低 280px。窄视口把数据库列表收为顶部下拉框。

`connectionFormLabelWidth` 按界面语言提供连接表单的共享标签列宽。中文给必填标记和字段名预留空间，英文以表单宽度为基准弹性分配标签列。两种语言的字号变化都会同步调整列宽。

`objectTreeLayout.rowHeight` 为 30px，由连接对象树和 Redis 键树共用，与 28px 节点内容和 2px 行距一致。`switcherWidth` 为 20px，统一 Redis 键树的分组箭头与叶节点占位列宽。`objectTreeStyles(token, alignLeaves = false)` 生成 Tree 的 root、item、itemSwitcher 和 itemTitle 样式。连接树收窄叶节点占位，Redis 传入 true 以对齐分组。两棵树均保留右侧主题间距和上下留白 `blockInset`（每侧 8px），虚拟列表的可用高度扣除这部分空间。连接对象树在滚动结束 150ms 后保存位置。

Redis 键浏览和发布订阅共用 `redisPanelLayout`，左栏宽度取 280px 和面板宽度的 55% 中较小者。标题栏与搜索行沿用 `appearance.panelHeaderHeight`，与工作区其他工具栏对齐。

`queryScopeLayout` 定义查询范围选择器的统一上限 240px 和换行前的最小宽度 112px。

sqlCompletionLayout.width=360、height=256：Ant Design 语法候选下拉的最大尺寸，实际宽度受窗口限制。
