# Agent 页面入口

界面固定文案通过共享 useTranslation 跟随已保存语言切换；SQL、用户输入和数据库返回内容按原文展示。

在 SQL Studio 内组合 Agent 功能，无外部参数，亮暗模式由 [ThemeModeContext](../../contexts/themeMode/README.md) 提供；页面切换、主题和系统设置由全局 [AppRail](../../components/appRail/README.md) 承载。记录由独立 Go 模块保存，内容见 [Agent 实现](../../agent/README.md)。退出回到工作区不会清除 SQL 草稿。

聊天模块载入和首次布局恢复复用 [聊天布局](../../agent/pages/chat/components/layout/README.md)。桌面先展示会话侧栏和对话卡片，窄屏只展示对话卡片，加载提示留在卡片内。Electron 标题与全局 Rail 仍由 App 提供。会话或布局恢复失败时，正常卡片内展示可重试的错误通栏。

会话加载、执行或历史切换期间通过 [navigationLock](../../contexts/navigationLock/README.md) 暂停 Rail 页面切换，避免未完成操作被切走。
