import { MariaSQL } from '@codemirror/lang-sql'

import { sqlCompletion } from '../../sqlCompletion/index.ts'
import type { SQLCompletionContext } from '../../typings'

export function mariadbCompletion({ database, table, schema }: SQLCompletionContext) {
  return sqlCompletion({ dialect: MariaSQL, defaultSchema: database || undefined, defaultTable: table || undefined, schema })
}
