# 全局应用导航

[源码](index.tsx)

左侧浮动 Dock 从工作区入口开始排列四个页面入口，底部提供主题切换、更新状态和系统设置。背板与外层卡片共用主题派生的半透明底色、15px 圆角和背景模糊，宽度随视口调整。

## 导出

`default AppRail`，同时导出 `AppSection` 类型。

## 参数

- `section`：当前页面，`workspace | agent | monitor | sync`。
- `themeMode`：当前实际亮暗模式，用于切换图标和目标主题。
- `onOpenWorkspace()`：打开工作区。
- `onOpenAgent()`：打开 AI 助手。
- `onOpenDatabaseSection(section, scope?)`：打开监控或同步；监控可携带当前连接范围。
- 其余 `AppearancePreferences`：`themePreference`、`fontSizePreference`、`language`、`onAppearanceSave`、`themeReady`。

## 行为

- 导航按钮使用 `aria-current="page"`。当前项以白色线性图标、主题蓝底板和蓝色状态点呈现。状态点由 [index.scss](index.scss) 的伪元素绘制。导航锁定时保留状态点。可用入口悬停时保留底色，键盘聚焦时显示共享主题色外阴影。底板轻微放大，图标保持原尺寸。入口使用可访问名称和 Ant Design 的交互反馈，关闭文字浮层。
- 侧栏按钮使用全局 Ant Design 按钮主题，页面入口与辅助入口共用 10px 圆角。
- 监控指标和同步数据库入口与连接右键菜单共用 [StudioIcon](../studioIcon/README.md) 的图标定义。
- 主题按钮保存与当前相反的主题，保留现有字号和语言；保存期间显示加载态。
- Electron 检查更新时，[侧栏更新入口](components/updateIndicator/README.md)在主题分隔线上方显示加载图标，发现新版本后切换为下载图标。Windows 安装版点击后显示圆环进度，校验完成后可重启安装。下载、加载、进度环和重启安装与主题、设置共用 18px 的 StudioIcon、辅助入口尺寸及 Dock 底板。检查和下载期间仅显示状态。侧栏和设置页共用 [桌面更新状态](../../hooks/useDesktopUpdates/README.md)。
- 系统设置入口使用 [StudioIcon](../studioIcon/README.md) 的滑块图标，与主题入口共用 18px 尺寸，通过 `SystemSettings variant="rail"` 打开设置弹窗。
- Web 和桌面共用左侧导航；窄屏收窄导航栏并保留图标入口。高度不足时导航栏独立纵向滚动，入口保持原有尺寸。

## 边界

组件不读取工作区数据、不直接导航，所有跳转由 App 传入；主题保存失败时保持当前主题，不额外提示。
