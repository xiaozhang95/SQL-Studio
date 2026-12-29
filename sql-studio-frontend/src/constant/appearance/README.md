# 统一控件外观

[源码](index.ts)

`appearance.controlSize` 由根 Provider 提供 `middle` 标准尺寸，按钮、输入框、下拉框、表格、分页、卡片和导航沿用对应组件的标准外观。标准按钮和输入框高 30px。[共享 Switch](../../components/switch/README.md) 使用 `appearance.switchSize`，是唯一默认采用 `small` 的控件。连接、数据库和 Schema 范围选择器的宽度上限为 240px，结果集选择器与筛选框宽度为 220px。侧栏标题、搜索栏与结果导航采用统一的 42px 基础行高，侧栏搜索行上下无分隔线。查询工具栏的间距由所在卡片和控件高度决定。Dock 页面入口使用 22px 线性图标和 36–46px 底板，主题、设置与更新入口使用 18px 图标和 32–38px 底板。

业务表单使用 `<Form {...horizontalForm(labelWidth)}>`。可选的 CSS 列宽默认 `112px`，最多占表单行宽的 45%。标签无冒号、右对齐，按控件高度垂直居中，长标签在列内换行。右侧控件列可收缩，校验和说明在输入框下方换行。仅绑定值的无布局 Form 和表格单元格保留原有结构。

标准表单控件、文字按钮和页签使用 Ant Design 的 8px 基础圆角，紧凑图标按钮和标签使用 6px。导航入口和内层卡片使用 10px，外层卡片与模态弹框使用 15px。不得在业务组件中随意另设字号、边框、弧度或混用尺寸。局部布局使用 style/styles；模块专属交互选择器放同目录 index.scss，Ant Design 原生选择器覆盖只放 app.scss。

`tagDefaults` 通过全局 Provider 为 Ant Design Tag 设置 6px 圆角。中性标签使用 Dock 中性底板与主题细边，有色标签保留 `color` 和 `variant` 对应的颜色。状态标签在正文、表格和标题中保持紧凑，`toolbarTagStyle(token)` 让查询工具栏里的标签与操作按钮同高。

`choiceControlDefaults` 为 Radio 和 Checkbox 的可见图标提供共享外观。可用的未选中或半选控件共用表单控件的中性底板与主题中性描边。禁用态沿用组件主题。亮暗主题的蓝底选中控件静止时无阴影，键盘聚焦时使用主题色交互阴影。控件保留原生尺寸、勾选标记、键盘焦点和禁用反馈。`cardRadioIconStyle` 供选项卡片和按钮式选项使用，隐藏单选圆点并保留原生键盘操作。`dock-choice-group` 让按钮式单选项复用文字按钮的边框、底色、圆角、主题蓝选中态、交互阴影和悬停底板缩放。

## 按钮层级

- 每个页面或弹窗操作面只设置一个 primary 主操作。AI「发送」、同步当前步骤的「同步检查」或「开始同步」、设置与连接弹窗「保存」使用 primary。工作台「运行」沿用 Dock 中性图标按钮。
- 常规次级操作使用 default，工具栏和低频操作可使用文字或图标按钮。纯图标按钮提供可访问名称。
- Modal 与 AntApp 确认弹窗通过 `overlayDefaults` 将确认按钮默认为 default；桌面退出时的查询保存确认使用 primary，写入确认可使用 warning 按钮，危险与禁用语义保留。
- 主按钮使用主题色底板，在键盘聚焦和按下时显示 [主题色交互外阴影](../theme/README.md)。
- 按钮沿用 Ant Design 的交互状态。Button 主题令牌关闭额外焦点描边，键盘聚焦显示共享的主题色交互阴影。可用的标准中性按钮使用共享 Dock 底板，悬停和按下均保留细边框。禁用按钮沿用原生禁用底色与前景色。普通按钮和带边框的表单控件在常态和禁用态使用当前主题的统一中性描边。页面内和弹层中的可用按钮默认使用 Dock 的轻微悬停缩放，涵盖原生按钮、Ant Design Button 和按钮式单选项。系统设置和连接表单通过 `formModalRootClassName` 保留操作按钮原尺寸及悬停颜色。缩放作用于按钮外观，文字和图标保持原尺寸。禁用和加载状态保持原尺寸，例如执行期间禁用的页签关闭按钮，以及正在复制的图标按钮。动效随系统的减少动态效果偏好。

## 面板与弹窗

根 Provider 通过 `overlayDefaults(token, titleBarHeight = 0)` 统一 Modal、AntApp 确认框和 Drawer 的遮罩，使用 14px 背景模糊及主题遮罩色。抽屉底色和遮罩从窗口顶部铺到底部。Electron 使用预加载桥提供的标题栏高度作为抽屉面板的顶部内边距，让标题和操作按钮避开原生窗口控件。浏览器不增加内边距。Modal 共用 1px 卡片外框，沿用 Ant Design 默认位置。标准弹窗和 AntApp 确认框的容器增加垂直内边距，分栏表单使用专用正文高度。系统设置弹窗宽 920px，正文高度由其[布局配置](../../components/systemSettings/constant/settings/README.md)统一控制。

`floatingPanelStyle(token)` 供气泡、提示、下拉菜单、选项列表、页签溢出菜单及日期时间选择器使用。浮层复用二级卡片的半透明底色、圆角和细边框，外框统一读取 [app.scss](../../app.scss) 的 `--floating-panel-shadow`。亮色阴影向下偏移 6px，模糊半径 22px，主题色占 14%。暗色向下偏移 2px，模糊半径 8px，主题色占 8%。气泡、确认气泡和提示使用无箭头外框，关闭根节点的原生投影滤镜。普通 Select 和补全候选通过 `selectPopupRootStyle(token)` 共用外框和 `paddingXXS`（4px）留白，选项沿用原生高度、圆角与内边距。可滚动列表首尾各预留一半 `paddingXXS`，水平裁切边界延伸至浮层已有的 4px 留白，供选项的焦点与按下阴影淡出。页签溢出菜单为选中项预留阴影空间。右键菜单和各级子菜单禁用文字选取。

表单的 [AutoComplete](../../components/autoComplete/README.md) 通过共享组件显式传入 `selectPopupRootStyle(token)`，补齐 Ant Design AutoComplete 自行传递语义样式时替换掉的全局 Select 浮层配置。

`layoutDividerBorder` 是设置、连接、Redis、同步和 Agent 使用的布局分隔线，线宽与颜色随主题令牌。`formModalStyles` 提供连接与系统设置共用的弹窗外框，标题和底栏采用该分隔线。标题行最小 56px、底栏最小 58px。连接弹窗按视口设定外框高度，类型网格和表单分别按当前步骤滚动。系统设置按视口设定正文高度，左右区域独立滚动。水平内边距为 Ant Design `padding`。标题、正文、分栏和底栏共用 Modal 的 `colorBgElevated` 底色。查询结果导出等紧凑弹窗以标准 Modal 留白分隔标题、正文和底栏。业务表单使用左侧标签与右侧控件。

`scrollingModalBodyStyle` 供查询结果导出、转储与 SQL 优化预览共用。正文仅纵向滚动，正文高度上限为视口减 208px，最少留出 160px。

`railButtonStyle` 和 `railUtilityButtonStyle` 提供导航与辅助入口各自的尺寸，圆角共用全局 `borderRadiusLG`（10px）。
