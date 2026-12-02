import type { DatabaseType } from '@/databases/typings'

import type { QueryResult } from '../database'

/** 每个查询窗口独立保存范围，避免切换标签时串库。 */
export type QueryScope = { connectionId: string; database: string; schema?: string; table: string }
export const workspacePageKinds = ['query', 'data', 'structure', 'ddl', 'table-create', 'table-design', 'view-create', 'view-design', 'procedure', 'function'] as const
export type WorkspacePageKind = (typeof workspacePageKinds)[number]
export type WorkspaceTab = QueryScope & { id: string; title: string; kind: WorkspacePageKind; sql: string; resultStatus?: 'success' | 'error'; resultSource?: string }
export type StatementRun = {
  sql: string
  database?: string
  schema?: string
  singleStatement?: boolean
  result?: QueryResult
  error?: string
  statementError?: boolean
  cancelled?: boolean
  durationMs?: number
}
export type RunState = {
  scope?: QueryScope
  id?: string
  title?: string
  kind?: WorkspacePageKind
  result?: QueryResult
  error?: string
  cancelled?: boolean
  source: string
  statements?: StatementRun[]
  statementCount?: number
  startedAt?: string
  endedAt?: string
  durationMs?: number
  interrupted?: boolean
}
export type ResultView = { search: string; resultIndex: number; resultSetIndex?: number }
export type EditorLayout = { anchor: number; head: number; top: number; left: number }
export type ExplorerLayout = { expanded: string[]; selected: string[]; search: string; top: number }
export type WorkspaceSnapshot = {
  version: 1
  tabs: WorkspaceTab[]
  activeTab: string
  runs: Record<string, RunState>
  resultViews: Record<string, ResultView>
  editorLayouts: Record<string, EditorLayout>
  explorer: ExplorerLayout
  resultHeight: number
  sidebarWidth?: number
  openedConnections: string[]
  runningTabId: string
}
export type HistoryItem = {
  databaseType?: DatabaseType
  schema?: string
  id: string
  sql: string
  database: string
  connectionId: string
  connectionName: string
  time: string
  durationMs: number
  ok: boolean
  error?: string
  cancelled?: boolean
}
