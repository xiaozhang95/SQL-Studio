import { ObjectAction } from '../../typings/objectManagement/index.ts'
import type { ObjectAction as Action, ObjectTarget } from '../../typings/objectManagement/index.ts'

function canApply(action: Action, target: ObjectTarget) {
  const database = target.database.toLowerCase()
  if (action === ObjectAction.DropDatabase) return database !== 'public' && database !== 'information_schema'
  if (target.table && database === 'information_schema') return false
  return !target.view || action === ObjectAction.DropTable
}

export function objectManagement(identifier: (value: string) => string) {
  return {
    createTableTemplate: () => `CREATE TABLE ${identifier('new_table')} (\n  ${identifier('ts')} TIMESTAMP NOT NULL TIME INDEX,\n  ${identifier('value')} DOUBLE\n);`,
    simpleObjects: {
      actions: [ObjectAction.CreateDatabase, ObjectAction.DropDatabase, ObjectAction.DropTable, ObjectAction.TruncateTable, ObjectAction.RenameTable],
      canApply,
      initialName: (action: Action, target: ObjectTarget) => (action === ObjectAction.RenameTable ? target.table : ''),
      resultName: (_action: Action, _target: ObjectTarget, value: string) => value,
      sql(action: Action, target: ObjectTarget, value: string) {
        if (!canApply(action, target)) throw new Error('该操作暂不支持')
        switch (action) {
          case ObjectAction.CreateDatabase:
            return `CREATE DATABASE ${identifier(value)};`
          case ObjectAction.DropDatabase:
            return `DROP DATABASE ${identifier(target.database)};`
          case ObjectAction.DropTable:
            return `DROP ${target.view ? 'VIEW' : 'TABLE'} ${identifier(target.table)};`
          case ObjectAction.TruncateTable:
            return `TRUNCATE TABLE ${identifier(target.table)};`
          case ObjectAction.RenameTable:
            if (target.table === value) throw new Error('新名称与原名称相同')
            return `ALTER TABLE ${identifier(target.table)} RENAME ${identifier(value)};`
          default:
            throw new Error('该操作暂不支持')
        }
      }
    }
  }
}
