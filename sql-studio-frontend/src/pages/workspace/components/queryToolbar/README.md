# 查询工具栏

`QueryToolbar` 接收当前查询页的范围、已保存的连接和对象元数据。SQL 与 Redis 共用左侧连接和库下拉，dropdown 高度沿用 Ant Design 默认控件尺寸。调用者通过 `runActions` 在选择器后放置运行、取消与重试按钮，通过 `children` 提供靠右对齐的工具及导入、导出、执行历史。工具栏由 Flex 管理，左右与页签栏、编辑区共用查询卡片的 `paddingSM`，SQL 和 Redis 的工具栏与下方内容共用 `workspaceToolbarContentGap`（12px）。

工作台与 Redis 编辑器共用 [RunButton](../runButton/README.md) 的播放图标，执行快捷键通过可访问属性提供。执行中通过红色 [ToolbarButton](../toolbarButton/README.md) 图标按钮取消，按钮的可访问名称为「取消执行」。SQL 的 AI 工具和 Redis 工具位于导入、导出左侧。范围选择器共用 240px 的宽度上限。工具栏先将连接、库和 Schema 选择器等宽收缩至最小宽度，空间仍不足时换行，工具组沿右侧对齐。换行时继续使用统一的水平留白和紧凑行距。

工具栏只负责布局与分组，不读取执行状态；按钮的禁用、加载、危险语义由调用方传入。
