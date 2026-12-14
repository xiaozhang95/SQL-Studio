# 连接与对象侧栏

侧栏右沿与 AI 助手侧栏共用 `--layout-divider`，随亮暗主题切换。

界面固定文案通过共享 useTranslation 跟随已保存语言切换；SQL、用户输入和数据库返回内容按原文展示。

[组件索引](../README.md) · [源码](index.tsx)

侧栏复用 [DatabaseExplorer](../databaseExplorer/README.md) 的 `model` 和 `onOpenDatabaseSection` 类型，额外使用工作区的 `connectionLoading` 判断首次加载状态。连接列表错误和重试由工作区顶部横幅展示。打开已保存连接失败时，侧栏在该连接下方显示原因及重试入口。

explorer/updateExplorer 将树布局转发为受控状态，随工作区索引保存和恢复，不与查询范围联动。

sidebarWidth/setSidebarWidth 为与Agent历史栏共用的受控偏好宽度，交互由 useSidebarResize 管理。右边缘的 [PanelResizer](../../../../components/panelResizer/README.md) 在 6px 拖动区内居中显示 2 × 40px 竖向手柄，支持拖拽、键盘左右/Home/End 和双击重置；默认 272px，最小 200px，最大 560px，随工作区大小收紧以保留主区域空间。拖动结束提交一次宽度并随工作台轻量布局索引保存；调整期间不改变连接和查询范围，hover/拖动反馈沿用原生悬停 token。

侧栏通过 [SidebarHeader](../../../../components/sidebarControls/README.md) 展示「对象」标题和新建连接入口。新建连接使用标准尺寸的 Ant Design 中性填充图标按钮，与新增页签共用 Dock 底板和细边框。按钮通过可访问名称提供操作说明。侧栏宽度分隔条接受键盘焦点。DatabaseExplorer 在连接树上方使用同模块的 SidebarSearch。标题行和搜索行均与 AI 助手会话栏共用布局，搜索行下方的 4px 留白与 Redis 键浏览对齐。无连接时显示空态，连接、库、表共享独立滚动区域。新建连接可从对象栏或工作区空态进入，执行历史入口位于查询工具栏。连接的打开、关闭、编辑和删除均位于树根右键菜单。

接收 `layout: ReturnType<typeof useSidebarResize>` 和 `onNewConnection()`，由工作区统一管理实际显示宽度及拖动事件。对象栏固定显示，使用共享卡片，右侧拖动区跟随显示宽度。

已有连接时刷新列表保留树实例。首次加载且暂无连接时，侧栏通过 ContentLoading 显示加载提示。

执行 SQL 或打开弹窗时，侧栏不插入动态状态说明，搜索框、树体高度和节点位置保持稳定；操作占用仍沿用 running 控制。
