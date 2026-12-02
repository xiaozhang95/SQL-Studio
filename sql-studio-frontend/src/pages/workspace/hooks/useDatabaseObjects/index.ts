import { useCallback, useEffect, useRef, useState } from 'react'

import { getColumns, getDatabases, getDDL, getForeignKeys, getFunction, getFunctions, getIndexes, getProcedure, getProcedures, getSchemas, getTables, setConnectionSession } from '@/services/database'
import type { Column, DBFunction, DBProcedure, DBTable, TableDetails } from '@/typings/database'

import { DatabaseLifecycle } from '../../utils/databaseLifecycle'

type TableStructure = { columns: Column[]; ddl: string }
type ProcedureList = { items: DBProcedure[]; loading: boolean; error?: string }
type FunctionList = { items: DBFunction[]; loading: boolean; error?: string }

type Snapshot = {
  schemas?: Record<string, string[]>
  status: 'loading' | 'connected' | 'error'
  databases: string[]
  tables: Record<string, DBTable[]>
  loadingTables: string[]
  error: string
  tableErrors: Record<string, string>
  structures: Record<string, TableStructure>
  details: Record<string, TableDetails>
  procedures?: Record<string, ProcedureList>
  functions?: Record<string, Record<string, FunctionList>>
  detailErrors: Record<string, string>
}
const emptySnapshot = {
  databases: [],
  tables: {},
  loadingTables: [],
  error: '',
  tableErrors: {},
  structures: {},
  details: {},
  detailErrors: {}
} satisfies Omit<Snapshot, 'status'>

type Session = {
  controller: AbortController
  lifecycle: DatabaseLifecycle
  databases?: string[]
  opening?: Promise<string[]>
  refreshing?: Promise<string[]>
  checking?: boolean
  tables: Record<string, DBTable[]>
  schemas: Record<string, string[]>
  pending: Map<string, Promise<DBTable[]>>
  structures: Record<string, TableStructure>
  pendingStructures: Map<string, Promise<TableStructure>>
  details: Record<string, TableDetails>
  pendingDetails: Map<string, Promise<TableDetails>>
  pendingProcedures: Map<string, Promise<void>>
  pendingFunctions: Map<string, Promise<void>>
}

