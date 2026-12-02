# 外观选项卡片

AppearanceCards<T extends string> 提供主题、字号与语言共用的受控单选卡片，接收 label、value、onChange(T)、disabled 和只读 options（value、label、preview）。标签和预览由宿主提供，语言选项保留各自原生名称。整张卡片使用原生 Radio 标签，可点击预览或文字选择，保留单选组键盘操作；onChange 只更新宿主草稿，不保存。

预览占满上方区域，选项名称在下方居中。布局通过 Radio 公开 styles 与主题 token 设置，外框使用共享二级卡片样式。卡片按可用宽度自动换行，预览仅作装饰，不重复向辅助技术朗读。尺寸定义见 [settings](../../constant/settings/README.md)。

普通卡片使用与其他中性控件一致的 `colorBorderSecondary` 描边，亮色模式使用浅灰底，可操作时悬停显示主题色交互阴影。当前选项使用 `cardDockStyles(token).selectedDetail` 提供的透明边框、主题蓝底和白字，静止时无阴影。主题缩略图用各自的亮暗主题呈现。主题、字号和语言卡片的整个可点击区域使用手型光标，禁用时显示禁用光标。卡片保留原生键盘和表单交互，标签字号继承全局界面字号。
