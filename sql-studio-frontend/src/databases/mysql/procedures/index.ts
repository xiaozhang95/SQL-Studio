import type { DBProcedureParameter } from '@/typings/database'

import { identifier } from '../query/index.ts'

/** Generate a draft. Replace every ? with a SQL value before running it. */
export function procedureCall(database: string, name: string, parameters: readonly DBProcedureParameter[]) {
  if (parameters.some((parameter, index) => parameter.position !== index + 1 || !['IN', 'OUT', 'INOUT'].includes(parameter.mode))) return
  const initializations: string[] = []
  const outputs: string[] = []
  const argumentsSQL = parameters.map(({ mode, position }) => {
    if (mode === 'IN') return '?'
    const variable = '@sql_studio_param_' + position
    if (mode === 'INOUT') initializations.push('SET ' + variable + ' = ?;')
    outputs.push(variable)
    return variable
  })
  const call = 'CALL ' + identifier(database) + '.' + identifier(name) + '(' + argumentsSQL.join(', ') + ');'
  return [...initializations, call, ...(outputs.length ? ['SELECT ' + outputs.join(', ') + ';'] : [])].join('\n')
}