/** 各连接分别维护结构缓存；关闭或刷新时取消旧代请求，避免迟到响应重新点亮节点。 */
export function useDatabaseObjects(
  connectionId: string,
  database: string,
  onDatabasesLoaded: (id: string, databases: string[]) => void,
  onConnectionReset: (id: string) => void,
  schemaConnections: readonly string[],
  foreignKeyConnections: readonly string[]
) {
  const [snapshots, setSnapshots] = useState<Record<string, Snapshot>>({})
  const sessions = useRef(new Map<string, Session>())
  const closing = useRef(new Map<string, Promise<void>>())
  const pendingCleanup = useRef(new Set<string>())
  const current = snapshots[connectionId]
  const [closedDatabases, setClosedDatabases] = useState<Record<string, string[]>>({})

  useEffect(() => {
    const active = sessions.current
    return () => {
      active.forEach((session) => session.controller.abort())
      active.clear()
    }
  }, [])

  const retainConnections = useCallback((ids: ReadonlySet<string>) => {
    for (const [id, session] of sessions.current) {
      if (ids.has(id)) continue
      session.controller.abort()
      sessions.current.delete(id)
    }
    setSnapshots((previous) => Object.fromEntries(Object.entries(previous).filter(([id]) => ids.has(id))))
    setClosedDatabases({})
  }, [])

  const releaseConnection = useCallback((id: string) => {
    const existing = closing.current.get(id)
    if (existing) return existing
    pendingCleanup.current.add(id)
    const task = setConnectionSession(id, false)
      .then(() => {
        pendingCleanup.current.delete(id)
      })
      .finally(() => {
        closing.current.delete(id)
      })
    closing.current.set(id, task)
    return task
  }, [])

  const closeConnection = useCallback(
    async (id: string, failure = '') => {
      const session = sessions.current.get(id)
      session?.controller.abort()
      if (failure) onConnectionReset(id)
      setClosedDatabases((previous) => {
        if (!(id in previous)) return previous
        const next = { ...previous }
        delete next[id]
        return next
      })
      try {
        await releaseConnection(id)
      } catch (error) {
        failure ||= error instanceof Error ? error.message : '关闭连接失败'
        throw error
      } finally {
        if (sessions.current.get(id) === session) {
          sessions.current.delete(id)
          setSnapshots((previous) => {
            const next = { ...previous }
            if (failure) next[id] = { ...emptySnapshot, status: 'error', error: failure }
            else delete next[id]
            return next
          })
        }
      }
    },
    [onConnectionReset, releaseConnection]
  )

  const verifyConnection = useCallback(
    (id: string) => {
      const session = sessions.current.get(id)
      if (!session?.databases || session.controller.signal.aborted || session.checking) return
      // 复核连接本身，避免把 SQL、权限或单个对象的错误当成整条连接断开。
      session.checking = true
      void getDatabases(id, session.controller.signal)
        .catch(async (error: unknown) => {
          if (sessions.current.get(id) !== session || session.controller.signal.aborted) return
          const reason = error instanceof Error && error.message.trim() ? error.message : '连接失败'
          await closeConnection(id, reason).catch(() => {})
        })
        .finally(() => {
          session.checking = false
        })
    },
    [closeConnection]
  )

  const openConnection = useCallback(
    (id: string): Promise<string[]> => {
      if (closing.current.has(id)) return Promise.reject(new Error('连接仍在关闭，请稍后重试'))
      const existing = sessions.current.get(id)
      if (existing?.databases && !existing.controller.signal.aborted) return Promise.resolve(existing.databases)
      if (existing?.opening && !existing.controller.signal.aborted) return existing.opening
      existing?.controller.abort()
      const controller = new AbortController()
      const session: Session = {
        controller,
        lifecycle: new DatabaseLifecycle(controller.signal),
        tables: {},
        schemas: {},
        pending: new Map(),
        structures: {},
        pendingStructures: new Map(),
        details: {},
        pendingDetails: new Map(),
        pendingProcedures: new Map(),
        pendingFunctions: new Map()
      }
      sessions.current.set(id, session)
      const valid = () => sessions.current.get(id) === session && !session.controller.signal.aborted
      setSnapshots((previous) => ({
        ...previous,
        [id]: { ...emptySnapshot, status: 'loading' }
      }))
      const cleanup = pendingCleanup.current.has(id) ? releaseConnection(id) : Promise.resolve()
      const task = cleanup
        .then(() => setConnectionSession(id, true, undefined, session.controller.signal))
        .then(() => getDatabases(id, session.controller.signal))
        .then((databases) => {
          if (valid()) {
            session.databases = databases
            onDatabasesLoaded(id, databases)
            setSnapshots((previous) => ({ ...previous, [id]: { ...previous[id], status: 'connected', databases } }))
          }
          return databases
        })
        .catch(async (error) => {
          if (valid()) {
            const reason = error instanceof Error && error.message.trim() ? error.message : '连接失败'
            await closeConnection(id, reason).catch(() => {})
          }
          throw error
        })
        .finally(() => {
          session.opening = undefined
        })
      session.opening = task
      return task
    },
    [closeConnection, onDatabasesLoaded, releaseConnection]
  )

  const refreshConnection = useCallback(
    (id: string) => {
      return closeConnection(id).then(() => openConnection(id))
    },
    [closeConnection, openConnection]
  )

  const invalidateDatabase = useCallback((id: string, name: string, keepVisibleTables = false) => {
    const session = sessions.current.get(id)
    if (!session) return
    session.lifecycle.close(name)
    const without = <T>(values: Record<string, T>) => Object.fromEntries(Object.entries(values).filter(([key]) => JSON.parse(key)[0] !== name))
    delete session.tables[name]
    delete session.schemas[name]
    session.pending.delete(name)
    session.pendingProcedures.delete(name)
    session.structures = without(session.structures)
    session.details = without(session.details)
    for (const pending of [session.pendingStructures, session.pendingDetails, session.pendingFunctions]) for (const key of pending.keys()) if (JSON.parse(key)[0] === name) pending.delete(key)
    setSnapshots((previous) => {
      const state = previous[id]
      if (!state || sessions.current.get(id) !== session) return previous
      const tables = { ...state.tables },
        schemas = { ...state.schemas },
        tableErrors = { ...state.tableErrors },
        procedures = { ...state.procedures },
        functions = { ...state.functions }
      delete procedures[name]
      delete functions[name]
      if (!keepVisibleTables) {
        delete tables[name]
        delete schemas[name]
      }
      delete tableErrors[name]
      return {
        ...previous,
        [id]: {
          ...state,
          tables,
          schemas,
          tableErrors,
          procedures,
          functions,
          loadingTables: state.loadingTables.filter((item) => item !== name),
          structures: without(state.structures),
          details: without(state.details),
          detailErrors: without(state.detailErrors)
        }
      }
    })
  }, [])

  const loadTables = useCallback(
    (name: string, id = connectionId): Promise<DBTable[]> => {
      const session = sessions.current.get(id)
      if (!session?.databases || session.controller.signal.aborted) return Promise.resolve([])
      const scope = session.lifecycle.scope(name)
      if (session.tables[name]) return Promise.resolve(session.tables[name])
      const pending = session.pending.get(name)
      if (pending) return pending
      const valid = () => sessions.current.get(id) === session && scope.valid()
      setSnapshots((previous) => ({ ...previous, [id]: { ...previous[id], loadingTables: [...previous[id].loadingTables, name], tableErrors: { ...previous[id].tableErrors, [name]: '' } } }))
      const task = setConnectionSession(id, true, name, scope.signal)
        .then(() => {
          if (!valid()) throw new Error('数据库已关闭')
          setClosedDatabases((previous) => ({ ...previous, [id]: (previous[id] || []).filter((item) => item !== name) }))
          return Promise.all([getTables(id, name, scope.signal), schemaConnections.includes(id) ? getSchemas(id, name, scope.signal) : Promise.resolve([])])
        })
        .then(([tables, schemas]) => {
          if (!valid()) throw new Error('数据库已关闭')
          if (valid()) {
            session.tables[name] = tables
            session.schemas[name] = schemas
            setSnapshots((previous) => ({ ...previous, [id]: { ...previous[id], tables: { ...previous[id].tables, [name]: tables }, schemas: { ...previous[id].schemas, [name]: schemas } } }))
          }
          return tables
        })
        .catch((error) => {
          if (valid()) {
            verifyConnection(id)
            setSnapshots((previous) => ({ ...previous, [id]: { ...previous[id], tableErrors: { ...previous[id].tableErrors, [name]: error instanceof Error ? error.message : '表列表加载失败' } } }))
          }
          throw error
        })
        .finally(() => {
          if (session.pending.get(name) === task) session.pending.delete(name)
          if (valid()) setSnapshots((previous) => ({ ...previous, [id]: { ...previous[id], loadingTables: previous[id].loadingTables.filter((item) => item !== name) } }))
        })
      session.pending.set(name, task)
      return task
    },
    [connectionId, schemaConnections, verifyConnection]
  )

  const loadSchemas = useCallback(
    async (name: string, id = connectionId): Promise<string[]> => {
      const session = sessions.current.get(id)
      if (!session) throw new Error('请先打开连接')
      await loadTables(name, id)
      if (sessions.current.get(id) !== session || session.controller.signal.aborted || !session.schemas[name]) throw new Error('数据库已关闭或结构已失效')
      return session.schemas[name]
    },
    [connectionId, loadTables]
  )

  const loadProcedures = useCallback((id: string, name: string) => {
    const session = sessions.current.get(id)
    if (!session?.tables[name] || session.controller.signal.aborted) return Promise.resolve()
    const pending = session.pendingProcedures.get(name)
    if (pending) return pending
    const scope = session.lifecycle.scope(name)
    const update = (value: ProcedureList) =>
      setSnapshots((previous) => {
        const state = previous[id]
        if (!state || sessions.current.get(id) !== session || !scope.valid()) return previous
        return { ...previous, [id]: { ...state, procedures: { ...state.procedures, [name]: value } } }
      })
    update({ items: [], loading: true })
    const task = getProcedures(id, name, scope.signal)
      .then((items) => update({ items, loading: false }))
      .catch((error: unknown) => update({ items: [], loading: false, error: error instanceof Error ? error.message : '存储过程列表加载失败' }))
      .finally(() => {
        if (session.pendingProcedures.get(name) === task) session.pendingProcedures.delete(name)
      })
    session.pendingProcedures.set(name, task)
    return task
  }, [])

  const loadProcedure = useCallback(async (id: string, database: string, name: string, signal?: AbortSignal) => {
    const session = sessions.current.get(id)
    if (!session?.databases || session.controller.signal.aborted) throw new Error('连接未打开')
    const scope = session.lifecycle.scope(database)
    const combined = signal ? AbortSignal.any([signal, scope.signal]) : scope.signal
    const result = await getProcedure(id, database, name, combined)
    combined.throwIfAborted()
    return result
  }, [])

  const loadFunctions = useCallback((id: string, database: string, schema = '') => {
    const session = sessions.current.get(id)
    if (!session?.tables[database] || session.controller.signal.aborted) return Promise.resolve()
    const key = JSON.stringify([database, schema])
    const pending = session.pendingFunctions.get(key)
    if (pending) return pending
    const scope = session.lifecycle.scope(database)
    const update = (value: FunctionList) =>
      setSnapshots((previous) => {
        const state = previous[id]
        if (!state || sessions.current.get(id) !== session || !scope.valid()) return previous
        const functions = { ...state.functions, [database]: { ...state.functions?.[database], [schema]: value } }
        return { ...previous, [id]: { ...state, functions } }
      })
    update({ items: [], loading: true })
    const task = getFunctions(id, database, schema, scope.signal)
      .then((items) => update({ items, loading: false }))
      .catch((error: unknown) => update({ items: [], loading: false, error: error instanceof Error ? error.message : '函数列表加载失败' }))
      .finally(() => {
        if (session.pendingFunctions.get(key) === task) session.pendingFunctions.delete(key)
      })
    session.pendingFunctions.set(key, task)
    return task
  }, [])

  const loadFunction = useCallback(async (id: string, database: string, schema: string, functionId: string, signal?: AbortSignal) => {
    const session = sessions.current.get(id)
    if (!session?.databases || session.controller.signal.aborted) throw new Error('连接未打开')
    const scope = session.lifecycle.scope(database)
    const combined = signal ? AbortSignal.any([signal, scope.signal]) : scope.signal
    const definition = await getFunction(id, database, schema, functionId, combined)
    combined.throwIfAborted()
    return definition
  }, [])

  const loadStructure = useCallback(
    (database: string, table: string, id = connectionId): Promise<TableStructure> => {
      const session = sessions.current.get(id)
      if (!session?.databases || session.controller.signal.aborted) return Promise.reject(new Error('请先打开连接'))
      const scope = session.lifecycle.scope(database)
      const key = JSON.stringify([database, table])
      if (session.structures[key]) return Promise.resolve(session.structures[key])
      const pending = session.pendingStructures.get(key)
      if (pending) return pending
      const task = Promise.all([session.details[key] ? Promise.resolve(session.details[key].columns) : getColumns(id, database, table, scope.signal), getDDL(id, database, table, scope.signal)])
        .then(([columns, definition]) => {
          const structure = { columns, ddl: definition.ddl }
          if (sessions.current.get(id) !== session || !scope.valid()) throw new Error('连接已关闭')
          session.structures[key] = structure
          setSnapshots((previous) => ({ ...previous, [id]: { ...previous[id], structures: { ...previous[id].structures, [key]: structure } } }))
          return structure
        })
        .catch((error) => {
          if (sessions.current.get(id) === session && scope.valid()) verifyConnection(id)
          throw error
        })
        .finally(() => {
          if (session.pendingStructures.get(key) === task) session.pendingStructures.delete(key)
        })
      session.pendingStructures.set(key, task)
      return task
    },
    [connectionId, verifyConnection]
  )

  const loadTableDetails = useCallback(
    (database: string, table: string, id = connectionId): Promise<TableDetails> => {
      const session = sessions.current.get(id)
      if (!session?.databases || session.controller.signal.aborted) return Promise.reject(new Error('请先打开连接'))
      const scope = session.lifecycle.scope(database)
      const key = JSON.stringify([database, table])
      const cached = session.details[key]
      if (cached && !cached.foreignKeyError) return Promise.resolve(cached)
      const pending = session.pendingDetails.get(key)
      if (pending) return pending
      const valid = () => sessions.current.get(id) === session && scope.valid()
      setSnapshots((previous) => ({ ...previous, [id]: { ...previous[id], detailErrors: { ...previous[id].detailErrors, [key]: '' } } }))
      const columnsRequest = cached?.columns ?? session.structures[key]?.columns ?? getColumns(id, database, table, scope.signal)
      const indexesRequest = cached?.indexes ?? getIndexes(id, database, table, scope.signal)
      const foreignKeysRequest = foreignKeyConnections.includes(id)
        ? getForeignKeys(id, database, table, scope.signal)
            .then((foreignKeys) => ({ foreignKeys }))
            .catch((error) => {
              if (valid()) verifyConnection(id)
              return { foreignKeyError: error instanceof Error && error.message ? error.message : '外键加载失败' }
            })
        : undefined
      const task = Promise.all([columnsRequest, indexesRequest, foreignKeysRequest])
        .then(([columns, indexes, foreignKeyDetails]) => {
          if (!valid()) throw new Error('连接已关闭')
          const details = { columns, indexes, ...foreignKeyDetails }
          session.details[key] = details
          setSnapshots((previous) => ({ ...previous, [id]: { ...previous[id], details: { ...previous[id].details, [key]: details } } }))
          return details
        })
        .catch((error) => {
          if (valid()) {
            verifyConnection(id)
            setSnapshots((previous) => ({ ...previous, [id]: { ...previous[id], detailErrors: { ...previous[id].detailErrors, [key]: error instanceof Error ? error.message : '表结构加载失败' } } }))
          }
          throw error
        })
        .finally(() => {
          if (session.pendingDetails.get(key) === task) session.pendingDetails.delete(key)
        })
      session.pendingDetails.set(key, task)
      return task
    },
    [connectionId, foreignKeyConnections, verifyConnection]
  )

  const refreshDatabases = useCallback(
    (id: string): Promise<string[]> => {
      const session = sessions.current.get(id)
      if (!session?.databases || session.controller.signal.aborted) return Promise.resolve([])
      if (session.refreshing) return session.refreshing
      const task = getDatabases(id, session.controller.signal)
        .then((databases) => {
          if (sessions.current.get(id) !== session || session.controller.signal.aborted) throw new Error('连接已关闭')
          const names = new Set(databases)
          for (const name of session.databases || []) if (!names.has(name)) invalidateDatabase(id, name)
          session.databases = databases
          onDatabasesLoaded(id, databases)
          setSnapshots((previous) => ({ ...previous, [id]: { ...previous[id], databases } }))
          return databases
        })
        .catch((error) => {
          if (sessions.current.get(id) === session && !session.controller.signal.aborted) verifyConnection(id)
          throw error
        })
        .finally(() => {
          if (session.refreshing === task) session.refreshing = undefined
        })
      session.refreshing = task
      return task
    },
    [invalidateDatabase, onDatabasesLoaded, verifyConnection]
  )

  const refreshTables = useCallback(
    (name: string, id = connectionId, force = false): Promise<DBTable[]> => {
      const session = sessions.current.get(id)
      const loaded = Boolean(session?.tables[name]) || Boolean(session?.pending.has(name))
      invalidateDatabase(id, name, true)
      // 新对象只更新已经打开的列表；从未打开的库保持安静。
      return loaded || force ? loadTables(name, id) : Promise.resolve([])
    },
    [connectionId, invalidateDatabase, loadTables]
  )

  const closeDatabase = useCallback(
    async (id: string, name: string) => {
      const session = sessions.current.get(id)
      if (!session) return
      session.lifecycle.close(name)
      await setConnectionSession(id, false, name)
      if (sessions.current.get(id) !== session) return
      invalidateDatabase(id, name)
      setClosedDatabases((previous) => ({ ...previous, [id]: [...new Set([...(previous[id] || []), name])] }))
    },
    [invalidateDatabase]
  )

  return {
    snapshots,
    retainConnections,
    closedDatabases,
    closeDatabase,
    openConnection,
    closeConnection,
    verifyConnection,
    refreshConnection,
    refreshDatabases,
    refreshTables,
    loadTables,
    loadSchemas,
    loadProcedures,
    loadProcedure,
    loadFunctions,
    loadFunction,
    loadStructure,
    loadTableDetails,
    connected: current?.status === 'connected',
    databases: current?.databases || [],
    tables: current?.tables || {},
    loading: current?.status === 'loading',
    error: current?.error || '',
    currentTables: current?.tables[database] || [],
    tablesLoading: Boolean(current?.loadingTables.includes(database)),
    tableError: current?.tableErrors[database] || ''
  }
}
