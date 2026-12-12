import type {
  Column,
  Connection,
  ConnectionInput,
  ConnectionPosition,
  DBForeignKey,
  DBFunction,
  DBFunctionDefinition,
  DBIndex,
  DBProcedure,
  DBProcedureDefinition,
  DBTable,
  MonitorSnapshot,
  QueryRequest,
  QueryResult
} from '@/typings/database'
import { post, postWithinLimit, request } from '@/utils/request'

const connectionPath = (id: string) => `/connections/${encodeURIComponent(id)}`
const tableQuery = (database: string, table: string) => new URLSearchParams({ database, table })

export const getConnections = (signal?: AbortSignal) => request<Connection[]>('/connections', { signal })
export const getConnectionGroups = (signal?: AbortSignal) => request<string[]>('/connection-groups', { signal })
export const createConnectionGroup = (name: string) => request<string[]>('/connection-groups', post({ name }))
export const renameConnectionGroup = (name: string, newName: string) => request<{ groups: string[]; connections: Connection[] }>('/connection-groups/rename', post({ name, newName }))
export const deleteConnectionGroup = (name: string) => request<{ groups: string[]; connections: Connection[] }>('/connection-groups', { ...post({ name }), method: 'DELETE' })
export const moveConnectionGroup = (id: string, group: string) => request<Connection>(`${connectionPath(id)}/group`, { ...post({ group }), method: 'PATCH' })
export const setConnectionPosition = (id: string, position: ConnectionPosition) => request<Connection[]>(`${connectionPath(id)}/position`, { ...post(position), method: 'PATCH' })
export const saveConnection = (connection: ConnectionInput) => request<Connection>('/connections', post(connection))
export const deleteConnection = (id: string) => request<{ ok: boolean }>(connectionPath(id), { method: 'DELETE' })
export async function pickLocalSQLiteFile(signal?: AbortSignal) {
  const result = await request<{ filePath: string }>('/connections/pick-sqlite-file', { ...post({}), signal })
  if (typeof result?.filePath !== 'string') throw new Error('无法打开 SQLite 文件选择器')
  return result.filePath || null
}
export const testConnection = (connection: ConnectionInput) => request<{ version: string }>('/connections/test', post(connection))
export const setConnectionSession = (id: string, open: boolean, database?: string, signal?: AbortSignal) =>
  request<{ open: boolean }>(`${connectionPath(id)}/session`, { ...post({ open, ...(database === undefined ? {} : { database }) }), signal })
export const getDatabases = (id: string, signal?: AbortSignal) => request<string[]>(`${connectionPath(id)}/databases`, { signal })
export const getSchemas = (id: string, database: string, signal?: AbortSignal) => request<string[]>(`${connectionPath(id)}/schemas?${new URLSearchParams({ database })}`, { signal })
export const getTables = (id: string, database: string, signal?: AbortSignal) => request<DBTable[]>(`${connectionPath(id)}/tables?${new URLSearchParams({ database })}`, { signal })
export const getProcedures = (id: string, database: string, signal?: AbortSignal) => request<DBProcedure[]>(`${connectionPath(id)}/procedures?${new URLSearchParams({ database })}`, { signal })
export const getProcedure = (id: string, database: string, name: string, signal?: AbortSignal) =>
  request<DBProcedureDefinition>(`${connectionPath(id)}/procedure?${new URLSearchParams({ database, name })}`, { signal })
export const getFunctions = (id: string, database: string, schema: string, signal?: AbortSignal) =>
  request<DBFunction[]>(`${connectionPath(id)}/functions?${new URLSearchParams({ database, schema })}`, { signal })
export const getFunction = (id: string, database: string, schema: string, functionId: string, signal?: AbortSignal) =>
  request<DBFunctionDefinition>(`${connectionPath(id)}/function?${new URLSearchParams({ database, schema, functionId })}`, { signal })
export const getColumns = (id: string, database: string, table: string, signal?: AbortSignal) => request<Column[]>(`${connectionPath(id)}/columns?${tableQuery(database, table)}`, { signal })
export const getDDL = (id: string, database: string, table: string, signal?: AbortSignal) => request<{ ddl: string }>(`${connectionPath(id)}/ddl?${tableQuery(database, table)}`, { signal })
export const getIndexes = (id: string, database: string, table: string, signal?: AbortSignal) => request<DBIndex[]>(`${connectionPath(id)}/indexes?${tableQuery(database, table)}`, { signal })
export const getForeignKeys = (id: string, database: string, table: string, signal?: AbortSignal) =>
  request<DBForeignKey[]>(`${connectionPath(id)}/foreign-keys?${tableQuery(database, table)}`, { signal })
export const executeQuery = async (id: string, input: QueryRequest, signal?: AbortSignal) => request<QueryResult>(`${connectionPath(id)}/query`, { ...postWithinLimit(input, 32), signal })

/** 仅对象管理和单元格显式保存使用；普通查询保持默认只读。 */
export const executeObjectSQL = (id: string, database: string, sql: string, signal?: AbortSignal, matchRows = false) =>
  executeQuery(id, { database, sql, allowWrite: true, ...(matchRows ? { matchRows: true } : {}) }, signal)

export const getDatabaseMonitor = (id: string, database: string, signal?: AbortSignal) => request<MonitorSnapshot>(`${connectionPath(id)}/monitor?${new URLSearchParams({ database })}`, { signal })
