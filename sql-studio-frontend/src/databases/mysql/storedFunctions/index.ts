import type { DBFunctionDefinition } from '@/typings/database'

import { identifier } from '../query/index.ts'

export function functionCall(database: string, _schema: string, definition: DBFunctionDefinition) {
  if (!database || (!definition.ddl && !definition.parameters.length) || definition.parameters.some((parameter, index) => parameter.position !== index + 1 || parameter.mode !== 'IN')) return
  const args = definition.parameters.map(() => '?')
  return `SELECT ${identifier(database)}.${identifier(definition.name)}(${args.join(', ')});`
}
