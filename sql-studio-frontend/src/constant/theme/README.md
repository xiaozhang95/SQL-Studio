# 主题配置

`createThemeConfig(themeMode, fontSizeMode = 'standard')` 返回 App 使用的 Ant Design `ThemeConfig`。`themeMode` 选择亮色或暗色算法，`fontSizeMode` 通过主题和设置预览共用的 `uiFontSizes` 选择 12、14 或 16px，默认 14px。控件高度为 30px。函数无状态、请求和持久化。

亮暗主题的 `colorPrimary` 都使用 [Logo 放大镜描边](../../../public/studio.svg) 的蓝色 `#2569DF`。Ant Design 按当前算法派生悬浮色、按下色、信息色和其他语义色。亮色布局底为浅冷灰 `#e8ecf0`，容器底为 `#fafbfc`。暗色布局底为 `#000000`，容器底为 `#141414`。亮色浮层底为白色 `#ffffff`，暗色浮层底为接近主内容背景的 `#181818`。字体族沿用组件默认值。全局 `borderRadius` 为 8px，用于标准表单控件、文字按钮和页签。Ant Design 派生的 `borderRadiusSM`（6px）用于紧凑工具按钮和标签，`borderRadiusLG`（10px）用于导航入口及内层容器。Typography 的正文、标题和次级说明、Statistic 的指标标签以及 Tabs 页签的正常交互状态共用全局正文色 `colorText`。亮色主题的正文、辅助说明和普通图标共用实色黑 `#000`。占位与禁用前景分别使用实色灰 `#6e6e6e` 与 `#bfbfbf`。链接和状态文字使用各自的语义色。数据库图标的白色底板及外阴影统一使用 `--engine-icon-background` 和 `--engine-icon-shadow`。白底在亮色下带淡灰外阴影，在暗色下以底色对比区分。普通浮层复用主题二级卡片。Modal 与 Drawer 遮罩使用 Ant Design 的 `colorBgMask` 派生色和 14px 背景模糊。

CSS 变量键为 `sql-studio-theme`。工作区、Agent 与弹窗通过这个作用域读取 Ant Design CSS 变量。字号和主题由 `useThemePreference` 保存后应用。app.scss 将页签、按钮、表单控件、表格和其他组件各自的字号变量连接到 `--ant-font-size`，并保留标题、正文和小号文字的层级。`--selection` 从当前主色派生，供页面文本和 SQL 编辑器选区共用。

工作区、AI 助手、监控和同步使用 `colorBgContainer` 作为容器色。查询工作区的 SQL 编辑器和执行消息在亮色模式使用由布局底和容器底调出的浅灰内嵌面。数据结果和摘要表使用近白表身及共享浅灰表头。暗色工作区沿用半透明内嵌底板。Modal、Drawer 的内容区继承浮层底色 `colorBgElevated`。只读 SQL 预览与共用分页底栏随所在页面、浮层或卡片显示背景。

`colorBorder`、`colorBorderSecondary`、`colorBorderDisabled` 和 `colorSplit` 共用中性边框色，亮色为 `#dedede`，暗色为 `#292929`。卡片、弹框、分隔线、表格和带边框的普通控件均使用这一主题色。在各主题的布局、容器和浮层背景上保留细微的分隔线。Ant Design 的键盘焦点线宽通过 `lineWidthFocus` 设为 1px，Button 组件单独使用 0。app.scss 重置浏览器默认的按钮焦点描边，可用按钮在键盘聚焦时显示共享主题色阴影。输入框、数字输入框、下拉框和日期时间选择器在普通聚焦态使用透明边框与主题色柔和外阴影。校验状态使用对应语义色。填充式控件在校验失败和警告时分别使用 `colorError` 和 `colorWarning` 绘制边框，失焦时仍保留。

