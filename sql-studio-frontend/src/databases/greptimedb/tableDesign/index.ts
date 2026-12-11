import {
  changedDefault,
  createDefinition,
  defaultClause,
  fieldChanges,
  loadedField,
  newField,
  readDDLIdentifier,
  singleAlteration,
  tableDefinitions,
  textLiteral,
  validateType
} from '../../tableDefinition/index.ts'
import { ObjectAction } from '../../typings/objectManagement/index.ts'
import type { FieldDefinition, TableDesignAdapter } from '../../typings/objectManagement/index.ts'

const timestamp = /^(?:TIMESTAMP(?:_(?:S|MS|US|NS|SECOND|MILLISECOND|MICROSECOND|NANOSECOND))?|TIMESTAMP\s*\(\s*(?:0|3|6|9)\s*\))$/i
const types =
  /^(?:(?:TINYINT|SMALLINT|INT(?:EGER)?|BIGINT)(?: UNSIGNED)?|STRING|TEXT|VARCHAR(?:\s*\(\s*\d+\s*\))?|FLOAT|DOUBLE|BOOLEAN|BINARY|DATE|DATETIME|JSON|DECIMAL(?:\s*\(\s*\d+\s*,\s*\d+\s*\))?)$/i
const numeric = /^[-+]?\d+(?:\.\d+)?(?:e[-+]?\d+)?$/i
const expressions = /^(?:CURRENT_TIMESTAMP(?:\(\))?|NOW\(\)|[-+]?\d+(?:\.\d+)?|TRUE|FALSE)$/i

function columnType(field: FieldDefinition) {
  return timestamp.test(field.type.trim()) ? field.type.trim() : validateType(field, types)
}

