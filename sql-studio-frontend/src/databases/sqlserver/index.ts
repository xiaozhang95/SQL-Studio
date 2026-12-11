import { MSSQL, sql } from '@codemirror/lang-sql'

import closedIcon from '@/assets/databases/sqlserver-white.svg'
import icon from '@/assets/databases/sqlserver.svg'

import { DatabaseEngine } from '../typings'
import type { DatabaseAdapter } from '../typings'
import { simpleObjects } from './objectManagement'
import { identifier, tableIdentity, tableListResult } from './query'
import { splitBatches, useDatabase } from './statements'
import { tableDesign } from './tableDesign'

const sqlserver = {
  profile: {
    value: DatabaseEngine.SQLServer,
    label: 'SQL Server',
    description: 'Microsoft SQL Server',
    className: 'engine-sqlserver',
    port: 1433,
    database: 'master',
    verifyTLSByDefault: true,
    workspaceOnly: true,
    icon,
    closedIcon
  },
  objects: undefined,
  simpleObjects,
  tableDesign,
  sessionBatch: true,
  batchStatementRequiresSession: true,
  explorer: {
    tableIdentity,
    tableInSchema: (table, schema) => `${identifier(schema)}.${identifier(tableIdentity(table).name)}`,
    schemaListResult: (schemas) => ({ columns: [{ name: 'Schema', type: '' }], rows: schemas.map((schema) => [schema]) })
  },
  isSQLColumn: (name) => /^(ddl|definition)$/i.test(name),
  tableDataSQL: (_database, table, { preview = true } = {}) => {
    const { schema, name } = tableIdentity(table)
    return `SELECT ${preview ? 'TOP (1000) ' : ''}* FROM ${identifier(schema)}.${identifier(name)};`
  },
  tableLabel: (table) => {
    const { schema, name } = tableIdentity(table)
    return `${schema}.${name}`
  },
  tableListResult,
  completion: ({ database, namespace, table, schema }) => sql({ dialect: MSSQL, schema, defaultSchema: namespace || database, defaultTable: table || undefined }),
  splitStatements: splitBatches,
  useDatabase,
  cleanHistory: (script) => script,
  exportDDL: (_database, _table, ddl) => ddl
} satisfies DatabaseAdapter

export default sqlserver
