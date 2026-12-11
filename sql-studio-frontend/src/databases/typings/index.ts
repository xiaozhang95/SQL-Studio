import type { sql } from '@codemirror/lang-sql'
import type { ComponentType } from 'react'

import type { Column, DBFunctionDefinition, DBProcedureParameter, DBTable, MonitorSnapshot, QueryResult } from '@/typings/database'

import type { DatabaseDefinition, DatabaseObjectAdapter, ObjectAction, ObjectFormValues, ObjectTarget, TableDesignAdapter } from './objectManagement'

/** 与服务端数据库类型保持一致；常量对象兼容 erasableSyntaxOnly。 */
export const DatabaseEngine = {
  MySQL: 'mysql',
  MariaDB: 'mariadb',
  PostgreSQL: 'postgresql',
  Oracle: 'oracle',
  Dameng: 'dameng',
  SQLServer: 'sqlserver',
  SQLite: 'sqlite',
  GreptimeDB: 'greptimedb',
  Redis: 'redis'
} as const
export type DatabaseType = (typeof DatabaseEngine)[keyof typeof DatabaseEngine]
export type SQLDatabaseType = Exclude<DatabaseType, 'redis'>

export interface DatabaseMonitorPanelProps {
  snapshot: MonitorSnapshot
  history: readonly MonitorSnapshot[]
}

export interface DatabaseProfile {
  readonly value: DatabaseType
  readonly label: string
  readonly description: string
  readonly className: string
  readonly port: number
  readonly database?: string
  readonly databaseLabel?: string
  readonly databaseRequiredMessage?: string
  readonly databaseHelp?: string
  readonly syncScope?: 'schema'
  readonly optionalUsername?: boolean
  readonly verifyTLSByDefault?: boolean
  readonly serverManagedTLS?: boolean
  readonly workspaceOnly?: boolean
  readonly localFile?: boolean
  readonly icon: string
  /** 关闭态的白色图标资源，适合提供独立线稿的品牌。 */
  readonly closedIcon?: string
  /** 将关闭态保留的图形映为白色，将需透出灰底的部分映为黑色。 */
  readonly closedIconMaskFilter?: string
}

export interface SQLCompletionContext {
  database: string
  namespace?: string
  table: string
  schema: Record<string, Record<string, string[]>>
}

export interface DatabaseExplorerAdapter {
  referencedTables?: (sql: string, tables: readonly DBTable[], schema?: string) => ReadonlySet<string>
  tableIdentity: (table: string) => { schema: string; name: string }
  tableInSchema: (table: string, schema: string) => string
  schemaListResult: (schemas: readonly string[]) => Pick<QueryResult, 'columns' | 'rows'>
}

export interface DumpPlan {
  before: string
  after: string
  constraints?: string
  data: (result: QueryResult) => string
}

export type RowCellChange = { columnIndex: number; value: string | null }

export type ViewDefinition = { header: string; query: string; suffix?: string }
export type ViewEditorAdapter = {
  identity: (database: string, schema: string, name: string) => { table: string; header: string }
  definition: (ddl: string, database: string, table: string) => ViewDefinition | undefined
}

export interface DatabaseAdapter {
  readonly sessionBatch?: boolean
  readonly objectSQLBatch?: boolean
  readonly batchStatementRequiresSession?: boolean
  readonly foreignKeys?: boolean
  readonly dumpFile?: {
    metadataSQL?: (database: string) => string
    header: (database: string, schemas: string[], metadata?: QueryResult) => string
    footer: string
    prepare: (database: string, table: string, ddl: string, columns: Column[], metadata: QueryResult | undefined, withData: boolean) => DumpPlan
    viewStandIn?: (database: string, view: string, ddl: string, columns: Column[]) => { placeholder: string; definition: string }
  }
  readonly explorer?: DatabaseExplorerAdapter
  isSQLColumn: (name: string) => boolean
  readonly dataEditing?: {
    canInsertColumn: (column: Column) => boolean
    insertRowSQL: (database: string, table: string, columns: Column[], result: QueryResult, values: unknown[]) => string
    deleteRowSQL: (database: string, table: string, columns: Column[], result: QueryResult, row: unknown[]) => string
    updateRowSQL: (database: string, table: string, columns: Column[], result: QueryResult, row: unknown[], changes: readonly RowCellChange[]) => string
  }
  readonly profile: DatabaseProfile
  readonly objects: DatabaseObjectAdapter | undefined
  readonly tableDesign?: TableDesignAdapter
  readonly viewEditor?: ViewEditorAdapter
  readonly procedureCall?: (database: string, name: string, parameters: readonly DBProcedureParameter[]) => string | undefined
  readonly storedFunctions?: {
    readonly scope: 'database' | 'schema'
    readonly call: (database: string, schema: string, definition: DBFunctionDefinition) => string | undefined
  }
  readonly databaseEditor?: {
    metadataSQL: (database: string) => string
    definition: (result: QueryResult) => DatabaseDefinition
    sql: (database: string, values: ObjectFormValues, original: DatabaseDefinition) => string
    Form: ComponentType<{ creating: boolean; definition?: DatabaseDefinition }>
  }
  readonly dataDump?: {
    querySQL: (database: string, table: string) => string
    metadataSQL?: (database: string, table: string) => string
    dump: (database: string, table: string, ddl: string, result: QueryResult, columns: Column[], metadata?: QueryResult) => string
  }
  readonly simpleObjects?: {
    readonly actions: readonly ObjectAction[]
    readonly maxNameLength?: number
    canApply?: (action: ObjectAction, target: ObjectTarget) => boolean
    sql: (action: ObjectAction, target: ObjectTarget, name: string) => string
    initialName: (action: ObjectAction, target: ObjectTarget) => string
    resultName: (action: ObjectAction, target: ObjectTarget, name: string) => string
  }
  readonly createTableTemplate?: (schema?: string) => string
  splitStatements: (script: string) => string[]
  useDatabase: (statement: string) => string | undefined
  cleanHistory: (script: string) => string
  exportDDL: (database: string, table: string, ddl: string) => string
  tableLabel: (table: string) => string
  tableListResult: (tables: readonly DBTable[], schema?: string) => Pick<QueryResult, 'columns' | 'rows'>
  tableDataSQL: (database: string, table: string, options?: { preview?: boolean }) => string
  completion: (context: SQLCompletionContext) => ReturnType<typeof sql>
}
