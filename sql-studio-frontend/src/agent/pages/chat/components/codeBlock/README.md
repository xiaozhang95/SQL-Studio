# CodeBlock

界面固定文案通过共享 useTranslation 跟随已保存语言切换；SQL、用户输入和数据库返回内容按原文展示。

text/language受控的只读代码预览。复用CodeMirror，支持SQL、JSON、JS/TS/JSX/TSX、Python，其他语言显示安全纯代码；不执行代码。标题显示语言及Ant Design复制按钮，复制不含围栏标记；支持亮暗主题、自动换行、超高滚动，流式未闭合围栏也展示已收到内容。extensions按语言和主题缓存。

代码区域使用系统/Ant Design 默认字体和全局界面字号，行高 1.72；语法高亮与复制保留。代码块显示所属语言和复制入口。回答中的 SQL 可通过 allowOpen 开启带工具按钮底板的「在查询页打开」图标，写入确认卡仅展示 SQL 和复制。

可选的 `title` 控制标题栏文案，缺省时显示语言名。`formatJson` 默认关闭，开启后为合法 JSON 增加换行和两空格缩进，解析失败时展示原文。复制始终使用原始文本。

代码卡片与工作区 SQL 预览面板共用公共 ContentCard 的 code 模式，通过 style/styles 提供外框与标题栏间距；[结果表格](../queryResult/README.md) 通过 Table 的 section 样式应用共享控件外观。标题栏与代码正文直接相接。代码内容裁切在圆角内，长代码仍可在编辑器内滚动。与相邻内容的间隔由 AnswerContent 或 WriteConfirmation 控制。

编辑器背景与文字颜色通过 CodeMirror 的原生主题扩展跟随 Ant Design，选择器复用工作区预览的优先级。CodeMirror 从 ThemeModeContext 读取实际亮暗模式。内容纵横内边距分别取 paddingSM 和 padding，最大高度与 Agent 结果预览共用 APPEARANCE.resultPreviewHeight。
