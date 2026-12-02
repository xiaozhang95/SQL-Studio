import type { ViewEditorAdapter } from '../../typings'
import { identifier } from '../query/index.ts'

const quoted = '(?:\x60(?:\x60\x60|[^\x60])*\x60|"(?:""|[^"])*")'
const name = '(?:' + quoted + '|[\\p{L}\\p{N}_$]+)'
const columnNames = '(\\s*\\(\\s*' + name + '(?:\\s*,\\s*' + name + ')*\\s*\\))?'
const definitionHead = new RegExp(
  '^CREATE\\s+((?:ALGORITHM\\s*=\\s*\\w+\\s+)?(?:DEFINER\\s*=\\s*' +
    name +
    '\\s*@\\s*' +
    name +
    '\\s+)?(?:SQL\\s+SECURITY\\s+(?:DEFINER|INVOKER)\\s+)?)VIEW\\s+' +
    name +
    '(?:\\s*\\.\\s*' +
    name +
    ')?' +
    columnNames +
    '\\s+AS\\b\\s*([\\s\\S]+)$',
  'iu'
)
const checkOption = /\s+(WITH\s+(?:(?:LOCAL|CASCADED)\s+)?CHECK\s+OPTION)\s*$/i

export const viewEditor: ViewEditorAdapter = {
  identity(database, _schema, name) {
    return { table: name, header: 'CREATE VIEW ' + identifier(database) + '.' + identifier(name) + ' AS' }
  },
  definition(ddl, database, table) {
    const match = definitionHead.exec(ddl.trim().replace(/;$/, ''))
    if (!match) return
    const [, attributes, columns, body] = match
    const check = checkOption.exec(body)
    return {
      header: 'ALTER ' + attributes + 'VIEW ' + identifier(database) + '.' + identifier(table) + (columns ?? '') + ' AS',
      query: (check ? body.slice(0, check.index) : body).trim(),
      suffix: check?.[1]
    }
  }
}
