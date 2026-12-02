import type { ViewEditorAdapter } from '../../typings'
import { identifier, relation } from '../query/index.ts'

const regularView = /^CREATE VIEW ("(?:""|[^"])*"\."(?:""|[^"])*")( WITH \([^\n]*\))? AS\r?\n([\s\S]+)$/i

export const viewEditor: ViewEditorAdapter = {
  identity(_database, schema, name) {
    if (new TextEncoder().encode(name).length > 63) throw new Error('PostgreSQL 视图名称不能超过 63 字节')
    const table = identifier(schema) + '.' + identifier(name)
    return { table, header: 'CREATE VIEW ' + table + ' AS' }
  },
  definition(ddl, _database, table) {
    const match = regularView.exec(ddl.trim().replace(/;$/, ''))
    if (!match || match[1] !== relation(table)) return
    return { header: 'CREATE OR REPLACE VIEW ' + match[1] + (match[2] ?? '') + ' AS', query: match[3].trim() }
  }
}
