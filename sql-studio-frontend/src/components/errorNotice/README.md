# 错误提示

界面固定文案通过共享 useTranslation 跟随已保存语言切换；SQL、用户输入和数据库返回内容按原文展示。

`ErrorNotice` 统一页面顶栏、弹框和抽屉的错误展示。使用 Ant Design 亮暗主题的错误色、图标和描边，底色混合当前浮层色，并使用主题卡片圆角和投影。关闭按钮提供可访问名称。

`error?: string` 和 `errors?: readonly (string | undefined)[]` 提供错误原因，自动去重并保留换行。没有错误时返回 null。`title?: string` 用于补充具体操作标题，`action?: ReactNode` 放置重试等操作，`onClose?: () => void` 可清理调用方错误，`style?: CSSProperties` 用于所属区域的布局。

关闭只隐藏当前提示。原因变化后重新展示。`banner?: boolean` 用于页面顶部提示，为卡片下方留出间距，并限制消息区的最大高度。弹框和抽屉在各自的内容区内展示同款提示。
