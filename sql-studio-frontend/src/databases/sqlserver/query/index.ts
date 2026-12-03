import type { DBTable, QueryResult } from '../../../typings/database/index.ts'

const qualified = /^\[((?:\]\]|[^\]])+)\]\.\[((?:\]\]|[^\]])+)\]$/
export const identifier = (name: string) => '[' + name.replaceAll(']', ']]') + ']'

export function tableIdentity(table: string) {
  const match = qualified.exec(table)
  if (!match) throw new Error('表标识无效，请重新打开表')
  return { schema: match[1].replaceAll(']]', ']'), name: match[2].replaceAll(']]', ']') }
}

export function tableListResult(tables: readonly DBTable[], schema?: string): Pick<QueryResult, 'columns' | 'rows'> {
  return {
    columns: ['Schema', '表名', '类型', '注释'].map((name) => ({ name, type: '' })),
    rows: tables.flatMap((table) => {
      const identity = tableIdentity(table.name)
      return schema && identity.schema !== schema ? [] : [[identity.schema, identity.name, table.type, table.comment]]
    })
  }
}
