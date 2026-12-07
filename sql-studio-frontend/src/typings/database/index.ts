import type { DatabaseType } from '@/databases/typings'

export type RedisConnectionMode = 'standalone' | 'sentinel' | 'cluster'
export type SQLServerAuthentication = 'password' | 'windows'
export type GreptimeProtocol = 'mysql' | 'postgresql'

export type Connection = {
  database?: string
  filePath?: string
  type?: DatabaseType
  tls?: boolean
  id: string
  name: string
  group?: string
  host: string
  port: number
  username: string
  hasPassword: boolean
  sqlServerAuth?: SQLServerAuthentication
  greptimeProtocol?: GreptimeProtocol
  password?: string
  redisMode?: RedisConnectionMode
  redisNodes?: string[]
  redisMasterName?: string
  redisSentinelUsername?: string
  redisSentinelPassword?: string
  hasRedisSentinelPassword?: boolean
}

/** 与后端 model 保持一致的数据库类型与 API 契约。 */
export type ConnectionInput = Omit<Connection, 'id' | 'hasPassword' | 'hasRedisSentinelPassword'> & {
  id?: string
}
export type ConnectionPosition = { group: string } & ({ relativeTo: string; position: 'before' | 'after' } | { relativeTo?: never; position?: never })
export type DBTable = { name: string; type: string; comment: string; viewDependencies?: string[]; extension?: string }
export type Column = {
  name: string
  type: string
  nullable: string
  key: string
  default: string | null
  extra: string
  comment: string
  charset?: string
  collation?: string
}
export type DBIndex = {
  primary?: boolean
  name: string
  unique: boolean
  type: string
  columns: { name: string; position: number; prefixLength: number | null; order: string }[]
}
export type DBForeignKey = {
  name: string
  referencedSchema: string
  referencedTable: string
  onUpdate: string
  onDelete: string
  columns: { name: string; referencedName: string }[]
}
export type TableDetails = { columns: Column[]; indexes: DBIndex[]; foreignKeys?: DBForeignKey[]; foreignKeyError?: string }
export type QueryResult = {
  columns: { name: string; type: string }[]
  rows: unknown[][]
  rowCount: number
  affectedRows: number
  lastInsertId: string
  durationMs: number
  truncated: boolean
  truncatedBy?: 'row-limit' | 'byte-limit' | 'oversized-row'
  rowPreview?: { value: string | null; shortened?: boolean }[]
  isQuery: boolean
  additionalResults?: QueryResult[]
  resultSetsTruncated?: boolean
  writeFeedbackUnavailable?: boolean
}
export type QueryRequest = { database: string; schema?: string; sql: string; allowWrite?: boolean; matchRows?: boolean; limit?: number; unlimitedRows?: boolean }

export type MonitorMetric = { key: string; value: string }
export type MonitorSection = { key: string; fields: MonitorMetric[] }

export type MonitorSnapshot = {
  database: string
  sampledAt: string
  metrics: MonitorMetric[]
  details?: {
    version: string
    role: string
    identity: string
    sections: MonitorSection[]
    warnings?: string[]
  }
  redis?: {
    version: string
    mode: string
    node?: string
    role: string
    runId: string
    sections: MonitorSection[]
    keyspaces: { database: string; keys: string; expires: string; averageTtlMillis: string }[] | null
  }
}
export type DBProcedure = { name: string; comment: string }
export type DBProcedureParameter = { position: number; name: string; mode: string; type: string }
export type DBProcedureDefinition = DBProcedure & { parameters: DBProcedureParameter[]; ddl: string }
export type DBFunction = { id: string; name: string; signature: string }
export type DBFunctionParameter = DBProcedureParameter & { castType?: string }
export type DBFunctionDefinition = DBFunction & { returnType: string; comment: string; parameters: DBFunctionParameter[]; ddl: string }
