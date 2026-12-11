import icon from '@/assets/databases/dameng-brand.png'

import { oracleCompletion } from '../oracle/completion'
import { relation, schemaListResult, tableIdentity, tableInSchema, tableLabel, tableListResult } from '../oracle/query'
import { cleanOracleHistory, splitOracleStatements } from '../oracle/statements'
import { DatabaseEngine } from '../typings'
import type { DatabaseAdapter } from '../typings'
import { simpleObjects } from './objectManagement'
import { tableDesign } from './tableDesign'

export default {
  profile: {
    value: DatabaseEngine.Dameng,
    label: '达梦',
    description: '达梦数据库',
    className: 'engine-dameng',
    port: 5236,
    workspaceOnly: true,
    serverManagedTLS: true,
    icon
  },
  objects: undefined,
  explorer: { tableIdentity, tableInSchema, schemaListResult },
  sessionBatch: true,
  batchStatementRequiresSession: true,
  foreignKeys: true,
  simpleObjects,
  tableDesign,
  tableLabel,
  tableListResult,
  tableDataSQL: (_database, table, { preview = true } = {}) => `SELECT * FROM ${relation(table)}${preview ? ' WHERE ROWNUM <= 1000' : ''};`,
  completion: oracleCompletion,
  splitStatements: splitOracleStatements,
  useDatabase: () => undefined,
  cleanHistory: cleanOracleHistory,
  isSQLColumn: (name) => /^(?:DDL|SQL|DEFINITION)$/i.test(name),
  exportDDL: (_database, _table, ddl) => ddl
} satisfies DatabaseAdapter
