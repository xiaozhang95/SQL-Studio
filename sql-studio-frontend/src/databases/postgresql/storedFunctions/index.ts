import type { DBFunctionDefinition } from '@/typings/database'

import { identifier } from '../query/index.ts'

export function functionCall(_database: string, schema: string, definition: DBFunctionDefinition) {
  if (!schema || definition.parameters.some((parameter, index) => parameter.position !== index + 1 || !['IN', 'OUT', 'INOUT', 'VARIADIC', 'TABLE'].includes(parameter.mode))) return
  const args = definition.parameters.flatMap(({ mode, castType }) => {
    if (mode === 'OUT' || mode === 'TABLE') return []
    const value = castType ? `CAST(? AS ${castType})` : '?'
    return [mode === 'VARIADIC' ? `VARIADIC ${value}` : value]
  })
  const from = /^(?:TABLE\(|SETOF\s)/i.test(definition.returnType) ? '* FROM ' : ''
  return `SELECT ${from}${identifier(schema)}.${identifier(definition.name)}(${args.join(', ')});`
}
