# 编辑器外观扩展

sqlEditorAppearance、sqlPreviewAppearance 为 CodeMirror 原生 EditorView.theme 扩展，由 QueryEditor/SQLPreview 添加到 extensions。无入参、无业务状态或副作用，编辑器界面颜色引用当前主题 token。语法高亮沿用 CodeMirror 随亮暗主题提供的高亮扩展。

编辑器与只读预览使用系统默认字体，字号直接使用全局界面字号。固定行号栏使用容器底色混入 4% 基础文字色的实色背景，遮住横向滚动到栏下方的代码，栏宽随实际行数调整。普通行号使用主题正文色 `--text`。SQL 编辑器的当前行与当前行号叠加 `--subtle-highlight-bg`，即 4% 不透明度的基础文字色。Redis 编辑器的当前行沿用半透明主色底。行号与代码之间保留一条主题次级边框竖线分隔，不留额外占位。CodeMirror 绘制的选区在亮色和暗色下分别使用 28% 和 42% 的主题主色。半透明的当前行允许下层选区透出。编辑器顶部内边距使用主题 `paddingXXS`，使首行贴近工具栏。只读扩展保持全文展开和自动换行所需的可见溢出。补全弹层由 sqlCompletionSelect 使用 Ant Design Select 展示，并读取当前编辑区字体。行内 AI 建议在亮色下沿用占位文字色，在暗色下沿用三级文字色。扩展作用于使用它的编辑器。
