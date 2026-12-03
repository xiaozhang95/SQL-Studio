import type { MessageInstance } from 'antd/es/message/interface'
import { useLayoutEffect, useRef } from 'react'
import type { Dispatch, SetStateAction } from 'react'

import { getDatabaseAdapter } from '@/databases'
import { splitRedisLines } from '@/databases/redis/editor'
import { DatabaseEngine } from '@/databases/typings'
import { executeQuery } from '@/services/database'
import { executeQueryBatch } from '@/services/queryBatch'
import { runCommand } from '@/services/redis'
import type { Connection } from '@/typings/database'
import type { HistoryItem, QueryScope, ResultView, RunState, StatementRun, WorkspacePageKind, WorkspaceTab } from '@/typings/workspace'
import { RequestError } from '@/utils/request'

import type { useDatabaseObjects } from '../useDatabaseObjects'

type Options = {
  connections: Connection[]
  objects: Pick<ReturnType<typeof useDatabaseObjects>, 'snapshots' | 'verifyConnection'>
  running: boolean
  request: { current: AbortController | null }
  message: Pick<MessageInstance, 'info'> & { error: (reason: string, tabId?: string) => unknown }
  startRun: (id: string, run: RunState, preserveSearch: boolean) => AbortController
  finishRun: (controller: AbortController) => void
  publishResult: (id: string, run: RunState) => void
  setTabs: Dispatch<SetStateAction<WorkspaceTab[]>>
  setResultViews: Dispatch<SetStateAction<Record<string, ResultView>>>
  appendHistory: (item: HistoryItem) => void
}

type ExecutionOptions = { singleStatement?: boolean; preserveSearch?: boolean }

