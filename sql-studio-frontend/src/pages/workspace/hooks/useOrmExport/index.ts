import { useEffect, useRef, useState } from 'react'

import { getDatabaseAdapter } from '@/databases'
import { DatabaseEngine } from '@/databases/typings'
import { useTranslation } from '@/hooks/useTranslation'
import { getColumns, getIndexes, getTables } from '@/services/database'
import type { Connection } from '@/typings/database'
import { createExportWriter } from '@/utils/exportWriter'

import { generateOrmFiles, ormFormats, validOrmName } from '../../utils/ormExport'
import type { OrmOptions, OrmTable } from '../../utils/ormExport'

type Target = { connection: Connection; database: string; schema?: string; table?: string }
type ExportResult = ReturnType<typeof generateOrmFiles>
const archiveLimit = 64 * 1024 * 1024

export function useOrmExport(canExport: (connectionId: string, database: string) => boolean) {
  const { t, language } = useTranslation()
  const [target, setTarget] = useState<Target>()
  const [progress, setProgress] = useState<number>()
  const [error, setError] = useState('')
  const [skipped, setSkipped] = useState<ExportResult['skipped']>([])
  const [completed, setCompleted] = useState<{ count: number; message: string }>()
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])

  function open(scope: Target) {
    if (request.current || scope.connection.type === DatabaseEngine.Redis || !canExport(scope.connection.id, scope.database)) return
    setError('')
    setSkipped([])
    setCompleted(undefined)
    setTarget(scope)
  }

  function cancel(connectionId?: string, database?: string) {
    if (connectionId && (target?.connection.id !== connectionId || (database !== undefined && target.database !== database))) return
    if (request.current) request.current.abort()
    else setTarget(undefined)
  }

  async function start(options: OrmOptions) {
    if (!target || request.current || !validOrmName(options)) return
    const { connection, database, schema, table } = target
    if (!canExport(connection.id, database)) {
      setError(t('请先打开目标数据库'))
      return
    }
    const adapter = getDatabaseAdapter(connection.type, connection.greptimeProtocol)
    const engine = adapter.profile.value
    if (engine === DatabaseEngine.Redis) return
    const identity = (name: string) => adapter.explorer?.tableIdentity(name) ?? { schema: '', name }
    const scopeName = table ? identity(table).name : schema || database
    const controller = new AbortController()
    const { signal } = controller
    request.current = controller
    setError('')
    setSkipped([])
    setCompleted(undefined)
    setProgress(0)
    let output: Awaited<ReturnType<typeof createExportWriter>> | undefined
    try {
      output = await createExportWriter(`orm-${options.format}-${scopeName}`, language, signal, 'zip')
      signal.throwIfAborted()
      const all = await getTables(connection.id, database, signal)
      const included = all.filter(
        (item) =>
          /^(BASE TABLE|TABLE|SYSTEM VERSIONED)$/i.test(item.type) && (!table || item.name === table) && (!schema || identity(item.name).schema === schema) && (Boolean(table) || !item.extension)
      )
      if (!included.length) throw new Error(t('目标范围内没有可导出的表'))
      const tables: OrmTable[] = []
      for (const [index, item] of included.entries()) {
        signal.throwIfAborted()
        const columns = await getColumns(connection.id, database, item.name, signal)
        let primary = columns.filter((column) => column.key === 'PRI').map((column) => column.name)
        const sqliteIntegerKey = engine === DatabaseEngine.SQLite && primary.length === 1 && columns.some((column) => column.name === primary[0] && /^integer$/i.test(column.type))
        const indexes = primary.length > 1 || sqliteIntegerKey ? await getIndexes(connection.id, database, item.name, signal) : []
        const primaryIndex = indexes.find((index) => index.primary || ((engine === DatabaseEngine.MySQL || engine === DatabaseEngine.MariaDB) && index.name === 'PRIMARY'))
        if (primaryIndex?.columns.length === primary.length) {
          const indexed = [...primaryIndex.columns].sort((left, right) => left.position - right.position).map((column) => column.name)
          if (indexed.every((name) => primary.includes(name))) primary = indexed
        }
        tables.push({ ...identity(item.name), columns, primary, sqliteRowId: sqliteIntegerKey && !primaryIndex })
        setProgress(Math.round(((index + 1) / included.length) * 80))
      }
      const result = generateOrmFiles(tables, engine, options)
      setSkipped(result.skipped)
      if (!result.count) throw new Error(t('没有能生成 ORM 文件的表，请查看跳过原因'))
      const { default: JSZip } = await import('jszip')
      const archive = new JSZip()
      const encoder = new TextEncoder()
      let size = 0
      for (const file of result.files) {
        signal.throwIfAborted()
        const bytes = encoder.encode(file.text)
        size += bytes.length
        if (size > archiveLimit) throw new Error(t('ORM 源码超过 64 MiB，请按 Schema 分批导出'))
        archive.file(file.path, bytes)
      }
      const data = await archive.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' }, ({ percent }) => {
        if (!signal.aborted) setProgress(Math.round(80 + percent * 0.19))
      })
      signal.throwIfAborted()
      await output.write(data)
      await output.close()
      setCompleted({ count: result.count, message: output.completion })
    } catch (reason) {
      await output?.abort()
      if (signal.aborted) setTarget(undefined)
      else if (!(reason instanceof DOMException && reason.name === 'AbortError')) setError(reason instanceof Error ? t(reason.message) : t('导出失败'))
    } finally {
      request.current = null
      setProgress(undefined)
    }
  }

  const tableTitle = target?.table && getDatabaseAdapter(target.connection.type, target.connection.greptimeProtocol).tableLabel(target.table)
  const scope = target ? [target.connection.name, target.database, target.schema, tableTitle].filter(Boolean).join(' / ') : ''
  return { scope, open, cancel, start, active: Boolean(target), progress, error, completed, skipped, formats: ormFormats }
}
