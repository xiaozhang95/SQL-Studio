# 编辑器外观扩展

sqlEditorAppearance、sqlPreviewAppearance 为 CodeMirror 原生 EditorView.theme 扩展，由 QueryEditor/SQLPreview 添加到 extensions。无入参、无业务状态或副作用，编辑器界面颜色引用当前主题 token。语法高亮沿用 CodeMirror 随亮暗主题提供的高亮扩展。

编辑器与只读预览使用系统默认字体，字号直接使用全局界面字号。行号栏背景贴齐侧栏分隔线，宽度随实际行数调整。普通行号使用主题正文色 `--text`。SQL 编辑器的当前行与行号背景共用 `--subtle-highlight-bg`，即 4% 不透明度的基础文字色，行号使用主题正文色。Redis 编辑器的当前行沿用半透明主色底。行号与代码之间保留一条主题次级边框竖线分隔，不留额外占位。CodeMirror 绘制的选区在亮色和暗色下分别使用 28% 和 42% 的主题主色。半透明的当前行允许下层选区透出。编辑器顶部内边距使用主题 `paddingXXS`，使首行贴近工具栏。只读扩展保持全文展开和自动换行所需的可见溢出。补全弹层由 sqlCompletionSelect 使用 Ant Design Select 展示，并读取当前编辑区字体。扩展作用于使用它的编辑器。