export function createQueryExecutor({ connections, objects, running, request, message, startRun, finishRun, publishResult, setTabs, setResultViews, appendHistory }: Options) {
  async function executeSQL(statement: string, scope: QueryScope, tabId: string, kind: WorkspacePageKind = 'query', { singleStatement = false, preserveSearch = false }: ExecutionOptions = {}) {
    const target = connections.find((item) => item.id === scope.connectionId)
    if (!target || objects.snapshots[target.id]?.status !== 'connected' || running || request.current) return
    const redis = target.type === DatabaseEngine.Redis
    const mysqlCompatible = target.type === DatabaseEngine.MySQL || target.type === DatabaseEngine.MariaDB
    if (redis && kind !== 'query') return
    const adapter = redis ? undefined : getDatabaseAdapter(target.type)
    let statements: string[]
    try {
      statements = adapter ? (mysqlCompatible && singleStatement && statement.trim() ? [statement.trim()] : adapter.splitStatements(statement)) : splitRedisLines(statement)
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'SQL 解析失败', tabId)
      return
    }
    if (!statements.length) {
      message.info(redis ? '请输入一条有效的 Redis 命令' : statement.trim() ? '内容仅包含注释或空白，无需执行' : '请先输入 SQL 语句')
      return
    }
    const source = `${target.name} / ${scope.database || '未选择数据库'}${scope.schema ? ' / ' + scope.schema : ''}`
    const title = kind === 'data' ? `${adapter?.tableLabel(scope.table)} · 数据` : redis ? 'Redis 执行结果' : 'SQL 结果'
    const startedAt = new Date().toISOString()
    const batchStart = performance.now()
    const controller = startRun(tabId, { scope: { ...scope }, source, kind, title, statementCount: statements.length, startedAt, durationMs: 0 }, preserveSearch)
    const completed: StatementRun[] = []
    let executionDatabase = scope.database
    let executionSchema = scope.schema
    const selectOutput = (resultIndex: number) => {
      setResultViews((previous) => ({ ...previous, [tabId]: { search: preserveSearch ? (previous[tabId]?.search ?? '') : '', resultIndex } }))
    }
    const record = (index: number, outcome: Pick<StatementRun, 'result' | 'error' | 'statementError' | 'cancelled' | 'durationMs'>, selectedDatabase?: string) => {
      const sql = statements[index]
      const entry: StatementRun = { ...outcome, sql, database: executionDatabase, schema: executionSchema, ...(mysqlCompatible ? { singleStatement: true } : {}) }
      if (selectedDatabase !== undefined) {
        executionDatabase = selectedDatabase
        executionSchema = ''
        setTabs((previous) =>
          previous.map((page) => (page.id === tabId && page.kind === 'query' && page.connectionId === target.id ? { ...page, database: selectedDatabase, schema: '', table: '' } : page))
        )
      }
      if (kind === 'query') {
        const item: HistoryItem = {
          id: crypto.randomUUID(),
          sql,
          database: entry.database ?? '',
          connectionId: target.id,
          connectionName: target.name,
          databaseType: target.type,
          schema: entry.schema,
          time: new Date().toISOString(),
          durationMs: entry.durationMs ?? 0,
          ok: !entry.error && !entry.cancelled,
          error: entry.error,
          cancelled: entry.cancelled
        }
        appendHistory(item)
      }
      if (entry.error) {
        const remaining = statements.length - index - 1
        if (remaining) entry.error += `\n后续 ${remaining} 条语句未执行。`
      }
      completed.push(entry)
      publishResult(tabId, {
        scope: { ...scope },
        kind,
        result: entry.result,
        error: entry.error,
        cancelled: entry.cancelled,
        source,
        title,
        statements: [...completed],
        statementCount: statements.length,
        startedAt,
        endedAt: entry.error || entry.cancelled || index === statements.length - 1 ? new Date().toISOString() : undefined,
        durationMs: Math.round(performance.now() - batchStart)
      })
      selectOutput(index)
    }
    let statementStart = batchStart
    try {
      if (adapter?.sessionBatch && kind === 'query' && statements.length > 1) {
        await executeQueryBatch(
          target.id,
          executionDatabase,
          statements,
          controller.signal,
          (step) => {
            const now = performance.now()
            if (step.error && !step.statementError && !controller.signal.aborted) objects.verifyConnection(target.id)
            record(
              step.index,
              {
                result: step.result,
                error: step.error,
                ...(step.error ? { statementError: step.statementError === true } : {}),
                durationMs: step.result?.durationMs ?? Math.round(now - statementStart)
              },
              step.database
            )
            statementStart = now
          },
          scope.schema || undefined
        )
      } else {
        for (const [index, sql] of statements.entries()) {
          statementStart = performance.now()
          try {
            controller.signal.throwIfAborted()
            if (redis) {
              const reply = await runCommand(target.id, Number(executionDatabase), sql, controller.signal)
              controller.signal.throwIfAborted()
              const durationMs = reply.result?.durationMs ?? Math.round(performance.now() - statementStart)
              const result = reply.result ?? {
                columns: [{ name: 'value', type: '' }],
                rows: [[reply.output]],
                rowCount: 1,
                affectedRows: 0,
                lastInsertId: '',
                durationMs,
                truncated: reply.truncated,
                isQuery: true
              }
              record(index, { result, durationMs }, String(reply.database) !== executionDatabase ? String(reply.database) : undefined)
              continue
            }
            const result = await executeQuery(
              target.id,
              { database: executionDatabase, ...(executionSchema ? { schema: executionSchema } : {}), sql, ...(kind === 'query' ? { allowWrite: true, unlimitedRows: true } : {}) },
              controller.signal
            )
            controller.signal.throwIfAborted()
            record(index, { result, durationMs: result.durationMs }, adapter?.useDatabase(sql))
          } catch (error) {
            controller.signal.throwIfAborted()
            const reason = error instanceof Error ? error.message : '查询失败'
            const statementError = error instanceof RequestError && error.statementError
            if (!statementError && !(error instanceof RequestError && error.status === 413)) objects.verifyConnection(target.id)
            record(index, { error: reason, statementError: kind === 'query' && statementError, durationMs: Math.round(performance.now() - statementStart) })
            break
          }
        }
      }
    } catch (error) {
      const cancelled = controller.signal.aborted
      if (!cancelled && !completed.at(-1)?.error && !(error instanceof RequestError && (error.statementError || error.status === 413))) objects.verifyConnection(target.id)
      if (cancelled && completed.length < statements.length && !completed.at(-1)?.error) {
        record(completed.length, { cancelled: true, durationMs: Math.round(performance.now() - statementStart) })
        return
      }
      const reason = error instanceof Error ? error.message : '查询失败'
      if (!completed.at(-1)?.error) {
        const durationMs = Math.round(performance.now() - batchStart)
        // A dropped stream cannot confirm whether its last in-flight write finished.
        publishResult(tabId, {
          scope: { ...scope },
          kind,
          source,
          title,
          statements: [...completed],
          statementCount: statements.length,
          result: completed.at(-1)?.result,
          error: cancelled ? undefined : reason,
          cancelled: cancelled || undefined,
          startedAt,
          endedAt: new Date().toISOString(),
          durationMs
        })
        selectOutput(completed.length)
      } else if (!cancelled) {
        message.error(reason)
      }
    } finally {
      finishRun(controller)
    }
  }
  return executeSQL
}

/** Capture the initiating page and engine once per batch, using current options. */
export function useQueryExecution(options: Options) {
  const latest = useRef(options)
  useLayoutEffect(() => {
    latest.current = options
  })
  return (...args: Parameters<ReturnType<typeof createQueryExecutor>>) => createQueryExecutor(latest.current)(...args)
}
