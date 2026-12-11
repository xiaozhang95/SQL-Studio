import { App, Form } from 'antd'
import { useEffect, useEffectEvent, useRef, useState } from 'react'

import { getDatabaseAdapter } from '@/databases'
import { joinedField, splitFieldType } from '@/databases/tableDefinition'
import { ObjectAction } from '@/databases/typings/objectManagement'
import type { CollationOption, DatabaseDefinition, FieldDefinition, ObjectChange, ObjectFormValues, ObjectTarget } from '@/databases/typings/objectManagement'
import { useTranslation } from '@/hooks/useTranslation'
import { executeObjectSQL, executeQuery, getColumns, getDDL, getSchemas } from '@/services/database'
import { executeQueryBatch } from '@/services/queryBatch'
import type { Connection } from '@/typings/database'

type InitialOperation = { action: ObjectAction; target: ObjectTarget }
type Options = {
  connections: Connection[]
  blocked: boolean
  onBusyChange: (busy: boolean) => void
  onChanged: (change: ObjectChange) => Promise<void>
  beforeDrop?: (action: ObjectAction, target: ObjectTarget, signal: AbortSignal) => Promise<boolean>
  initial?: InitialOperation
  keepOpen?: boolean
  onDirtyChange?: (dirty: boolean) => void
}
type Dialog = { action: ObjectAction; target: ObjectTarget; connection: Connection }
const titles: Record<ObjectAction, string> = {
  createDatabase: '新建数据库',
  editDatabase: '编辑数据库',
  dropDatabase: '删除数据库',
  createSchema: '新建 Schema',
  renameSchema: '重命名 Schema',
  dropSchema: '删除 Schema',
  createTable: '新建表',
  editTable: '设计表',
  dropTable: '删除表',
  truncateTable: '清空表',
  renameTable: '重命名表'
}
/** 元数据、表单和写入均绑定打开菜单时的显式连接与对象；普通编辑器不获得写入权限。 */
export function useObjectManagement({ connections, blocked, onBusyChange, onChanged, beforeDrop, initial, keepOpen = false, onDirtyChange }: Options) {
  const { t } = useTranslation()
  const { message } = App.useApp()
  const [form] = Form.useForm<ObjectFormValues>()
  const [dialog, setDialog] = useState<Dialog>()
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [refreshError, setRefreshError] = useState('')
  const [collations, setCollations] = useState<CollationOption[]>([])
  const [original, setOriginal] = useState<FieldDefinition[]>([])
  const [schemas, setSchemas] = useState<string[]>([])
  const [sqlMode, setSQLMode] = useState('')
  const [previewSQL, setPreviewSQL] = useState('')
  const [dirty, setDirty] = useState(false)
  const [originalDDL, setOriginalDDL] = useState('')
  const [databaseDefinition, setDatabaseDefinition] = useState<DatabaseDefinition>()
  const request = useRef<AbortController | null>(null)
  const currentDialog = useRef<Dialog | undefined>(undefined)
  const busyChange = useRef(onBusyChange)
  useEffect(() => {
    busyChange.current = onBusyChange
  }, [onBusyChange])
  useEffect(
    () => () => {
      const controller = request.current
      request.current = null
      currentDialog.current = undefined
      controller?.abort()
      busyChange.current(false)
    },
    []
  )
  const release = (controller: AbortController) => {
    if (request.current === controller) {
      request.current = null
      setLoading(false)
      setSaving(false)
      onBusyChange(false)
    }
  }
  const close = () => {
    if (saving) return
    request.current?.abort()
    request.current = null
    currentDialog.current = undefined
    setDialog(undefined)
    setLoading(false)
    onBusyChange(false)
  }
  async function open(action: ObjectAction, target: ObjectTarget) {
    if (blocked || request.current) return
    const connection = connections.find((value) => value.id === target.connectionId)
    if (!connection) return
    const engine = getDatabaseAdapter(connection.type, connection.greptimeProtocol)
    const adapter = engine.objects
    const simple = engine.simpleObjects
    const designer = engine.tableDesign
    const tableAction = action === ObjectAction.CreateTable || action === ObjectAction.EditTable
    const simpleAction = simple?.actions.includes(action) && simple.canApply?.(action, target) !== false
    if (!adapter && !(tableAction && designer && designer.canApply?.(action, target) !== false) && !(action === ObjectAction.EditDatabase && engine.databaseEditor) && !simpleAction) {
      message.info('该引擎暂不支持可视化结构管理')
      return
    }
    const controller = new AbortController()
    request.current = controller
    onBusyChange(true)
    const next = { action, target: { ...target }, connection: { ...connection } }
    currentDialog.current = next
    setDialog(next)
    setLoading(true)
    setReady(false)
    setError('')
    setRefreshError('')
    setPreviewSQL('')
    setDirty(false)
    onDirtyChange?.(false)
    setCollations([])
    setOriginal([])
    setSchemas([])
    setDatabaseDefinition(undefined)
    setSQLMode('')
    const values: ObjectFormValues = {
      name: tableAction
        ? action === ObjectAction.CreateTable
          ? ''
          : (engine.explorer?.tableIdentity(target.table).name ?? target.table)
        : simple
          ? simple.initialName(action, target)
          : action === ObjectAction.CreateDatabase
            ? ''
            : target.table || target.database,
      charset: '',
      collation: '',
      fields: [],
      confirmation: ''
    }
    let loadedCollations: CollationOption[] = []
    let loadedOriginal: FieldDefinition[] = []
    let loadedMode = ''
    let loadedDDL = ''
    form.resetFields()
    form.setFieldsValue(values)
    try {
      if (action === ObjectAction.EditDatabase && engine.databaseEditor) {
        const result = await executeQuery(connection.id, { database: '', sql: engine.databaseEditor.metadataSQL(target.database) }, controller.signal)
        const definition = engine.databaseEditor.definition(result)
        if (controller.signal.aborted || request.current !== controller) return
        values.name = definition.name
        values.owner = definition.owner
        values.connectionLimit = definition.connectionLimit
        values.comment = definition.comment
        setDatabaseDefinition(definition)
      }
      if (adapter && (action === ObjectAction.CreateDatabase || action === ObjectAction.EditDatabase)) {
        const result = await executeQuery(connection.id, { database: '', sql: adapter.collationsSQL, limit: 5000 }, controller.signal)
        if (result.truncated) throw new Error('排序规则列表不完整，无法安全加载表单')
        const options = adapter.collations(result)
        loadedCollations = options
        if (action === ObjectAction.EditDatabase) {
          const metadata = await executeQuery(connection.id, { database: '', sql: adapter.databaseInfoSQL(target.database) }, controller.signal)
          const definition = adapter.databaseDefinition(metadata)
          values.charset = definition.charset
          values.collation = definition.collation
        } else {
          const initial = adapter.defaultCollation(options)
          if (!initial) throw new Error('没有可用的字符集或排序规则')
          values.charset = initial.charset
          values.collation = initial.name
        }
      }
      if (adapter && (action === ObjectAction.CreateTable || action === ObjectAction.EditTable)) {
        const result = await executeQuery(connection.id, { database: target.database, sql: adapter.sqlModeSQL }, controller.signal)
        const mode = result.rows[0]?.[0]
        if (typeof mode !== 'string') throw new Error('无法读取 SQL 模式')
        loadedMode = mode
        if (action === ObjectAction.EditTable) {
          const [columns, definition] = await Promise.all([
            getColumns(connection.id, target.database, target.table, controller.signal),
            getDDL(connection.id, target.database, target.table, controller.signal)
          ])
          loadedDDL = definition.ddl
          const fields = adapter.fields(columns, definition.ddl)
          loadedOriginal = fields
          values.fields = fields.map((value) => ({ ...value }))
        } else values.fields = adapter.initialFields()
      }
      if (designer && tableAction) {
        if (action === ObjectAction.EditTable) {
          const [columns, definition] = await Promise.all([
            getColumns(connection.id, target.database, target.table, controller.signal),
            getDDL(connection.id, target.database, target.table, controller.signal)
          ])
          loadedDDL = definition.ddl
          loadedOriginal = designer.fields(columns, definition.ddl)
          values.fields = loadedOriginal.map((field) => ({ ...field }))
        } else values.fields = designer.initialFields()
      }
      if (designer && action === ObjectAction.CreateTable && engine.explorer && !target.schema) {
        const available = await getSchemas(connection.id, target.database, controller.signal)
        if (controller.signal.aborted || request.current !== controller) return
        if (!available.length) throw new Error('当前数据库没有可用的 Schema')
        setSchemas(available)
        if (available.length === 1) values.schema = available[0]
      }
      if (controller.signal.aborted || request.current !== controller) return
      setCollations(loadedCollations)
      setOriginal(loadedOriginal)
      setSQLMode(loadedMode)
      setOriginalDDL(loadedDDL)
      form.setFieldsValue({ ...values, fields: values.fields.map((field) => ({ ...field, ...splitFieldType(field.type) })) })
      setReady(true)
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : '对象信息加载失败')
    } finally {
      release(controller)
    }
  }
  async function build() {
    if (!dialog || !ready) throw new Error('请先完成对象信息加载')
    await form.validateFields()
    const draft: ObjectFormValues = form.getFieldsValue(true)
    const byOriginal = new Map(original.map((field) => [field.originalName, field]))
    const values = { ...draft, fields: draft.fields.map((field) => joinedField(field, byOriginal.get(field.originalName))) }
    const { action, connection } = dialog
    const target = action === ObjectAction.CreateTable && !dialog.target.schema && values.schema ? { ...dialog.target, schema: values.schema } : dialog.target
    if (schemas.length && !schemas.includes(target.schema ?? '')) throw new Error('请选择可用的 Schema')
    if (
      [ObjectAction.DropDatabase, ObjectAction.DropSchema, ObjectAction.DropTable, ObjectAction.TruncateTable].some((value) => value === action) &&
      values.confirmation !== (action === ObjectAction.DropSchema ? target.schema : target.table || target.database)
    )
      throw new Error('请输入完整对象名称确认操作')
    const engine = getDatabaseAdapter(connection.type, connection.greptimeProtocol)
    if (engine.objects && (action === ObjectAction.CreateDatabase || action === ObjectAction.EditDatabase)) {
      if (!collations.some((value) => value.charset === values.charset && value.name === values.collation)) throw new Error('排序规则与字符集不匹配')
    }
    const adapter = engine.objects
    const designer = engine.tableDesign
    const tableAction = action === ObjectAction.CreateTable || action === ObjectAction.EditTable
    const databaseEdit = action === ObjectAction.EditDatabase && engine.databaseEditor
    if (!adapter && !(designer && tableAction) && !databaseEdit && !engine.simpleObjects?.actions.includes(action)) throw new Error('该引擎暂不支持此操作')
    if (databaseEdit && !databaseDefinition) throw new Error('请重新加载数据库属性')
    const sql =
      databaseEdit && databaseDefinition
        ? databaseEdit.sql(target.database, values, databaseDefinition)
        : adapter
          ? adapter.sql(action, target, values, original, sqlMode)
          : designer && tableAction
            ? designer.sql(action, target, values, original)
            : engine.simpleObjects!.sql(action, target, values.name)
    if (!sql.trim()) throw new Error('表结构没有变化')
    const identity = action === ObjectAction.CreateTable ? (designer?.identity(target, values.name) ?? values.name) : target.table
    return { sql, values, dialog, target, identity }
  }
  async function preview() {
    try {
      const value = await build()
      if (currentDialog.current !== value.dialog) return
      setPreviewSQL(value.sql)
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '请检查表单内容')
    }
  }
  async function save() {
    if (blocked || request.current || !dialog) return
    let built: Awaited<ReturnType<typeof build>>
    try {
      built = await build()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '请检查表单内容')
      return
    }
    if (request.current || currentDialog.current !== built.dialog) return
    const controller = new AbortController()
    request.current = controller
    setSaving(true)
    onBusyChange(true)
    setError('')
    setRefreshError('')
    let reopen: ObjectTarget | undefined
    let refreshFailure = ''
    let submitted = false
    try {
      const { action, connection } = built.dialog
      const { target, identity } = built
      const engine = getDatabaseAdapter(connection.type, connection.greptimeProtocol)
      if ((action === ObjectAction.DropDatabase || action === ObjectAction.DropTable) && beforeDrop && !(await beforeDrop(action, target, controller.signal))) return
      if (keepOpen && action === ObjectAction.EditTable) {
        const [latest, columns] = await Promise.all([
          getDDL(connection.id, target.database, target.table, controller.signal),
          engine.tableDesign ? getColumns(connection.id, target.database, target.table, controller.signal) : Promise.resolve(undefined)
        ])
        if (!(engine.objects ?? engine.tableDesign)?.sameDefinition(latest.ddl, originalDDL)) throw new Error('表结构已被其他操作修改，请重新加载后再编辑')
        if (columns && JSON.stringify(engine.tableDesign?.fields(columns, latest.ddl)) !== JSON.stringify(original)) throw new Error('字段或注释已被其他操作修改，请重新加载后再编辑')
      }
      if (controller.signal.aborted || currentDialog.current !== built.dialog) return
      submitted = true
      const database = [ObjectAction.CreateDatabase, ObjectAction.EditDatabase, ObjectAction.DropDatabase].some((kind) => kind === action) ? '' : target.database
      const statements = engine.objectSQLBatch ? engine.splitStatements(built.sql) : [built.sql]
      if (statements.length > 1) {
        await executeQueryBatch(connection.id, database, statements, controller.signal, (step) => {
          if (step.error) throw new Error(step.error)
        })
      } else {
        await executeObjectSQL(connection.id, database, built.sql, controller.signal)
      }
      if (controller.signal.aborted) return
      if (!keepOpen) {
        currentDialog.current = undefined
        setDialog(undefined)
      }
      setDirty(false)
      onDirtyChange?.(false)
      message.success(t('操作成功：{action}', { action: t(titles[action]) }))
      try {
        const name = action === ObjectAction.CreateTable || action === ObjectAction.EditTable ? identity : (engine.simpleObjects?.resultName(action, target, built.values.name) ?? built.values.name)
        await onChanged({ action, target, name })
      } catch (reason) {
        refreshFailure = [t('操作已生效，但对象刷新失败，请手动刷新。'), reason instanceof Error ? t(reason.message) : ''].filter(Boolean).join('\n')
      }
      if (keepOpen) reopen = { ...target, table: identity }
    } catch (reason) {
      if (!controller.signal.aborted) {
        const error = reason instanceof Error ? reason.message : '操作失败'
        setError(submitted ? [t(error), t('如连接在提交时断开，请刷新核对实际状态后再决定是否重试。')].join('\n') : error)
      }
    } finally {
      release(controller)
    }
    if (reopen && !controller.signal.aborted) await open(ObjectAction.EditTable, reopen)
    if (refreshFailure && !controller.signal.aborted) setRefreshError(refreshFailure)
  }
  const initialize = useEffectEvent(() => {
    if (initial && !blocked && !request.current && !currentDialog.current) void open(initial.action, initial.target)
  })
  useEffect(() => {
    initialize()
  }, [initial, blocked, connections])
  const reload = () => (dialog ? open(dialog.action, dialog.target) : initial ? open(initial.action, initial.target) : Promise.resolve())
  const engine = getDatabaseAdapter(dialog?.connection.type, dialog?.connection.greptimeProtocol)
  const adapter = engine.objects ?? engine.tableDesign
  return {
    form,
    dialog,
    title: dialog ? titles[dialog.action] : '',
    loading,
    saving,
    ready,
    error,
    refreshError,
    clearRefreshError: () => setRefreshError(''),
    collations,
    original,
    schemas,
    databaseDefinition,
    previewSQL,
    dirty,
    reload,
    fieldTypes: adapter?.fieldTypes.map(splitFieldType) ?? [],
    defaultField: () => {
      if (!adapter) throw new Error('该引擎暂不支持可视化结构管理')
      const field = adapter.defaultField()
      return { ...field, ...splitFieldType(field.type) }
    },
    open,
    close,
    save,
    preview,
    invalidatePreview: () => {
      setPreviewSQL('')
      setDirty(true)
      onDirtyChange?.(true)
    }
  }
}
