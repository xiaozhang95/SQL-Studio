# 统一控件外观

[源码](index.ts)

`appearance.controlSize` 由根 Provider 提供 `middle` 标准尺寸，按钮、输入框、下拉框、表格、分页、卡片和导航沿用对应组件的标准外观。标准按钮和输入框高 30px。[共享 Switch](../../components/switch/README.md) 使用 `appearance.switchSize`，是唯一默认采用 `small` 的控件。连接、数据库和 Schema 范围选择器的宽度上限为 240px，结果集选择器与筛选框宽度为 220px。侧栏标题、搜索栏与结果导航共用 `panelHeaderRowStyle`，单行最小高度为 42px，计入底部分隔线。查询工具栏的间距由所在卡片和控件高度决定。Dock 页面入口使用 22px 线性图标和 36–46px 底板，主题、设置与更新入口使用 18px 图标和 32–38px 底板。

圆角沿用 Ant Design 默认 token，App 不设置全局 borderRadius 覆盖，appearance 不维护圆角数值。不得在业务组件中随意另设字号、边框、弧度或混用尺寸。局部布局使用 style/styles，确需覆盖原生选择器时只放 app.scss。

`tagDefaults` 通过全局 Provider 为 Ant Design Tag 设置圆角和淡外阴影。中性标签使用 Dock 半透明底板与细白边，有色标签保留 `color` 和 `variant` 对应的颜色。状态标签在正文、表格和标题中保持紧凑，`toolbarTagStyle(token)` 让查询工具栏里的标签与操作按钮同高。

`choiceControlDefaults` 为 Radio 和 Checkbox 的可见图标提供共享外观。可用的未选中或半选控件使用半透明底板、细白边和四周淡阴影，选中控件使用主题主色投影。控件保留原生尺寸、勾选标记、键盘焦点和禁用反馈。`cardRadioIconStyle` 供模型与偏好选项卡片共用，隐藏单选圆点并保留原生键盘操作。

`engineSelectStyles` 允许带引擎图标的选择器显示向四周扩散的底板阴影。长连接名在选项标签自己的文字层省略。

## 按钮层级

- 每个页面或弹窗操作面只设置一个 primary 主操作：工作台「运行」、AI「发送」、同步「同步检查/开始同步」、设置与连接弹窗「保存」。
- 常规次级操作使用 default；工具栏和低频操作使用 text/icon，并提供 Tooltip 与可访问名称。
- Modal 与 AntApp 确认弹窗通过 `overlayDefaults(token)` 将确认按钮默认为 default；桌面退出时的查询保存确认使用 primary，写入确认可使用 warning 按钮，危险与禁用语义保留。
- 主按钮的悬停、按下颜色和阴影沿用 [Ant Design 主题算法](../theme/README.md)。
- 按钮保留 Ant Design 的状态语义和键盘焦点样式。可用的标准中性按钮使用共享 Dock 底板，悬停和按下均保留细边框。禁用按钮沿用原生禁用外观。全局按钮共用 Dock 的轻微悬停缩放。缩放作用于按钮外观，文字和图标保持原尺寸。禁用和加载状态无缩放。全局样式以零特异性重置浏览器默认的按钮焦点外框。

## 面板与弹窗

根 Provider 通过 `overlayDefaults(token)` 统一 Modal、AntApp 确认框和 Drawer 的遮罩，使用新建连接同款的 8px 背景模糊及主题遮罩色。Modal 共用卡片外框并沿用 Ant Design 默认位置。系统设置弹窗宽 920px，正文高度由其[布局配置](../../components/systemSettings/constant/settings/README.md)统一控制。

`floatingPanelStyle(token)` 供气泡、提示、下拉菜单、选项列表、页签溢出菜单及日期时间选择器使用。浮层复用二级卡片的半透明底色、圆角、细边框及四周阴影，气泡和提示使用无箭头外框。右键菜单和各级子菜单禁用文字选取。补全浮层也通过该函数合并编辑器字体和交互样式。

`formModalStyles` 定义连接与系统设置弹窗的内部布局。标题行最小 56px、底栏最小 58px，连接弹窗的正文随内容展开，超出视口时由 Ant Design 滚动。系统设置通过正文样式指定视口相关高度，左右区域独立滚动。水平内边距为 Ant Design `padding`，分隔线随主题切换。标题、正文、分栏和底栏共用 Modal 的 `colorBgElevated` 底色。业务表单使用左侧标签与右侧控件。

`scrollingModalBodyStyle` 供转储与 SQL 优化预览共用。正文仅纵向滚动，正文高度上限为视口减 240px，最少留出 160px。

`railButtonStyle` 供全局导航和设置图标入口共用尺寸及默认 `borderRadius`。
