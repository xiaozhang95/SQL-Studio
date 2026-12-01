import { MySQL } from '@codemirror/lang-sql'

import { sqlCompletion } from '../../sqlCompletion/index.ts'
import type { SQLCompletionContext } from '../../typings'

export function mysqlCompletion({ database, table, schema }: SQLCompletionContext) {
  return sqlCompletion({ dialect: MySQL, defaultSchema: database || undefined, defaultTable: table || undefined, schema })
}
