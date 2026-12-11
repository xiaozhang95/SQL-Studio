import { PostgreSQL } from '@codemirror/lang-sql'

import greptimeDBIcon from '@/assets/databases/greptimedb.svg'
import type { GreptimeProtocol } from '@/typings/database'

import { mysqlCompletion } from '../mysql/completion'
import { stripHistoryMarkers } from '../mysql/history'
import { identifier as mysqlIdentifier, tableDataSQL, tableLabel, tableListResult } from '../mysql/query'
import { isSQLColumn } from '../mysql/resultSQL'
import { splitSQLStatements, useDatabaseSQL } from '../mysql/statements'
import { identifier } from '../postgresql/query'
import { sqlCompletion } from '../sqlCompletion'
import { DatabaseEngine } from '../typings'
import type { DatabaseAdapter } from '../typings'
import { objectManagement } from './objectManagement'
import { greptimeTableDesign } from './tableDesign'

export const greptimeProtocols = {
  mysql: { label: 'MySQL', port: 4002 },
  postgresql: { label: 'PostgreSQL', port: 4003 }
} as const satisfies Record<GreptimeProtocol, { label: string; port: number }>

const greptimedb = {
  profile: {
    value: DatabaseEngine.GreptimeDB,
    label: 'GreptimeDB',
    description: 'GreptimeDB 时序数据库',
    className: 'engine-greptimedb',
    port: greptimeProtocols.mysql.port,
    database: 'public',
    optionalUsername: true,
    icon: greptimeDBIcon
  },
  objects: undefined,
  ...objectManagement(mysqlIdentifier),
  tableDesign: greptimeTableDesign(mysqlIdentifier),
  isSQLColumn,
  tableDataSQL,
  tableLabel,
  tableListResult,
  completion: mysqlCompletion,
  splitStatements: (script) => splitSQLStatements(script, [], { ansi: true }),
  useDatabase: (statement) => useDatabaseSQL(statement, { ansi: true }),
  cleanHistory: stripHistoryMarkers,
  exportDDL: (_database, _table, ddl) => ddl
} satisfies DatabaseAdapter

export const greptimePostgreSQL = {
  ...greptimedb,
  ...objectManagement(identifier),
  tableDesign: greptimeTableDesign(identifier),
  tableDataSQL: (database, table, { preview = true } = {}) => `SELECT * FROM ${identifier(database)}.${identifier(table)}${preview ? ' LIMIT 1000' : ''};`,
  completion: ({ database, table, schema }) => sqlCompletion({ dialect: PostgreSQL, defaultSchema: database || undefined, defaultTable: table || undefined, schema })
} satisfies DatabaseAdapter

export default greptimedb
