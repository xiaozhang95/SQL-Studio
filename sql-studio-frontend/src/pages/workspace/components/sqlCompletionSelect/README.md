# SQL 语法补全下拉

界面固定文案通过共享 useTranslation 跟随已保存语言切换；SQL、用户输入和数据库返回内容按原文展示。

`completion: ReturnType<typeof useSQLCompletionPopup>` 提供候选、当前项、光标位置及编辑区字体；`objectKinds: ReadonlyMap<string, SQLCompletionObjectKind>` 提供当前连接的对象类型。使用 Ant Design Select 的主题和虚拟选项，列表最大宽度 360px、高度 256px。锚点和弹层共享挂载于 body 的固定定位容器，采用视口坐标并随光标移动。

SQL 编辑器、Redis 多行编辑器和 Redis 命令行共享此候选展示；可选 `label` 覆盖候选框的无障碍名称，默认使用已翻译的“SQL 语法补全”。Redis 提供本地命令及参数详情，对象类型映射为空，各编辑器继续管理自己的执行和历史快捷键。

隐藏 Select 仅作定位锚点，输入焦点属于 CodeMirror；候选区阻止 mousedown 抢走焦点，点击调用原生补全命令。原生键盘选中项同步到 Select 并滚入可见区；选项保留字符串无障碍标签，字段/表/关键词来源仍由数据库 adapter 提供。

弹层复用工作台二级卡片的半透明底色、细边框和下拉浮层的主题色外阴影。Styles.popup.root/listItem 同步编辑区的字体、字重与行高，字号直接读取全局变量。选中项使用主题蓝底，详情继承字体。虚拟滚动条沿用对象树与表格的 6px 圆角尺寸和主题配色。左侧复用 AI 助手示例卡片的 `studio-icon-badge` 配色，用 Ant Design 图标区分关键字、函数、数据类型、数据库、Schema、表、视图、字段及其他候选；图标不参与候选值或文本插入，不用 emoji 或名称猜测对象类型。
