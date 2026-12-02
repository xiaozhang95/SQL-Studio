# 主题缩略预览

ThemePreview({preference: ThemePreference}) 为主题卡片绘制 SQL 工作区缩略图，light/dark 展示对应主题，system 并列展示亮暗缩略图。内部 WorkspacePreview 使用 Ant Design 对应算法的原生颜色 token 绘制 Rail、对象栏、页签、主色运行按钮、编辑器代码行和结果网格，不依赖图片资源或真实数据，也不改变全局主题。

组件无状态和回调，仅用于 [appearanceCards](../appearanceCards/README.md) 的装饰预览，固定高度来自 [settings](../../constant/settings/README.md)。普通界面文字与字体不受预览影响。

缩略图使用 `createThemeConfig` 取得对应模式的令牌，使用 `studioCanvasStyle` 和 `cardDockStyles` 绘制画布、浮动 Dock 和工作台卡片，当前页签使用主色底板，Dock 与卡片共用缩略尺寸下的圆角令牌。缩略图的外框、内部卡片、控件和分隔线共用对应主题的 `colorBorderSecondary`，亮暗预览各自取色。
