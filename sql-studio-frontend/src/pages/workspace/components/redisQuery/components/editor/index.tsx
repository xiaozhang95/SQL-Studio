import { autocompletion } from '@codemirror/autocomplete'
import type { EditorView, ViewUpdate } from '@codemirror/view'
import CodeMirror from '@uiw/react-codemirror'
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { redisCompletion } from '@/databases/redis/editor'
import { useTranslation } from '@/hooks/useTranslation'
import type { ThemeMode } from '@/typings/theme'

import { useQueryShortcut } from '../../../../hooks/useQueryShortcut'
import { useSQLCompletionPopup } from '../../../../hooks/useSQLCompletionPopup'
import type { WorkspaceModel } from '../../../../hooks/useWorkspace'
import { sqlEditorAppearance } from '../../../../utils/editorAppearance'
import { editorTabKeymap } from '../../../../utils/editorKeymap'
import SQLCompletionSelect from '../../../sqlCompletionSelect'

export type RedisEditorModel = Pick<WorkspaceModel, 'onEditorReady' | 'onEditorUpdate' | 'onEditorDispose' | 'rememberEditor' | 'getCurrentSQL' | 'getEditorHistory' | 'tab'>
type Props = {
  model: RedisEditorModel
  themeMode: ThemeMode
  shortcutEnabled: boolean
  onRun: (view: EditorView) => void
  onViewChange: (view: EditorView | null) => void
  onContentChange: (hasText: boolean) => void
}

const editorSetup = { foldGutter: false, autocompletion: false }
const localCompletion = autocompletion({ override: [redisCompletion] })
const objectKinds: ReadonlyMap<string, never> = new Map<string, never>()

export default function Editor({ model, themeMode, shortcutEnabled, onRun, onViewChange, onContentChange }: Props) {
  const { t } = useTranslation()
  const completion = useSQLCompletionPopup()
  const { update: updateCompletion } = completion
  const [initial] = useState(() => ({ value: model.tab.sql, extensions: [sqlEditorAppearance, editorTabKeymap, ...model.getEditorHistory(model.tab.id)] }))
  const extensions = useMemo(() => [...initial.extensions, localCompletion, ...completion.extensions], [initial.extensions, completion.extensions])
  const editor = useRef<EditorView | null>(null)
  const callbacks = useRef({ model, onViewChange, onContentChange })
  useLayoutEffect(() => {
    callbacks.current = { model, onViewChange, onContentChange }
  }, [model, onViewChange, onContentChange])
  useLayoutEffect(
    () => () => {
      if (editor.current) callbacks.current.model.onEditorDispose(editor.current)
      callbacks.current.onViewChange(null)
    },
    []
  )
  useQueryShortcut({
    enabled: shortcutEnabled,
    editor,
    run: () => {
      if (editor.current) onRun(editor.current)
    }
  })
  const onUpdate = useCallback(
    (update: ViewUpdate) => {
      updateCompletion(update)
      callbacks.current.model.onEditorUpdate(update)
      if (update.docChanged) callbacks.current.onContentChange(Boolean(update.state.doc.toString().trim()))
    },
    [updateCompletion]
  )

  return (
    <>
      <div
        style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', userSelect: 'text', cursor: 'text', position: 'relative' }}
        onScrollCapture={model.rememberEditor}
        onBlurCapture={() => model.getCurrentSQL()}
        onClickCapture={() => {
          const view = editor.current
          if (view && !view.hasFocus) view.focus()
        }}
      >
        <CodeMirror
          value={initial.value}
          extensions={extensions}
          theme={themeMode}
          height="100%"
          style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}
          aria-label={t('Redis 命令编辑器')}
          basicSetup={editorSetup}
          indentWithTab={false}
          onCreateEditor={(view) => {
            editor.current = view
            callbacks.current.model.onEditorReady(view)
            callbacks.current.onViewChange(view)
          }}
          onUpdate={onUpdate}
        />
      </div>
      <SQLCompletionSelect completion={completion} objectKinds={objectKinds} label={t('Redis 命令')} />
    </>
  )
}
