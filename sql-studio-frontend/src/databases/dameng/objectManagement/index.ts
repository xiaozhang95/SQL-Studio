import { relation, tableIdentity } from '../../oracle/query/index.ts'
import { identifier } from '../../postgresql/query/index.ts'
import { ObjectAction } from '../../typings/objectManagement/index.ts'
import type { ObjectAction as Action, ObjectTarget } from '../../typings/objectManagement/index.ts'

const systemSchemas = new Set(['SYS', 'SYSDBA', 'SYSSSO', 'SYSAUDITOR', 'SYSSAM', 'SYSDBO', 'CTISYS', 'SYSJOB'])
const canApply = (action: Action, target: ObjectTarget) =>
  (action !== ObjectAction.DropSchema || Boolean(target.schema && !systemSchemas.has(target.schema.toUpperCase()))) && (!target.view || action === ObjectAction.DropTable)

export const simpleObjects = {
  actions: [ObjectAction.CreateSchema, ObjectAction.DropSchema, ObjectAction.RenameTable, ObjectAction.DropTable, ObjectAction.TruncateTable],
  canApply,
  initialName: (action: Action, target: ObjectTarget) => (action === ObjectAction.RenameTable ? tableIdentity(target.table).name : ''),
  resultName: (action: Action, target: ObjectTarget, value: string) =>
    action === ObjectAction.RenameTable ? `${identifier(tableIdentity(target.table).schema)}.${identifier(value)}` : value,
  sql(action: Action, target: ObjectTarget, value: string) {
    if (!canApply(action, target)) throw new Error('该操作暂不支持')
    switch (action) {
      case ObjectAction.CreateSchema:
        return `CREATE SCHEMA ${identifier(value)};`
      case ObjectAction.DropSchema:
        return `DROP SCHEMA ${identifier(target.schema ?? '')} RESTRICT;`
      case ObjectAction.RenameTable:
        if (tableIdentity(target.table).name === value) throw new Error('新名称与原名称相同')
        return `ALTER TABLE ${relation(target.table)} RENAME TO ${identifier(value)};`
      case ObjectAction.DropTable:
        return `DROP ${target.view ? 'VIEW' : 'TABLE'} ${relation(target.table)};`
      case ObjectAction.TruncateTable:
        return `TRUNCATE TABLE ${relation(target.table)};`
      default:
        throw new Error('该操作暂不支持')
    }
  }
}

export const createTableTemplate = (schema?: string) => `CREATE TABLE ${schema ? `${identifier(schema)}.` : ''}NEW_TABLE (\n  ID BIGINT NOT NULL PRIMARY KEY\n);`
