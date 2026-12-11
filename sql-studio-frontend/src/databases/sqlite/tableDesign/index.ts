import { identifier } from '../../postgresql/query/index.ts'
import { changedDefault, createDefinition, defaultClause, fieldChanges, loadedField, newField, readDDLIdentifier, tableDefinitions, textLiteral, validateType } from '../../tableDefinition/index.ts'
import { ObjectAction } from '../../typings/objectManagement/index.ts'
import type { FieldDefinition, TableDesignAdapter } from '../../typings/objectManagement/index.ts'

const types =
  /^(?:(?:UNSIGNED BIG INT|BIGINT|INTEGER|INT|SMALLINT|TINYINT|REAL|DOUBLE(?: PRECISION)?|FLOAT|NUMERIC|DECIMAL|BOOLEAN|DATE|DATETIME|TEXT|BLOB|CLOB|ANY)|(?:N?(?:VAR)?CHAR|CHARACTER(?: VARYING))\s*\(\s*\d+\s*\)|(?:NUMERIC|DECIMAL)\s*\(\s*\d+(?:\s*,\s*\d+)?\s*\))$/i
const expressions = /^(?:CURRENT_DATE|CURRENT_TIME|CURRENT_TIMESTAMP|[-+]?\d+(?:\.\d+)?|TRUE|FALSE)$/i
const staticExpressions = /^(?:[-+]?\d+(?:\.\d+)?|TRUE|FALSE)$/i

function definition(field: FieldDefinition, creating: boolean) {
  const type = validateType(field, types)
  if (field.comment) throw new Error('SQLite 不支持独立字段注释')
  if (!creating && !field.nullable && field.defaultMode === 'none') throw new Error('SQLite 新增非空字段需要非 NULL 默认值')
  if (field.autoIncrement && (!creating || !field.primary || type.toUpperCase() !== 'INTEGER' || field.defaultMode !== 'none')) {
    throw new Error('SQLite 自增字段必须是无默认值的 INTEGER 主键')
  }
  return `${identifier(field.name)} ${type}${field.autoIncrement ? ' PRIMARY KEY AUTOINCREMENT' : field.nullable ? '' : ' NOT NULL'}${defaultClause(field, textLiteral, creating ? expressions : staticExpressions)}`
}

export const tableDesign: TableDesignAdapter = {
  fieldTypes: ['INTEGER', 'TEXT', 'REAL', 'BLOB', 'NUMERIC', 'DECIMAL(10,2)', 'VARCHAR(255)', 'BOOLEAN', 'DATE', 'DATETIME', 'ANY'],
  canApply: (_action, target) => !target.view && !/^sqlite_/i.test(target.table),
  defaultField: () => newField('TEXT'),
  initialFields: () => [{ ...newField('INTEGER'), name: 'id', primary: true, nullable: false }],
  fields(columns, ddl) {
    const declarations = tableDefinitions(ddl ?? '').map(readDDLIdentifier)
    const virtual = /^\s*CREATE\s+VIRTUAL\s+TABLE\b/i.test(ddl ?? '')
    return columns.map((column) => ({
      ...loadedField(column),
      autoIncrement: column.key === 'PRI' && column.type.toUpperCase() === 'INTEGER' && /\bAUTOINCREMENT\s*$/i.test(declarations.find((entry) => entry?.name === column.name)?.remainder ?? ''),
      locked: virtual || /GENERATED|HIDDEN/i.test(column.extra)
    }))
  },
  canEditField(control, original, creating) {
    if (control === 'comment') return false
    if (control === 'primary' || control === 'autoIncrement') return Boolean(creating)
    return !original || control === 'name' || ((control === 'remove' || control === 'nullable') && !original.primary)
  },
  supportsParameter: (type, parameter) => (parameter === 'scale' ? /^(?:NUMERIC|DECIMAL)$/i : /^(?:N?(?:VAR)?CHAR|CHARACTER(?: VARYING)?|NUMERIC|DECIMAL)$/i).test(type),
  sql(action, target, values, original) {
    const { added, existing } = fieldChanges(values.fields, original, (name) => name.replace(/[A-Z]/g, (letter) => letter.toLowerCase()))
    const creating = action === ObjectAction.CreateTable
    const name = creating ? values.name : target.table
    if (!name.trim() || /^sqlite_/i.test(name) || /\p{Cc}/u.test(name)) throw new Error('SQLite 表名无效或使用了保留前缀')
    const table = `main.${identifier(name)}`
    if (creating) {
      const primary = added.filter((field) => field.primary)
      if (primary.length > 1 && primary.some((field) => field.autoIncrement)) throw new Error('SQLite 复合主键不支持自增')
      return createDefinition(
        table,
        added.map((field) => definition(field, true)),
        primary.filter((field) => !field.autoIncrement).map((field) => identifier(field.name))
      )
    }
    const prefix = `ALTER TABLE ${table}`
    const statements: string[] = []
    for (const { before, after } of existing) {
      const column = identifier(before.name)
      if (!after) {
        if (before.primary || before.locked) throw new Error('SQLite 主键或生成字段不能删除')
        statements.push(`${prefix} DROP COLUMN ${column};`)
        continue
      }
      if (before.type !== after.type || before.primary !== after.primary || before.autoIncrement !== after.autoIncrement || changedDefault(before, after) || before.comment !== after.comment) {
        throw new Error('SQLite 已有字段的类型、主键、自增和默认值由数据库保留')
      }
      if (before.nullable !== after.nullable) {
        if (before.primary || before.locked) throw new Error('特殊字段暂不支持修改或删除')
        statements.push(`${prefix} ALTER COLUMN ${column} ${after.nullable ? 'DROP' : 'SET'} NOT NULL;`)
      }
      if (before.name !== after.name) {
        if (before.locked) throw new Error('特殊字段暂不支持修改或删除')
        statements.push(`${prefix} RENAME COLUMN ${column} TO ${identifier(after.name)};`)
      }
    }
    for (const field of added) {
      if (field.primary) throw new Error('SQLite 已有表不能新增主键字段')
      statements.push(`${prefix} ADD COLUMN ${definition(field, false)};`)
    }
    return statements.length > 1 ? ['BEGIN;', ...statements, 'COMMIT;'].join('\n') : (statements[0] ?? '')
  },
  identity: (_target, name) => name,
  sameDefinition: (current, original) => current.trim() === original.trim()
}