function timeIndexName(definitions: string[]) {
  for (const definition of definitions) {
    const constraint = /^TIME\s+INDEX\s*\(/i.exec(definition)
    if (constraint) return readDDLIdentifier(definition.slice(constraint[0].length))?.name
    const column = readDDLIdentifier(definition)
    if (column && /\bTIME\s+INDEX\b/i.test(column.remainder.replace(/'(?:''|[^'])*'/g, ''))) return column.name
  }
}

function primaryKeys(definitions: string[]) {
  const keys = new Set<string>()
  for (const definition of definitions) {
    if (/^PRIMARY\s+KEY\s*\(/i.test(definition)) {
      for (const item of tableDefinitions(definition)) {
        const column = readDDLIdentifier(item)
        if (column) keys.add(column.name)
      }
    } else {
      const column = readDDLIdentifier(definition)
      if (column && /\bPRIMARY\s+KEY\b/i.test(column.remainder.replace(/'(?:''|[^'])*'/g, ''))) keys.add(column.name)
    }
  }
  return keys
}

function defaultSQL(field: FieldDefinition) {
  return defaultClause(
    field,
    (value) => {
      const type = field.type.trim()
      const input = value.trim()
      if (/^(?:(?:TINY|SMALL|BIG)?INT(?:EGER)?|FLOAT|DOUBLE|DECIMAL)\b/i.test(type)) {
        if (!numeric.test(input)) throw new Error('数值字段的默认值必须是数字')
        return input
      }
      if (/^BOOLEAN$/i.test(type)) {
        if (!/^(?:TRUE|FALSE)$/i.test(input)) throw new Error('布尔字段的默认值必须是 TRUE 或 FALSE')
        return input
      }
      return textLiteral(value)
    },
    expressions
  )
}

export function greptimeTableDesign(identifier: (name: string) => string): TableDesignAdapter {
  function definition(field: FieldDefinition) {
    return `${identifier(field.name)} ${columnType(field)}${field.nullable ? '' : ' NOT NULL'}${defaultSQL(field)}${field.comment ? ' COMMENT ' + textLiteral(field.comment) : ''}`
  }

  return {
    fieldTypes: ['TIMESTAMP(3)', 'STRING', 'INT', 'BIGINT', 'BIGINT UNSIGNED', 'DOUBLE', 'FLOAT', 'DECIMAL(10,2)', 'BOOLEAN', 'BINARY', 'DATE'],
    timeIndex: true,
    canApply: (_action, target) => !target.view && target.database.toLowerCase() !== 'information_schema',
    defaultField: () => newField('DOUBLE'),
    initialFields: () => [
      { ...newField('TIMESTAMP(3)'), name: 'ts', nullable: false, timeIndex: true },
      { ...newField('DOUBLE'), name: 'value' }
    ],
    fields(columns, ddl) {
      const definitions = tableDefinitions(ddl ?? '')
      const index = timeIndexName(definitions) ?? columns.find((column) => /TIME\s+INDEX/i.test(column.extra))?.name
      const keys = primaryKeys(definitions)
      return columns.map((column) => {
        const field = loadedField(column)
        const timeIndex = column.name === index
        const primary = !timeIndex && (field.primary || keys.has(column.name))
        return { ...field, primary, timeIndex, locked: primary || timeIndex || !index }
      })
    },
    canEditField(control, original, creating) {
      if (control === 'timeIndex' || control === 'primary') return Boolean(creating)
      if (!original) return true
      return (control === 'type' && original.nullable) || control === 'defaultMode' || control === 'defaultValue' || control === 'remove'
    },
    supportsParameter: (type, parameter) => (parameter === 'scale' ? /^DECIMAL$/i : /^(?:TIMESTAMP|VARCHAR|DECIMAL)$/i).test(type),
    sql(action, target, values, original) {
      if (target.database.toLowerCase() === 'information_schema') throw new Error('该操作暂不支持')
      const { added, existing } = fieldChanges(values.fields, original)
      const name = action === ObjectAction.CreateTable ? values.name : target.table
      if (!name.trim() || /\p{Cc}/u.test(name)) throw new Error('表名不能为空或包含控制字符')
      const table = identifier(name)
      if (action === ObjectAction.CreateTable) {
        const indexes = added.filter((field) => field.timeIndex)
        const first = indexes[0]
        if (indexes.length !== 1 || first.nullable || first.primary || !timestamp.test(first.type.trim())) {
          throw new Error('GreptimeDB 需要一个不允许 NULL 的 TIMESTAMP 时间索引，且该字段不能同时是主键')
        }
        const columns = [...added.map(definition), `TIME INDEX (${identifier(first.name)})`]
        return createDefinition(
          table,
          columns,
          added.filter((field) => field.primary).map((field) => identifier(field.name))
        )
      }
      const prefix = `ALTER TABLE ${table}`
      const statements: string[] = []
      for (const { before, after } of existing) {
        const column = identifier(before.name)
        if (!after) {
          if (before.locked) throw new Error('特殊字段暂不支持修改或删除')
          statements.push(`${prefix} DROP COLUMN ${column};`)
          continue
        }
        if (
          before.name !== after.name ||
          before.nullable !== after.nullable ||
          before.primary !== after.primary ||
          Boolean(before.timeIndex) !== Boolean(after.timeIndex) ||
          before.comment !== after.comment
        ) {
          throw new Error('该字段属性由数据库保留')
        }
        if (before.type !== after.type) {
          if (before.locked || !before.nullable) throw new Error('该字段属性由数据库保留')
          statements.push(`${prefix} MODIFY COLUMN ${column} ${columnType(after)};`)
        }
        if (changedDefault(before, after)) {
          if (before.locked) throw new Error('该字段属性由数据库保留')
          const value = defaultSQL(after)
          statements.push(`${prefix} MODIFY COLUMN ${column}${value ? ' SET' + value : ' DROP DEFAULT'};`)
        }
      }
      if (added.some((field) => field.primary || field.timeIndex)) throw new Error('已有表的主键或时间索引由数据库保留')
      if (added.length) statements.push(`${prefix} ${added.map((field) => 'ADD COLUMN ' + definition(field)).join(', ')};`)
      return singleAlteration(statements)
    },
    identity: (_target, name) => name,
    sameDefinition: (current, original) => current.trim() === original.trim()
  }
}