`controlItemBgHover` 和 `colorBgTextHover` 共用由容器底色派生的浅中性色，下拉选项、树节点、菜单、表格行和轻量导航统一读取。左侧 Dock 悬停时保留当前底色。`colorBgTextActive` 提供瞬时按下状态的中性底色。Tree 节点和 Table 数据行通过各自的组件主题令牌共用 `--row-selected-bg`，悬停时保持同色。亮色由画布底色混入 5% 的主题主色，呈淡蓝灰。暗色由容器底色混入 9% 的基础文字色。SQL 编辑器当前行使用 `--subtle-highlight-bg`，不透明度为 4%，保留下层的主题蓝选区。Select、Menu、Dropdown、AI 会话、更多菜单、频道列表及普通工具沿用主题蓝底和白色前景。悬停时保留选中色。复选、单选和开关的选中态沿用 Ant Design 的主题主色。单选与复选的空框共用表单控件的主题中性边框，禁用态沿用组件主题。系统设置的当前分类、默认模型及选中的主题、字号和语言均使用同一组主题选中色。

Ant Design Form 沿用默认字段间距，单行校验提示复用输入下方的间距。表格编辑等紧凑区域按需在组件内设置间距。

`studioCanvasStyle(token, mode)` 为应用和主题缩略预览提供画布，在中性底色上叠加四角和中心的主题蓝径向渐变。亮色的四角和中心分别以 8% 和 5% 的主题色起始，于各自半径的 38% 和 42% 处淡成透明。暗色对应起始强度为 17% 和 10%，淡出位置为 64% 和 75%。应用以 `--studio-canvas-center` 把亮色中心渐变同步绘制在外层面板和工作区内嵌底板上。该渐变固定于窗口中心，跨面板保持连续。`cardDockStyles(token)` 从主题令牌派生 Dock、卡片和内嵌区域的样式及面板间距。Dock 和外层面板共用 `surface` 的底色与四边等宽的 1px 描边。亮色使用实白浮层底色，暗色使用 58% 的浮层底色与背板模糊。面板的层次由底色、描边和卡片间距表达。卡片描边直接读取 `colorBorderSecondary`。模态弹框使用实色浮层底板。面板和详情卡片通过底色和描边区分层次。普通浮层由共享控件外观添加主题色阴影。`boxShadow`、`boxShadowSecondary` 和 `boxShadowTertiary` 关闭 Ant Design 的默认投影。外层面板和模态弹框使用 `panelBorderRadius`（15px），Card 与 Modal 的原生组件样式使用同一个值。详情卡片、普通浮层和内嵌区域使用 `borderRadiusLG`（10px）。`optionDetail` 在亮色模式使用浅灰底。`selectedDetail` 为设置中的选中卡片提供主题主色和白色前景，边框透明，键盘聚焦时显示交互阴影。外观预览在自己的 color-scheme 下复用这套配置。

`glassControl` 提供标准控件的 8px 基础圆角。app.scss 中的 Dock 控件变量供普通实体按钮、卡片页签和带边框的表单控件全局复用，也由 appearance 的 Tag 默认样式读取。中性控件在亮色使用实色浅灰底板，在暗色使用半透明底板，并共用主题细边，带语义色的控件保留状态颜色。普通、主操作和危险按钮及开关滑块的原生阴影均关闭。普通实体按钮和输入控件悬停时维持底色和前景色。`--dock-control-interaction-shadow` 供焦点、部分控件的按下状态和页签溢出菜单的选中项使用。树选中节点以灰底标示。主题蓝底控件的静止激活态由 `--dock-control-primary-active-shadow` 设为无阴影。普通按钮按下仍保留共享细边框，其余默认色按钮的悬停与按下边框取 `colorBorder`。可用按钮与左侧 Dock 入口默认使用 `1.03` 倍、`160ms` 的悬停外观缩放。系统设置和连接表单内的操作按钮悬停时保持原尺寸。新建连接的数据库类型卡片复用通用悬停缩放。文字和图标通过同一过渡值维持原尺寸，布局保持稳定，动效遵循系统的减少动态效果偏好。`--dock-control-border` 在亮暗主题下均引用 `colorBorderSecondary`。输入框、数字输入、下拉和日期时间字段的默认、悬停及聚焦状态共用该中性细边框（亮色 `#DEDEDE`，暗色 `#292929`）。悬停和聚焦通过外阴影提示。普通控件的禁用描边使用同色，禁用状态由底色与前景色表达。亮色交互阴影使用 14% 主题主色和 8px 模糊半径，暗色使用 18% 和 10px。工作台顶部的激活页签在亮暗主题下使用中心稍亮、边缘透底的径向主题渐变。输入框和下拉框沿用 Ant Design 的校验和禁用样式。设置分类和引擎选择复用同一实色主题选中态与透明边框。
