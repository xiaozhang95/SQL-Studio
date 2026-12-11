import type { Column } from '../../typings/database/index.ts'
import type { FieldDefinition } from '../typings/objectManagement/index.ts'

const lengthType =
  /^(?:N?(?:VAR)?CHAR|CHARACTER(?: VARYING)?|VARCHAR2|NVARCHAR2|(?:VAR)?BINARY|RAW|BIT(?: VARYING)?|BIGINT|INT(?:EGER)?|SMALLINT|MEDIUMINT|TINYINT|DATETIME2?|DATETIMEOFFSET|TIME(?:STAMP)?|FLOAT|DOUBLE(?: PRECISION)?|REAL|DEC(?:IMAL)?|NUMERIC|NUMBER)$/i
const scaledType = /^(?:DEC(?:IMAL)?|NUMERIC|NUMBER|FLOAT|DOUBLE(?: PRECISION)?|REAL)$/i
const typeSuffix = /\s+(?:WITH(?:OUT)? (?:LOCAL )?TIME ZONE|UNSIGNED(?: ZEROFILL)?|ZEROFILL)$/i
const typeParameter = /^(\d+|MAX|\*)(?: (?:CHAR|BYTE))?$/i
const typeWithParameters = /^(.+?)\s*\(\s*((?:\d+|MAX|\*)(?:\s+(?:CHAR|BYTE))?)(?:\s*,\s*(-?\d+))?\s*\)(.*)$/i

export function supportsTypeParameter(type: string, parameter: 'length' | 'scale') {
  return (parameter === 'scale' ? scaledType : lengthType).test(type.trim().replace(typeSuffix, ''))
}

export function splitFieldType(type: string): Pick<FieldDefinition, 'type' | 'length' | 'scale'> {
  const match = type.trim().match(typeWithParameters)
  if (!match) return { type }
  const base = (match[1].trim() + match[4]).trim()
  if (!supportsTypeParameter(base, 'length')) return { type }
  return { type: base, length: match[2].replace(/\s+/g, ' '), scale: match[3] }
}

export function joinedField(field: FieldDefinition, original?: FieldDefinition): FieldDefinition {
  const { length, scale, ...fieldWithoutParameters } = field
  const originalType = original && splitFieldType(original.type)
  if (original && originalType && field.type === originalType.type && (length ?? '') === (originalType.length ?? '') && (scale ?? '') === (originalType.scale ?? '')) {
    return { ...fieldWithoutParameters, type: original.type }
  }
  if (!length && !scale) return fieldWithoutParameters
  if (!length || !typeParameter.test(length) || (scale && !/^-?\d+$/.test(scale))) throw new Error('请输入有效的长度、精度和小数位')
  if (!supportsTypeParameter(field.type, 'length') || (scale && !supportsTypeParameter(field.type, 'scale'))) throw new Error('该字段类型不支持所填参数')
  const suffix = field.type.match(typeSuffix)?.[0] ?? ''
  const base = field.type.replace(typeSuffix, '').trim()
  return { ...fieldWithoutParameters, type: `${base}(${length}${scale ? ',' + scale : ''})${suffix}` }
}

export function newField(type: string): FieldDefinition {
  return { name: '', type, nullable: true, primary: false, autoIncrement: false, defaultMode: 'none', defaultValue: '', comment: '', extra: '' }
}

export function loadedField(column: Column): FieldDefinition {
  return {
    ...newField(column.type),
    name: column.name,
    originalName: column.name,
    nullable: column.nullable !== 'NO',
    primary: column.key === 'PRI',
    defaultMode: column.default == null ? 'none' : 'expression',
    defaultValue: column.default ?? '',
    comment: column.comment,
    extra: column.extra,
    collation: column.collation
  }
}

