import { SQLite } from '@codemirror/lang-sql'

import closedIcon from '@/assets/databases/sqlite-white.svg'
import icon from '@/assets/databases/sqlite.svg'

import { tableLabel, tableListResult } from '../mysql/query'
import { identifier } from '../postgresql/query'
import { sqlCompletion } from '../sqlCompletion'
import { DatabaseEngine } from '../typings'
import type { DatabaseAdapter } from '../typings'
import { simpleObjects } from './objectManagement'
import { tableDesign } from './tableDesign'

export const sqliteDatabase = 'main'

/** SQLite trigger bodies end in ; END, while inner statements keep their semicolons. */
function splitStatements(script: string): string[] {
  const tokens = /--[^\n]*|\/\*[\s\S]*?\*\/|'(?:''|[^'])*'|"(?:""|[^"])*"|`(?:``|[^`])*`|\[[^\]]*\]|[\p{L}\p{N}_$]+|[^\s]/gu
  const statements: string[] = []
  let start = 0
  let words = 0
  let create = false
  let trigger = false
  let previous = ''
  let triggerEnd = false
  function append(end: number) {
    if (words) statements.push(script.slice(start, end).trim())
    start = end
    words = 0
    create = false
    trigger = false
    previous = ''
    triggerEnd = false
  }
  for (const match of script.matchAll(tokens)) {
    const token = match[0]
    const position = match.index
    if (token.startsWith('--') || token.startsWith('/*')) continue
    if (["'", '"', '`', '['].includes(token) || (token === '/' && script[position + 1] === '*')) {
      throw new Error('SQL 包含未闭合的引号或注释，请补全后再运行')
    }
    if (token === ';' && (!trigger || triggerEnd)) {
      append(position + 1)
      continue
    }
    const word = token.toUpperCase()
    if (words === 0) create = word === 'CREATE'
    else if (create && words <= 2) {
      if (word === 'TRIGGER') trigger = true
      else if (word !== 'TEMP' && word !== 'TEMPORARY') create = false
    }
    triggerEnd = trigger && previous === ';' && word === 'END'
    words++
    previous = word
  }
  append(script.length)
  return statements
}

export default {
  profile: {
    value: DatabaseEngine.SQLite,
    label: 'SQLite',
    description: 'SQLite 本地数据库',
    className: 'engine-sqlite',
    port: 0,
    localFile: true,
    workspaceOnly: true,
    icon,
    closedIcon
  },
  objects: undefined,
  simpleObjects,
  tableDesign,
  objectSQLBatch: true,
  sessionBatch: true,
  batchStatementRequiresSession: true,
  foreignKeys: true,
  isSQLColumn: () => false,
  splitStatements,
  useDatabase: () => undefined,
  cleanHistory: (script) => script,
  tableLabel,
  tableListResult,
  tableDataSQL: (_database, table, { preview = true } = {}) => `SELECT * FROM ${sqliteDatabase}.${identifier(table)}${preview ? ' LIMIT 1000' : ''};`,
  completion: ({ table, schema }) => sqlCompletion({ dialect: SQLite, defaultSchema: sqliteDatabase, defaultTable: table || undefined, schema }),
  exportDDL: (_database, _table, ddl) => ddl
} satisfies DatabaseAdapter
