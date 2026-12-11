import { identifier, relation } from '../../oracle/query/index.ts'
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

const types =
  /^(?:CHAR|VARCHAR2?|NCHAR|NVARCHAR2?|INT(?:EGER)?|BIGINT|SMALLINT|TINYINT|BIT|NUMBER|NUMERIC|DEC(?:IMAL)?|FLOAT|DOUBLE(?: PRECISION)?|REAL|DATE|TIME(?:STAMP)?|DATETIME|BLOB|CLOB|TEXT|(?:VAR)?BINARY)(?:\s*\(\s*\d+(?:\s*,\s*-?\d+)?\s*\))?(?:\s+WITH(?: LOCAL)? TIME ZONE)?$/i
const expressions = /^(?:CURRENT_(?:DATE|TIME|TIMESTAMP)|SYSDATE|SYSTIMESTAMP|[-+]?\d+(?:\.\d+)?)$/i

function definition(field: FieldDefinition) {
  const type = validateType(field, types)
  if (field.autoIncrement && (!/^(?:INT(?:EGER)?|BIGINT)$/i.test(type) || field.defaultMode !== 'none')) throw new Error('达梦自增字段需要 INT 或 BIGINT 且不能设置默认值')
  const modifier = field.autoIncrement ? ' IDENTITY(1,1)' : defaultClause(field, textLiteral, expressions)
  return `${identifier(field.name)} ${type}${modifier}${field.nullable ? '' : ' NOT NULL'}${field.comment ? ' COMMENT ' + textLiteral(field.comment) : ''}`
}

function scopedName(schema: string | undefined, name: string) {
  if (!schema || !name.trim() || /\p{Cc}/u.test(name)) throw new Error('请选择 Schema 并填写有效的表名')
  return `${identifier(schema)}.${identifier(name)}`
}

export const tableDesign: TableDesignAdapter = {
  fieldTypes: ['BIGINT', 'INT', 'VARCHAR(255)', 'CHAR(1)', 'NUMBER(10,2)', 'DECIMAL(10,2)', 'BIT', 'DATE', 'TIMESTAMP(6)', 'DATETIME', 'BLOB', 'CLOB'],
  defaultField: () => newField('VARCHAR(255)'),
  initialFields: () => [{ ...newField('BIGINT'), name: 'ID', nullable: false, primary: true }],
  fields(columns, ddl) {
    const definitions = tableDefinitions(ddl ?? '').map(readDDLIdentifier)
    return columns.map((column) => {
      const declaration = definitions.find((item) => item?.name === column.name)?.remainder
      const options = (declaration ?? '').replace(/'(?:''|[^'])*'/g, '')
      const autoIncrement = /\b(?:IDENTITY|AUTO_INCREMENT)\b/i.test(options)
      return { ...loadedField(column), autoIncrement, locked: declaration === undefined || autoIncrement || /\b(?:AS\s*\(|GENERATED\b|VIRTUAL\b)/i.test(options) }
    })
  },
  autoIncrementRequiresPrimary: false,
  canEditField: (control, original, creating) => (control === 'primary' || control === 'autoIncrement' ? Boolean(creating) : (control !== 'nullable' && control !== 'remove') || !original?.primary),
  supportsParameter: (type, parameter) =>
    (parameter === 'scale' ? /^(?:NUMBER|NUMERIC|DEC(?:IMAL)?)$/i : /^(?:N?(?:VAR)?CHAR2?|(?:VAR)?BINARY|NUMBER|NUMERIC|DEC(?:IMAL)?|FLOAT|TIME|TIMESTAMP(?: WITH (?:LOCAL )?TIME ZONE)?)$/i).test(
      type
    ),
  sql(action, target, values, original) {
    const { added, existing } = fieldChanges(values.fields, original, (name) => name)
    if (action === ObjectAction.CreateTable) {
      return createDefinition(
        scopedName(target.schema, values.name),
        added.map(definition),
        added.filter((field) => field.primary).map((field) => identifier(field.name))
      )
    }
    const table = relation(target.table)
    const prefix = `ALTER TABLE ${table}`
    const statements: string[] = []
    const modifications: string[] = []
    for (const { before, after } of existing) {
      const column = identifier(before.name)
      if (!after) {
        if (before.locked || before.primary) throw new Error('特殊字段暂不支持修改或删除')
        statements.push(`${prefix} DROP COLUMN ${column};`)
        continue
      }
      if (before.primary !== after.primary || before.autoIncrement !== after.autoIncrement) throw new Error('已有字段的主键或自增属性由数据库保留')
      const first = statements.length
      const changes = [column]
      if (before.name !== after.name) statements.push(`${prefix} ALTER COLUMN ${column} RENAME TO ${identifier(after.name)};`)
      if (before.type !== after.type) changes.push(validateType(after, types))
      if (changedDefault(before, after)) {
        const value = defaultClause(after, textLiteral, expressions).trimStart()
        if (value) changes.push(value)
        else statements.push(`${prefix} ALTER COLUMN ${column} DROP DEFAULT;`)
      }
      if (before.nullable !== after.nullable) changes.push(after.nullable ? 'NULL' : 'NOT NULL')
      if (before.comment !== after.comment) statements.push(`COMMENT ON COLUMN ${table}.${column} IS ${after.comment ? textLiteral(after.comment) : 'NULL'};`)
      if (before.locked && (first !== statements.length || changes.length > 1)) throw new Error('特殊字段暂不支持修改或删除')
      if (changes.length > 1) modifications.push(changes.join(' '))
    }
    if (modifications.length) statements.push(`${prefix} MODIFY (${modifications.join(', ')});`)
    if (added.some((field) => field.primary || field.autoIncrement)) throw new Error('已有字段的主键或自增属性由数据库保留')
    if (added.length) statements.push(`${prefix} ADD (${added.map(definition).join(', ')});`)
    return singleAlteration(statements)
  },
  identity: (target, name) => scopedName(target.schema, name),
  sameDefinition: (current, original) => current.trim() === original.trim()
}
