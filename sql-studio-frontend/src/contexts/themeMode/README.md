# 当前主题模式

`ThemeModeContext` 提供已解析的 `ThemeMode`（`light` 或 `dark`），独立渲染时默认 `light`。App 将系统偏好解析后的模式注入子树。使用 `useContext(ThemeModeContext)` 给 CodeMirror 等需要显式模式的组件传值，颜色仍取自主题令牌。
