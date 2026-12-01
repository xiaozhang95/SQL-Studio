# 统一控件外观

[源码](index.ts)

`appearance.controlSize` 由根 Provider 提供 `middle` 标准尺寸，按钮、输入框、下拉框、表格、分页、卡片和导航沿用对应组件的标准外观。标准按钮和输入框高 30px。[共享 Switch](../../components/switch/README.md) 使用 `appearance.switchSize`，是唯一默认采用 `small` 的控件。连接、数据库和 Schema 范围选择器的宽度上限为 240px，结果集选择器与筛选框宽度为 220px。侧栏标题、搜索栏与结果导航采用统一的 42px 基础行高，侧栏搜索行上下无分隔线。查询工具栏的间距由所在卡片和控件高度决定。Dock 页面入口使用 22px 线性图标和 36–46px 底板，主题、设置与更新入口使用 18px 图标和 32–38px 底板。

标准表单控件、文字按钮和页签使用 Ant Design 的 8px 基础圆角，紧凑图标按钮和标签使用 6px。导航入口和内层卡片使用 10px，外层卡片与模态弹框使用 15px。不得在业务组件中随意另设字号、边框、弧度或混用尺寸。局部布局使用 style/styles，确需覆盖原生选择器时只放 app.scss。

`tagDefaults` 通过全局 Provider 为 Ant Design Tag 设置 6px 圆角和淡外阴影。中性标签使用 Dock 半透明底板与细白边，有色标签保留 `color` 和 `variant` 对应的颜色。状态标签在正文、表格和标题中保持紧凑，`toolbarTagStyle(token)` 让查询工具栏里的标签与操作按钮同高。

`choiceControlDefaults` 为 Radio 和 Checkbox 的可见图标提供共享外观。可用的未选中或半选控件使用半透明底板、细白边和四周淡阴影，可用控件使用共享主题色外阴影，暗色主题下静止选中使用较淡的投影，悬停和焦点使用交互投影。控件保留原生尺寸、勾选标记、键盘焦点和禁用反馈。`cardRadioIconStyle` 供模型与偏好选项卡片共用，隐藏单选圆点并保留原生键盘操作。

`engineSelectStyles` 允许带引擎图标的选择器显示向四周扩散的底板阴影。长连接名在选项标签自己的文字层省略。

## 按钮层级

- 每个页面或弹窗操作面只设置一个 primary 主操作：工作台「运行」、AI「发送」、同步「同步检查/开始同步」、设置与连接弹窗「保存」。
- 常规次级操作使用 default；工具栏和低频操作使用 text/icon，并提供 Tooltip 与可访问名称。
- Modal 与 AntApp 确认弹窗通过 `overlayDefaults(token)` 将确认按钮默认为 default；桌面退出时的查询保存确认使用 primary，写入确认可使用 warning 按钮，危险与禁用语义保留。
- 主按钮的按下颜色沿用 Ant Design 主题算法，主题色底板与悬停共用 [主题色外阴影](../theme/README.md)。
- 按钮沿用 Ant Design 的交互状态，通过 Button 主题令牌关闭额外焦点描边。可用的标准中性按钮使用共享 Dock 底板，悬停和按下均保留细边框。禁用按钮沿用原生禁用外观。按钮默认使用 Dock 的轻微悬停缩放。系统设置和新建／编辑连接弹框通过 `formModalRootClassName` 保留按钮原尺寸及悬停颜色和阴影。缩放作用于按钮外观，文字和图标保持原尺寸。禁用和加载状态无缩放。

## 面板与弹窗

根 Provider 通过 `overlayDefaults(token)` 统一 Modal、AntApp 确认框和 Drawer 的遮罩，使用 14px 背景模糊及主题遮罩色。Modal 共用 1px 卡片外框和浮层投影，并沿用 Ant Design 默认位置。标准弹窗和 AntApp 确认框的容器增加垂直内边距，分栏表单使用专用正文高度。系统设置弹窗宽 920px，正文高度由其[布局配置](../../components/systemSettings/constant/settings/README.md)统一控制。

`floatingPanelStyle(token)` 供气泡、提示、下拉菜单、选项列表、页签溢出菜单及日期时间选择器使用。浮层复用二级卡片的半透明底色、圆角、细边框及四周阴影，气泡和提示使用无箭头外框。下拉选项在虚拟列表的上下和两侧预留阴影空间，页签溢出菜单为选中项预留阴影空间。右键菜单和各级子菜单禁用文字选取。补全浮层也通过该函数合并编辑器字体和交互样式。

`formModalStyles` 定义连接与系统设置弹窗的内部布局。标题行最小 56px、底栏最小 58px，连接弹窗的正文在常规视口下至少 488px，可随内容展开，超出视口时由 Ant Design 滚动。系统设置通过正文样式指定视口相关高度，左右区域独立滚动。水平内边距为 Ant Design `padding`，分隔线随主题切换。标题、正文、分栏和底栏共用 Modal 的 `colorBgElevated` 底色。业务表单使用左侧标签与右侧控件。

`scrollingModalBodyStyle` 供转储与 SQL 优化预览共用。正文仅纵向滚动，正文高度上限为视口减 208px，最少留出 160px。

`railButtonStyle` 和 `railUtilityButtonStyle` 提供导航与辅助入口各自的尺寸，圆角共用全局 `borderRadiusLG`（10px）。
