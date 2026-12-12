# AI 助手布局

`ChatLayout` 使用 `ThemeModeContext` 和主题令牌组合页面主区域、可选错误通栏、会话侧栏和对话卡片。`ChatSidebar` 接收 `width`、`panelRef` 和窄屏状态，统一侧栏的外框与尺寸。

`ChatLoading` 在聊天模块载入及保存的布局恢复期间显示相同的两张卡片。桌面按工作区共享宽度展示会话栏占位，窄屏展示对话卡片。加载文案由调用方传入，恢复请求和重试由页面入口与 `useWorkspace` 管理。
