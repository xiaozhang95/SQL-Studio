import { App } from 'antd'
import { useEffect, useRef, useState } from 'react'

import { getDatabaseAdapter } from '@/databases'
import type { DatabaseType } from '@/databases/typings'
import { useTranslation } from '@/hooks/useTranslation'
import { executeQuery, getDDL } from '@/services/database'
import type { WorkspaceTab } from '@/typings/workspace'

export type ViewDesignerOptions = {
  page: WorkspaceTab
  engine?: DatabaseType
  available: boolean
  blocked: boolean
  onBusyChange: (id: string, busy: boolean) => void
  onDirtyChange: (id: string, dirty: boolean) => void
  onCommitted: (id: string, table: string, name: string) => void
  onChanged: (id: string, database: string) => Promise<void>
}

export function useViewDesigner({ page, engine, available, blocked, onBusyChange, onDirtyChange, onCommitted, onChanged }: ViewDesignerOptions) {
  const { t } = useTranslation()
  const { modal, message } = App.useApp()
  const adapter = getDatabaseAdapter(engine)
  const { id, connectionId, database, schema = '', table } = page
  const creating = page.kind === 'view-create'
  const [name, setName] = useState('')
  const [draft, setDraft] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [loaded, setLoaded] = useState<{ key: string; ddl?: string; error?: string }>()
  const [error, setError] = useState<string>()
  const [previewSQL, setPreviewSQL] = useState('')
  const [saving, setSaving] = useState(false)
  const writing = useRef<AbortController | null>(null)
  const readKey = JSON.stringify([connectionId, database, table, revision])
  const loadedKey = useRef('')
  const baseline = loaded?.key === readKey ? loaded : undefined
  const definition = baseline?.ddl && adapter.viewEditor?.definition(baseline.ddl, database, table)
  const query = draft ?? (definition ? definition.query : '')
  const dirty = creating ? Boolean(name || draft) : draft !== undefined && draft !== (definition ? definition.query : '')

  useEffect(() => {
    if (creating || !available || !engine || readKey === loadedKey.current) return
    const controller = new AbortController()
    void getDDL(connectionId, database, table, controller.signal).then(
      ({ ddl }) => {
        if (controller.signal.aborted) return
        loadedKey.current = readKey
        setLoaded({ key: readKey, ddl })
      },
      (cause: unknown) => {
        if (!controller.signal.aborted) setLoaded({ key: readKey, error: cause instanceof Error ? cause.message : t('视图定义加载失败') })
      }
    )
    return () => controller.abort()
  }, [available, connectionId, creating, database, engine, readKey, table, t])

  useEffect(() => () => writing.current?.abort(), [])
  useEffect(() => onDirtyChange(id, dirty), [dirty, id, onDirtyChange])

  function invalidatePreview() {
    setPreviewSQL('')
    setError(undefined)
  }

  function prepare() {
    const editor = adapter.viewEditor
    const viewName = name.trim()
    if (!editor || (!creating && !definition)) throw new Error(t('当前视图定义仅支持查看'))
    const nameCharacters = Array.from(viewName)
    if (creating && (!nameCharacters.length || nameCharacters.length > 64 || nameCharacters.some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127))) {
      throw new Error(t('请输入有效的视图名称'))
    }
    const statements = adapter.splitStatements(query)
    const first = statements[0]?.replace(/^(?:\s|--[^\n]*(?:\n|$)|#[^\n]*(?:\n|$)|\/\*(?![!+]|M!)[\s\S]*?\*\/|\()*/i, '')
    if (statements.length !== 1 || !/^(SELECT|WITH|VALUES)\b/i.test(first ?? '')) throw new Error(t('视图定义需要一条查询语句'))
    const identity = creating ? editor.identity(database, schema, viewName) : undefined
    const header = identity?.header ?? (definition ? definition.header : '')
    const suffix = definition ? definition.suffix : undefined
    return {
      sql: [header, statements[0], ...(suffix ? [suffix] : [])].join('\n') + '\n;',
      table: identity?.table ?? table,
      name: creating ? viewName : adapter.tableLabel(table)
    }
  }

  function preview() {
    invalidatePreview()
    try {
      setPreviewSQL(prepare().sql)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('视图定义无效'))
    }
  }

  async function submit(sql: string, target: string, viewName: string) {
    if (writing.current) return false
    const controller = new AbortController()
    writing.current = controller
    setSaving(true)
    onBusyChange(id, true)
    setError(undefined)
    try {
      if (!creating) {
        const current = await getDDL(connectionId, database, table, controller.signal)
        if (current.ddl !== baseline?.ddl) throw new Error(t('视图定义已变化，请重新加载后再保存'))
      }
      await executeQuery(connectionId, { database, ...(schema ? { schema } : {}), sql, allowWrite: true }, controller.signal)
      setDraft(undefined)
      setPreviewSQL('')
      if (creating) onCommitted(id, target, viewName)
      setRevision((value) => value + 1)
      try {
        await onChanged(connectionId, database)
      } catch {
        setError(t('视图已保存，列表刷新失败'))
      }
      return true
    } catch (cause) {
      if (!controller.signal.aborted) {
        const text = cause instanceof Error ? cause.message : t('保存视图失败')
        setError(text)
        void message.error(t(text))
      }
      return false
    } finally {
      writing.current = null
      onBusyChange(id, false)
      if (!controller.signal.aborted) setSaving(false)
    }
  }

  const canSave = available && !blocked && !saving && (creating || Boolean(definition)) && dirty
  function save() {
    if (!canSave) return
    try {
      const { sql, table: target, name: viewName } = prepare()
      setPreviewSQL(sql)
      return { sql, submit: () => submit(sql, target, viewName) }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('视图定义无效'))
    }
  }

  function reload() {
    const reset = () => {
      setDraft(undefined)
      invalidatePreview()
      setRevision((value) => value + 1)
    }
    if (dirty) modal.confirm({ title: t('放弃未保存的视图定义并重新加载？'), okText: t('重新加载'), cancelText: t('继续编辑'), onOk: reset })
    else reset()
  }

  return {
    creating,
    name,
    query,
    dirty,
    saving,
    canSave,
    previewSQL,
    preview,
    save,
    reload,
    updateName: (value: string) => {
      setName(value)
      invalidatePreview()
    },
    updateQuery: (value: string) => {
      setDraft(value)
      invalidatePreview()
    },
    readOnly: blocked || saving || !available || (!creating && !definition),
    unsupportedDDL: !creating && baseline?.ddl && !definition ? baseline.ddl : undefined,
    loading: !creating && available && !baseline,
    error: error ?? baseline?.error
  }
}
