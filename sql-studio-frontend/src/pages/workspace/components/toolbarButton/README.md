# 工具栏图标按钮

界面固定文案通过共享 useTranslation 跟随已保存语言切换；SQL、用户输入和数据库返回内容按原文展示。

ToolbarButton 是工作区查询、结果、表设计、字段编辑、历史记录、SQL 预览和树加载重试共用的 Ant Design text Button，仅显示图标，继承全局标准尺寸，提供悬停提示、禁用、加载和危险反馈。

必传 icon 和 label，label 作为 aria-label 及默认 Tooltip；可选 hint 覆盖悬停说明，例如重新执行的写入风险或暂存修改导致禁用的原因。`tooltipProps` 可设置提示的打开状态与触发方式，供带弹层的按钮协调提示。其余参数沿用 ButtonProps，但不接收 children/type/title/aria-label，避免文字按钮和重复说明。默认无业务状态，onClick 等回调直接透传。

Tooltip 外层 span 保证禁用按钮仍能显示说明，forwardRef 将 Button 引用透传，兼容 Dropdown 触发器；Upload 包裹时沿用父层的文件选择行为。不修改任何执行、导入导出或确认逻辑。

`showLabel` 默认为 false，Redis 键详情、命令行和发布订阅开启后显示与提示相同的翻译标签。

普通工具按钮复用 Dock 按钮的半透明底板和细边框，悬停时保持尺寸和颜色。危险和按下状态保留对应的语义色。
