import { ObjectAction } from '../../typings/objectManagement/index.ts'
import type { ObjectAction as Action, ObjectTarget } from '../../typings/objectManagement/index.ts'
import { identifier, tableIdentity } from '../query/index.ts'

const systemDatabases = new Set(['master', 'tempdb', 'model', 'msdb'])
const builtInSchemas = new Set(['dbo', 'guest', 'sys', 'information_schema'])
const maxNameLength = 128

function checkedName(value: string) {
  if (!value.trim() || value.length > maxNameLength || /\p{Cc}/u.test(value)) throw new Error('名称不能为空，最多 128 个字符，不能含控制字符')
  return value
}

const name = (value: string) => identifier(checkedName(value))
const literal = (value: string) => `N'${value.replaceAll("'", "''")}'`

function relation(target: ObjectTarget) {
  const table = tableIdentity(target.table)
  return `${identifier(table.schema)}.${identifier(table.name)}`
}

function canApply(action: Action, target: ObjectTarget) {
  if (action === ObjectAction.EditDatabase || action === ObjectAction.DropDatabase) return !systemDatabases.has(target.database.toLowerCase())
  if (action === ObjectAction.DropSchema) return Boolean(target.schema && !builtInSchemas.has(target.schema.toLowerCase()))
  if (action === ObjectAction.TruncateTable || action === ObjectAction.RenameTable) return !target.view
  return true
}

export const simpleObjects = {
  actions: [
    ObjectAction.CreateDatabase,
    ObjectAction.EditDatabase,
    ObjectAction.DropDatabase,
    ObjectAction.CreateSchema,
    ObjectAction.DropSchema,
    ObjectAction.DropTable,
    ObjectAction.TruncateTable,
    ObjectAction.RenameTable
  ],
  maxNameLength,
  canApply,
  initialName(action: Action, target: ObjectTarget) {
    if (action === ObjectAction.EditDatabase) return target.database
    return action === ObjectAction.RenameTable ? tableIdentity(target.table).name : ''
  },
  resultName: (action: Action, target: ObjectTarget, value: string) => (action === ObjectAction.RenameTable ? `${identifier(tableIdentity(target.table).schema)}.${name(value)}` : value),
  sql(action: Action, target: ObjectTarget, value: string) {
    if (!canApply(action, target)) throw new Error('该操作暂不支持')
    switch (action) {
      case ObjectAction.CreateDatabase:
        return `CREATE DATABASE ${name(value)};`
      case ObjectAction.EditDatabase:
        if (target.database === value) throw new Error('新名称与原名称相同')
        return `ALTER DATABASE ${name(target.database)} MODIFY NAME = ${name(value)};`
      case ObjectAction.DropDatabase:
        return `DROP DATABASE ${name(target.database)};`
      case ObjectAction.CreateSchema:
        return `CREATE SCHEMA ${name(value)};`
      case ObjectAction.DropSchema:
        return `DROP SCHEMA ${name(target.schema ?? '')};`
      case ObjectAction.DropTable:
        return `DROP ${target.view ? 'VIEW' : 'TABLE'} ${relation(target)};`
      case ObjectAction.TruncateTable:
        return `TRUNCATE TABLE ${relation(target)};`
      case ObjectAction.RenameTable:
        if (tableIdentity(target.table).name === value) throw new Error('新名称与原名称相同')
        return `EXEC sys.sp_rename @objname = ${literal(relation(target))}, @newname = ${literal(checkedName(value))}, @objtype = N'OBJECT';`
      default:
        throw new Error('该操作暂不支持')
    }
  }
}

export const createTableTemplate = (schema = 'dbo') => `CREATE TABLE ${identifier(schema)}.[new_table] (\n  [id] int NOT NULL PRIMARY KEY\n);`
