# CHAT

只读页面配置包括消息长度、工具显示名称和布局尺寸。`CHAT.content` 使用 CSSProperties 约束正文和输入区的满宽布局与主题内边距。`modelSelectorWidth` 为底部模型按钮的宽度上限（192px）。模型图标由 [AIProviderIcon](../../../../../components/aiProviderIcon/README.md) 共用尺寸。

`modeMenuWidth`（312px）为底部权限说明区的宽度上限，窄窗口按视口收缩。`modeConfirmationWidth`（720px）为模式切换确认弹窗的桌面宽度，窄屏由 Ant Design Modal 适配。

spacing统一Agent内容节奏：block=middle（原生16px）用于文字/表格/代码/卡片和独立区块，detail=small（原生8px）用于同组元数据、标签/参数和按钮。外层容器负责间距，子组件不重复追加外边距。

roundSwitch 集中虚拟窗口大小（5 轮）、未测高度估算（520px）和末尾判定容差（2px）。只控制本地展示，不影响持久历史和服务端读取。

轮次滚动使用 1 秒的最短加载提示时长。过程详情直接展示，使用 Think 原生折叠动画。

`iconButton` 统一发送、终止生成和回到底部使用的 Ant Design 圆形按钮配置。发送使用 primary，终止生成使用 danger，回到底部使用 default。`copyControl` 为复制操作提供标准高度和 Dock 底板，通过共享样式复用方形图标按钮的 6px 圆角与交互反馈。

resultIndexWidth 统一二维结果表格的序号列宽度（56px）。
侧栏尺寸与工作台共用[sidebarLayout](../../../../../constant/sidebarLayout/README.md)，不再维护独立默认值。
composerResize 集中输入区拖拽高度边界（最小 108px、紧凑 96px、最大 560px）、聊天预留高度 180px、键盘步长 24px 与顶部手柄高度 8px。composerRows 默认 2–8 行。

工具展示仅提供业务名称及结果标题，不再维护对应 HTTP 端点映射；实际由 Go 业务模块进程内执行。
