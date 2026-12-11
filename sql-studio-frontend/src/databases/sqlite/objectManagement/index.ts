import { identifier } from '../../postgresql/query/index.ts'
import { ObjectAction } from '../../typings/objectManagement/index.ts'
import type { ObjectAction as Action, ObjectTarget } from '../../typings/objectManagement/index.ts'

const scopedName = (name: string) => `main.${identifier(name)}`

function canApply(action: Action, target: ObjectTarget) {
  return !/^sqlite_/i.test(target.table) && (!target.view || action === ObjectAction.DropTable)
}

export const simpleObjects = {
  actions: [ObjectAction.DropTable, ObjectAction.TruncateTable, ObjectAction.RenameTable],
  canApply,
  initialName: (action: Action, target: ObjectTarget) => (action === ObjectAction.RenameTable ? target.table : ''),
  resultName: (_action: Action, _target: ObjectTarget, value: string) => value,
  sql(action: Action, target: ObjectTarget, value: string) {
    if (!canApply(action, target)) throw new Error('该操作暂不支持')
    switch (action) {
      case ObjectAction.DropTable:
        return `DROP ${target.view ? 'VIEW' : 'TABLE'} ${scopedName(target.table)};`
      case ObjectAction.TruncateTable:
        return `DELETE FROM ${scopedName(target.table)};`
      case ObjectAction.RenameTable:
        if (target.table === value) throw new Error('新名称与原名称相同')
        return `ALTER TABLE ${scopedName(target.table)} RENAME TO ${identifier(value)};`
      default:
        throw new Error('该操作暂不支持')
    }
  }
}

export const createTableTemplate = () => `CREATE TABLE ${scopedName('new_table')} (\n  "id" INTEGER PRIMARY KEY\n);`
