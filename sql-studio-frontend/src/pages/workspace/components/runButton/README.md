# 运行按钮

`RunButton({ disabled, onClick })` 是 SQL 窗口和 Redis 编辑器共用的运行操作。复用 [ToolbarButton](../toolbarButton/README.md) 的标准尺寸、半透明底板和细边框，按钮中只显示播放图标。「运行」作为可访问名称，平台快捷键（`Control+Enter` / `Meta+Enter`）通过 `aria-keyshortcuts` 提供。

调用方传入禁用状态和执行回调。执行时由各工具栏通过红色图标按钮提供「取消执行」操作。
