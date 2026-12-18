# DesktopTitleBar

Electron 标题栏，由 App 放在全局 Rail 与页面内容之前，横跨整个窗口。showTitle?: boolean 默认 true，控制最上方的应用标题；AI 助手显示当前语言的「AI 助手」。浏览器中返回 null；桌面中高度取自 preload 的只读 titleBarHeight：macOS 24px、Windows/Linux 32px。

title?: string 默认 SQL Studio，由 App 按当前页面计算：工作区使用活动页签的完整标题，AI 助手、监控、同步使用功能页名称，并通过 document.title 同步系统窗口标题。active?: boolean 默认 true；工作台在后台页保持挂载，但 App 直接按当前 section 计算标题，避免迟到更新覆盖。

标题栏透出 `studio-shell` 的画布，亮色保留淡蓝渐变，暗色使用微蓝的近黑底色，亮暗主题下均从窗口顶部延伸至页面内容。App 以窗口底部留白为基准收紧标题栏下方间距，Windows/Linux 减 10px，macOS 减 4px，最少留 4px，使上下视觉留白接近。文字使用 `token.colorText`。主题 token 变化后调用窄接口 setTitleBarTheme，同步窗口底色与 Windows/Linux 原生窗口按钮图标颜色；按钮使用透明底，弹窗遮罩打开时透出同一渲染层。系统主题源支持继续跟随系统。仅标题栏通过组件 style 的 `WebkitAppRegion` 设置拖动区域。

不读取数据库，不持久化新状态；桥接契约见 [desktop](../../typings/desktop/README.md)。

可见标题左侧展示 16px 应用 Logo。Windows 和 Linux 通过 `env(titlebar-area-x)` 与 `env(titlebar-area-width)` 读取原生窗口按钮让出的区域。Windows 标题在可用区域内左对齐，左侧留白取 `workspace-inset`。Linux 标题在可用区域内居中。macOS 使用两侧固定留白并保留系统红黄绿窗口按钮。长标题在可用宽度内省略，标题文字提供完整内容提示。