export function fieldChanges(fields: readonly FieldDefinition[], original: readonly FieldDefinition[], foldName: (name: string) => string = (name) => name.toLowerCase()) {
  if (fields.length === 0) throw new Error('表至少需要一个字段')
  const names = new Set<string>()
  const byOriginalName = new Map(original.map((field) => [field.name, field]))
  const match = new Map<string, FieldDefinition>()
  const added: FieldDefinition[] = []
  for (const field of fields) {
    const name = foldName(field.name)
    if (!field.name.trim() || /\p{Cc}/u.test(field.name)) throw new Error('字段名不能为空或包含控制字符')
    if (names.has(name)) throw new Error(`字段 ${field.name} 重复`)
    if (field.primary && field.nullable && !byOriginalName.get(field.originalName ?? '')?.nullable) throw new Error('主键字段不能允许 NULL')
    if (field.defaultMode === 'null' && !field.nullable) throw new Error('非空字段不能设置 NULL 默认值')
    names.add(name)
    if (!field.originalName) {
      added.push(field)
      continue
    }
    const before = byOriginalName.get(field.originalName)
    if (!before || match.has(before.name)) throw new Error('字段原始标识无效')
    if (field.name !== before.name && original.some((item) => item !== before && foldName(item.name) === name)) {
      throw new Error(`新字段名 ${field.name} 已存在，请分步重命名`)
    }
    match.set(before.name, field)
  }
  return { added, existing: original.map((before) => ({ before, after: match.get(before.name) })) }
}

export function defaultClause(field: FieldDefinition, literal: (value: string) => string, expressions: RegExp) {
  if (field.defaultMode === 'none') return ''
  if (field.defaultMode === 'null') return ' DEFAULT NULL'
  if (field.defaultMode === 'literal') return ` DEFAULT ${literal(field.defaultValue)}`
  const expression = field.defaultValue.trim()
  if (!expressions.test(expression)) throw new Error('默认表达式暂不支持')
  return ` DEFAULT ${expression}`
}

export const textLiteral = (value: string) => "'" + value.replaceAll("'", "''") + "'"

export const changedDefault = (before: FieldDefinition, after: FieldDefinition) =>
  before.defaultMode !== after.defaultMode || (['literal', 'expression'].includes(after.defaultMode) && before.defaultValue !== after.defaultValue)

export function validateType(field: FieldDefinition, supported: RegExp) {
  const type = field.type.trim()
  if (!supported.test(type)) throw new Error(`字段 ${field.name} 的类型暂不支持`)
  return type
}

export function createDefinition(table: string, columns: string[], primary: string[]) {
  const definitions = primary.length ? [...columns, `PRIMARY KEY (${primary.join(', ')})`] : columns
  return `CREATE TABLE ${table} (\n  ${definitions.join(',\n  ')}\n);`
}

export function singleAlteration(statements: string[]) {
  if (statements.length > 1) throw new Error('该数据库每次保存只支持一项表结构变更，请分次保存')
  return statements[0] ?? ''
}

export function tableDefinitions(ddl: string) {
  const definitions: string[] = []
  const tokens = /--[^\n]*|\/\*[\s\S]*?\*\/|'(?:''|[^'])*'|"(?:""|[^"])*"|`(?:``|[^`])*`|\[[^\]]*\]|[(),]/g
  let depth = 0
  let start = 0
  for (const { 0: token, index } of ddl.matchAll(tokens)) {
    if (token === '(') {
      if (depth++ === 0) start = index + 1
    } else if (depth === 1 && (token === ',' || token === ')')) {
      definitions.push(ddl.slice(start, index).trim())
      if (token === ')') break
      start = index + 1
    } else if (token === ')') depth--
  }
  return definitions
}

export function readDDLIdentifier(sql: string) {
  const match = /^\s*(?:"((?:""|[^"])*)"|`((?:``|[^`])*)`|\[([^\]]+)\]|([\p{L}_][\p{L}\p{N}_$#]*))/u.exec(sql)
  if (!match) return undefined
  const name = match[1]?.replaceAll('""', '"') ?? match[2]?.replaceAll('``', '`') ?? match[3] ?? match[4]
  return { name, remainder: sql.slice(match[0].length).trim() }
}
