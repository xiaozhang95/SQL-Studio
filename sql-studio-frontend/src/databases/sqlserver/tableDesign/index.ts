import { changedDefault, createDefinition, defaultClause, fieldChanges, loadedField, newField, textLiteral, validateType } from '../../tableDefinition/index.ts'
import { ObjectAction } from '../../typings/objectManagement/index.ts'
import type { FieldDefinition, TableDesignAdapter } from '../../typings/objectManagement/index.ts'
import { identifier, tableIdentity } from '../query/index.ts'

const types =
  /^(?:(?:BIGINT|(?:SMALL|TINY)?INT|BIT|MONEY|SMALLMONEY|REAL|DATE|SMALLDATETIME|DATETIME|UNIQUEIDENTIFIER|XML|SQL_VARIANT)|(?:N?(?:VAR)?CHAR|(?:VAR)?BINARY|DEC(?:IMAL)?|NUMERIC|FLOAT|TIME|DATETIME2|DATETIMEOFFSET)(?:\s*\(\s*(?:\d+|MAX)(?:\s*,\s*\d+)?\s*\))?)$/i
const expressions = /^(?:CURRENT_TIMESTAMP|(?:GETDATE|GETUTCDATE|SYSDATETIME|SYSUTCDATETIME|NEWID|NEWSEQUENTIALID)\(\)|[-+]?\d+(?:\.\d+)?)$/i
const unicode = (value: string) => 'N' + textLiteral(value)

function name(value: string) {
  if (!value.trim() || value.length > 128 || /\p{Cc}/u.test(value)) throw new Error('名称不能为空，最多 128 个字符，不能含控制字符')
  return identifier(value)
}

function definition(field: FieldDefinition) {
  const type = validateType(field, types)
  if (field.autoIncrement && (field.nullable || field.defaultMode !== 'none' || !/^(?:BIGINT|(?:SMALL|TINY)?INT|(?:DEC(?:IMAL)?|NUMERIC)\s*\(\s*\d+\s*(?:,\s*0\s*)?\))$/i.test(type))) {
    throw new Error('SQL Server 自增字段需要不允许 NULL 且无默认值的整数或零小数位数值类型')
  }
  return `${name(field.name)} ${type}${field.autoIncrement ? ' IDENTITY(1,1)' : ''} ${field.nullable ? 'NULL' : 'NOT NULL'}${defaultClause(field, unicode, expressions)}`
}

function atomic(statements: string[]) {
  if (!statements.length) return ''
  return ['SET XACT_ABORT ON;', 'BEGIN TRY', 'BEGIN TRANSACTION;', ...statements, 'COMMIT;', 'END TRY', 'BEGIN CATCH', 'IF @@TRANCOUNT > 0 ROLLBACK;', 'THROW;', 'END CATCH;'].join('\n')
}

function commentSQL(schema: string, table: string, field: FieldDefinition) {
  const args = `@name = N'MS_Description', @level0type = N'SCHEMA', @level0name = ${unicode(schema)}, @level1type = N'TABLE', @level1name = ${unicode(table)}, @level2type = N'COLUMN', @level2name = ${unicode(field.name)}`
  const qualified = `${name(schema)}.${name(table)}`
  const exists = `EXISTS (SELECT 1 FROM sys.extended_properties WHERE class = 1 AND major_id = OBJECT_ID(${unicode(qualified)}) AND minor_id = COLUMNPROPERTY(OBJECT_ID(${unicode(qualified)}), ${unicode(field.name)}, 'ColumnId') AND name = N'MS_Description')`
  if (!field.comment) return `IF ${exists} EXEC sys.sp_dropextendedproperty ${args};`
  const value = `@value = ${unicode(field.comment)}, ${args}`
  return `IF ${exists} EXEC sys.sp_updateextendedproperty ${value}; ELSE EXEC sys.sp_addextendedproperty ${value};`
}

function dropDefault(table: string, column: string, index: number) {
  const variable = `@defaultName${index}`
  const statement = `@dropDefaultSQL${index}`
  return [
    `DECLARE ${variable} sysname;`,
    `SELECT ${variable} = name FROM sys.default_constraints WHERE parent_object_id = OBJECT_ID(${unicode(table)}) AND parent_column_id = COLUMNPROPERTY(OBJECT_ID(${unicode(table)}), ${unicode(column)}, 'ColumnId');`,
    `DECLARE ${statement} nvarchar(max) = ${unicode(`ALTER TABLE ${table} DROP CONSTRAINT `)} + QUOTENAME(${variable});`,
    `IF ${variable} IS NOT NULL EXEC sys.sp_executesql ${statement};`
  ]
}

