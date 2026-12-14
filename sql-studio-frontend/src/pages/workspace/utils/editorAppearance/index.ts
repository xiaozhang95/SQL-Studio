import { EditorView } from '@codemirror/view'

export const sqlPreviewLayout = { lineHeight: 1.4, paddingBlock: 4 } as const
const currentLine = 'color-mix(in srgb, var(--ant-color-text-base) 4%, transparent)'
const editorSelection = 'light-dark(color-mix(in srgb, var(--primary) 28%, transparent), color-mix(in srgb, var(--primary) 42%, transparent))'

// CodeMirror 提供原生样式扩展；编辑器内部外观不进入全局 Ant Design 覆盖文件。
export const sqlEditorAppearance = EditorView.theme({
  '&.cm-editor': {
    height: '100%',
    background: 'transparent',
    color: 'var(--text)',
    fontFamily: 'inherit',
    fontSize: 'var(--ant-font-size)'
  },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'inherit', lineHeight: '1.72' },
  '.cm-content': { paddingBlock: 'var(--ant-padding-xxs) 28px', paddingInline: 0 },
  '.cm-line': { padding: '0 20px 0 8px' },
  '&.cm-editor .cm-gutters': {
    // 固定行号覆盖横向滚动的代码，底色需要完全遮住下方文字。
    backgroundColor: 'light-dark(var(--dock-control-fill), color-mix(in srgb, var(--surface) 96%, var(--ant-color-text-base)))',
    color: 'var(--text)',
    borderRight: '1px solid var(--border)'
  },
  '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 27px' },
  '&.cm-editor .cm-activeLine': { background: 'var(--selection)', boxShadow: 'inset 2px 0 var(--primary)' },
  '&.cm-editor .cm-activeLineGutter': {
    backgroundColor: 'var(--selection)',
    color: 'var(--primary)',
    fontWeight: '500'
  },
  '.sql-editor &.cm-editor .cm-activeLine': { backgroundColor: currentLine, boxShadow: 'none' },
  '.sql-editor &.cm-editor .cm-activeLineGutter': { backgroundColor: currentLine, color: 'var(--text)' },
  '&.cm-editor .cm-selectionLayer .cm-selectionBackground, &.cm-editor.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground': {
    backgroundColor: editorSelection
  },
  '.ai-ghost': { color: 'light-dark(var(--ant-color-text-placeholder), var(--ant-color-text-tertiary))', whiteSpace: 'pre-wrap', pointerEvents: 'none' }
})

/** 只读文本按全文展开，滚动归属外层表格或弹窗。 */
export const sqlPreviewAppearance = EditorView.theme({
  '&.cm-editor': {
    background: 'transparent',
    color: 'var(--text)',
    fontFamily: 'inherit',
    fontSize: 'var(--ant-font-size)'
  },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'inherit', fontSize: 'inherit', lineHeight: sqlPreviewLayout.lineHeight, overflow: 'visible' },
  '.cm-content': { paddingBlock: `${sqlPreviewLayout.paddingBlock}px` }
})
