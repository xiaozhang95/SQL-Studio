# 工具栏图标按钮

界面固定文案通过共享 useTranslation 跟随已保存语言切换；SQL、用户输入和数据库返回内容按原文展示。

ToolbarButton 是工作区查询、结果、表设计、字段编辑、历史记录、SQL 预览和树加载重试共用的 Ant Design text Button，仅显示图标，继承全局标准尺寸，提供禁用、加载和危险反馈。

必传 `icon` 和 `label`，后者作为 `aria-label`。写入风险和禁用原因可通过 `aria-description` 补充。其余参数沿用 ButtonProps，`showLabel` 可展示操作文字。`onClick` 等回调直接透传。

`forwardRef` 透传 Button 引用，兼容 Dropdown 与 Popconfirm 触发器。Upload 包裹时沿用父层的文件选择行为。

`showLabel` 默认为 false，Redis 键详情、命令行和发布订阅开启后显示与提示相同的翻译标签。

工具按钮复用 Dock 控件的半透明底板和细边框，纯图标按钮使用 6px 圆角，显示文字时使用 8px。悬停时底板轻微放大，图标与文字保持原尺寸，底色和前景色沿用共用样式。悬停与键盘聚焦共用主题色交互阴影。危险和按下状态保留对应的语义色。