export const tableDesign: TableDesignAdapter = {
  fieldTypes: [
    'BIGINT',
    'INT',
    'SMALLINT',
    'BIT',
    'NVARCHAR(255)',
    'VARCHAR(MAX)',
    'CHAR(1)',
    'DECIMAL(18,2)',
    'FLOAT',
    'DATE',
    'DATETIME2(7)',
    'DATETIMEOFFSET(7)',
    'TIME(7)',
    'VARBINARY(MAX)',
    'UNIQUEIDENTIFIER'
  ],
  defaultField: () => newField('NVARCHAR(255)'),
  initialFields: () => [{ ...newField('BIGINT'), name: 'id', nullable: false, primary: true }],
  autoIncrementRequiresPrimary: false,
  fields: (columns) =>
    columns.map((column) => ({
      ...loadedField(column),
      autoIncrement: /^IDENTITY/i.test(column.extra),
      locked: /COMPUTED|GENERATED/i.test(column.extra) || /^(?:rowversion|timestamp)$/i.test(column.type)
    })),
  canEditField(control, original, creating) {
    if (control === 'primary') return Boolean(creating)
    if (!original) return true
    if (control === 'autoIncrement') return false
    if (control === 'remove') return !original.primary
    if (control === 'nullable') return !original.primary && !original.autoIncrement && types.test(original.type)
    if (control === 'type') return !original.autoIncrement && types.test(original.type)
    if (control === 'defaultMode' || control === 'defaultValue') return !original.autoIncrement
    return true
  },
  supportsParameter: (type, parameter) =>
    (parameter === 'scale' ? /^(?:DEC(?:IMAL)?|NUMERIC)$/i : /^(?:N?(?:VAR)?CHAR|(?:VAR)?BINARY|DEC(?:IMAL)?|NUMERIC|FLOAT|TIME|DATETIME2|DATETIMEOFFSET)$/i).test(type),
  sql(action, target, values, original) {
    const { added, existing } = fieldChanges(values.fields, original, (name) => name)
    if (action === ObjectAction.CreateTable) {
      const schema = target.schema ?? 'dbo'
      const table = `${name(schema)}.${name(values.name)}`
      if (added.filter((field) => field.autoIncrement).length > 1) throw new Error('每张表只能有一个自增字段')
      const create = createDefinition(
        table,
        added.map(definition),
        added.filter((field) => field.primary).map((field) => name(field.name))
      )
      const comments = added.filter((field) => field.comment).map((field) => commentSQL(schema, values.name, field))
      return comments.length ? atomic([create, ...comments]) : create
    }
    const identity = tableIdentity(target.table)
    const table = `${name(identity.schema)}.${name(identity.name)}`
    const prefix = `ALTER TABLE ${table}`
    const statements: string[] = []
    for (const [index, { before, after }] of existing.entries()) {
      if (!after) {
        if (before.locked || before.primary) throw new Error('特殊字段暂不支持修改或删除')
        statements.push(...dropDefault(table, before.name, index), `${prefix} DROP COLUMN ${name(before.name)};`)
        continue
      }
      if (before.primary !== after.primary || before.autoIncrement !== after.autoIncrement) throw new Error('已有字段的主键或自增属性由数据库保留')
      const first = statements.length
      const column = name(before.name)
      const defaultChanged = changedDefault(before, after)
      if (defaultChanged) {
        if (before.autoIncrement) throw new Error('自增字段不能设置默认值')
        statements.push(...dropDefault(table, before.name, index))
      }
      if (before.type !== after.type || before.nullable !== after.nullable) {
        if (!tableDesign.canEditField?.('type', before) || (before.nullable !== after.nullable && !tableDesign.canEditField?.('nullable', before)))
          throw new Error('该字段的类型或可空属性由数据库保留')
        const newType = validateType(after, types)
        const collation = before.collation && /^[a-z0-9_]+$/i.test(before.collation) && /^N?(?:VAR)?CHAR\b/i.test(newType) ? ` COLLATE ${before.collation}` : ''
        statements.push(`${prefix} ALTER COLUMN ${column} ${newType}${collation} ${after.nullable ? 'NULL' : 'NOT NULL'};`)
      }
      if (defaultChanged) {
        const value = defaultClause(after, unicode, expressions)
        if (value) statements.push(`${prefix} ADD${value} FOR ${column};`)
      }
      if (before.comment !== after.comment) statements.push(commentSQL(identity.schema, identity.name, { ...after, name: before.name }))
      if (before.name !== after.name) {
        statements.push(`EXEC sys.sp_rename @objname = ${unicode(`${table}.${column}`)}, @newname = ${unicode(after.name)}, @objtype = N'COLUMN';`)
      }
      if (before.locked && first !== statements.length) throw new Error('特殊字段暂不支持修改或删除')
    }
    if (added.some((field) => field.primary)) throw new Error('已有字段的主键或自增属性由数据库保留')
    if (values.fields.filter((field) => field.autoIncrement).length > 1) throw new Error('每张表只能有一个自增字段')
    for (const field of added) {
      statements.push(`${prefix} ADD ${definition(field)};`)
      if (field.comment) statements.push(commentSQL(identity.schema, identity.name, field))
    }
    return atomic(statements)
  },
  identity: (target, value) => `${name(target.schema ?? 'dbo')}.${name(value)}`,
  sameDefinition: (current, original) => current.trim() === original.trim()
}
