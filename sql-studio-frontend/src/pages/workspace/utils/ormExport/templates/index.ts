import type { SQLDatabaseType } from '@/databases/typings/index.ts'
import type { Column } from '@/typings/database/index.ts'

import { literal } from '../names/index.ts'

export type OrmField = {
  column: Column
  property: string
  type: string
  nullable: boolean
  identity: boolean
  generated: boolean
}
export type OrmModel = { name: string; table: string; schema: string; columns: OrmField[]; keys: OrmField[]; readOnly: boolean; engine: SQLDatabaseType }
export type SourceFile = { path: string; text: string }

function quote(engine: SQLDatabaseType, name: string) {
  if (engine === 'mysql' || engine === 'mariadb' || engine === 'greptimedb') return '`' + name.replaceAll('`', '``') + '`'
  if (engine === 'sqlserver') return '[' + name.replaceAll(']', ']]') + ']'
  return '"' + name.replaceAll('"', '""') + '"'
}

function commentLines(comment: string) {
  // 保留制表符和换行分隔符，其余控制字符不写入生成的源码。
  const clean = comment.replace(/(?![\t\r\n\u0085])[\p{Cc}\ufeff]/gu, '').trim()
  return clean ? clean.split(/\r\n|[\n\r\u0085\u2028\u2029]/).map((line) => line.trimEnd()) : []
}

function xmlText(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

function javaDoc(comment: string) {
  const lines = commentLines(comment)
  if (!lines.length) return []
  return [
    '    /**',
    ...lines.map((line) =>
      (
        '     * ' +
        xmlText(line)
          .replaceAll('\\', '&#92;')
          .replaceAll('*/', '*&#47;')
          .replaceAll('{@', '&#123;@')
          .replace(/^(\s*)@/, '$1&#64;')
      ).trimEnd()
    ),
    '     */'
  ]
}

const javaJdbcTypes: Readonly<Record<string, string>> = {
  Boolean: 'BOOLEAN',
  Byte: 'TINYINT',
  Short: 'SMALLINT',
  Integer: 'INTEGER',
  Long: 'BIGINT',
  Float: 'REAL',
  Double: 'DOUBLE',
  BigInteger: 'DECIMAL',
  BigDecimal: 'DECIMAL',
  String: 'VARCHAR',
  'byte[]': 'VARBINARY',
  LocalDate: 'DATE',
  LocalTime: 'TIME',
  LocalDateTime: 'TIMESTAMP',
  OffsetDateTime: 'TIMESTAMP_WITH_TIMEZONE',
  UUID: 'OTHER'
}

function javaParameter({ property, nullable, type }: OrmField) {
  const jdbcType = nullable ? javaJdbcTypes[type] : undefined
  return `#{row.${property}${jdbcType ? ',jdbcType=' + jdbcType : ''}}`
}

function javaDefaultInsert(model: OrmModel, sql: string) {
  if (model.engine === 'mysql' || model.engine === 'mariadb') return sql + ' () VALUES ()'
  if (model.engine === 'oracle') return sql + ' (' + quote(model.engine, model.keys[0].column.name) + ') VALUES (DEFAULT)'
  return sql + ' DEFAULT VALUES'
}

function javaInsert(model: OrmModel, sqlTable: string, columns: OrmField[]) {
  const sql = 'INSERT INTO ' + sqlTable
  if (!columns.length) return [`    @Insert(${literal(javaDefaultInsert(model, sql))})`]
  const required = columns.filter((field) => field.column.default === null)
  const defaultable = columns.filter((field) => !required.includes(field))
  const name = (field: OrmField) => quote(model.engine, field.column.name)
  if (!defaultable.length) return [`    @Insert(${literal(sql + ' (' + columns.map(name).join(', ') + ') VALUES (' + columns.map(javaParameter).join(', ') + ')')})`]

  const list = (prefix: string, value: (field: OrmField) => string) => [
    `<trim prefix="${prefix}" suffix=")" suffixOverrides=",">`,
    ...columns.map((field) => {
      const item = xmlText(value(field)) + ','
      return defaultable.includes(field) ? `    <if test="row.${field.property} != null">${item}</if>` : '    ' + item
    }),
    '</trim>'
  ]
  const insert = [xmlText(sql), ...list('(', name), ...list('VALUES (', javaParameter)]
  const body = required.length
    ? insert
    : [
        '<choose>',
        '<when test="' + defaultable.map(({ property }) => `row.${property} != null`).join(' or ') + '">',
        ...insert,
        '</when>',
        '<otherwise>' + xmlText(javaDefaultInsert(model, sql)) + '</otherwise>',
        '</choose>'
      ]
  return ['    @Insert({', ...['<script>', ...body, '</script>'].map((line, index, lines) => `        ${literal(line)}${index < lines.length - 1 ? ',' : ''}`), '    })']
}

function javaCompositeMethods(model: OrmModel, sqlTable: string, select: string) {
  const { name, keys, columns, engine } = model
  const insert = columns.filter((field) => !field.generated && !field.identity)
  const nonKey = insert.filter((field) => !keys.includes(field))
  // Junction tables can change a key using the separately supplied original key values.
  const update = nonKey.length ? nonKey : insert
  const parameters = keys.map(({ type, property }, index) => `@Param("key${index}") ${type} ${property}Key`).join(', ')
  const where = ' WHERE ' + keys.map(({ column }, index) => quote(engine, column.name) + ` = #{key${index}}`).join(' AND ')
  const values = update.map((field) => quote(engine, field.column.name) + ' = ' + javaParameter(field)).join(', ')
  const generatedKeys = keys.filter((field) => field.identity)
  const generatedValues = generatedKeys.length
    ? [
        `    @Options(useGeneratedKeys = true, keyProperty = ${literal(generatedKeys.map(({ property }) => 'row.' + property).join(','))}, keyColumn = ${literal(generatedKeys.map(({ column }) => column.name).join(','))})`
      ]
    : []
  return {
    imports: ['Delete', 'Insert', 'Param', 'ResultMap', ...(update.length ? ['Update'] : []), ...(generatedValues.length ? ['Options'] : [])],
    lines: [
      '',
      ...javaInsert(model, sqlTable, insert),
      ...generatedValues,
      `    int insert(@Param("row") ${name} row);`,
      '',
      `    @Select(${literal(select + where)})`,
      '    @ResultMap("rowMap")',
      `    ${name} findByKey(${parameters});`,
      ...(update.length ? ['', `    @Update(${literal('UPDATE ' + sqlTable + ' SET ' + values + where)})`, `    int updateByKey(@Param("row") ${name} row, ${parameters});`] : []),
      '',
      `    @Delete(${literal('DELETE FROM ' + sqlTable + where)})`,
      `    int deleteByKey(${parameters});`
    ]
  }
}

export function mybatisFiles(model: OrmModel, packageName: string): SourceFile[] {
  const { name, schema, table, keys, columns, engine } = model
  const path = 'src/main/java/' + packageName.replaceAll('.', '/')
  const baseMapper = !model.readOnly && keys.length === 1
  const imports = new Set<string>()
  const members: string[] = []
  const tableName = quote(engine, table)
  const sqlTable = schema ? quote(engine, schema) + '.' + tableName : tableName
  if (baseMapper) imports.add('com.baomidou.mybatisplus.annotation.TableName')
  for (const { column, property, type, generated, identity } of columns) {
    if (/^(Local|Offset)/.test(type)) imports.add('java.time.' + type)
    if (/^Big/.test(type)) imports.add('java.math.' + type)
    if (type === 'UUID') imports.add('java.util.UUID')
    const columnName = literal(quote(engine, column.name))
    const declaration = javaDoc(column.comment)
    if (baseMapper) {
      if (keys[0]?.column === column) {
        imports.add('com.baomidou.mybatisplus.annotation.TableId')
        imports.add('com.baomidou.mybatisplus.annotation.IdType')
        declaration.push(`    @TableId(value = ${columnName}, type = IdType.${identity ? 'AUTO' : 'INPUT'})`)
      } else {
        imports.add('com.baomidou.mybatisplus.annotation.TableField')
        if (generated || identity) {
          imports.add('com.baomidou.mybatisplus.annotation.FieldStrategy')
          declaration.push(`    @TableField(value = ${columnName}, insertStrategy = FieldStrategy.NEVER, updateStrategy = FieldStrategy.NEVER)`)
        } else declaration.push(`    @TableField(${columnName})`)
      }
    }
    declaration.push(`    private ${type} ${property};`)
    members.push(declaration.join('\n'))
  }
  const accessors = columns.map(({ property, type }) => {
    const suffix = property[0].toUpperCase() + property.slice(1)
    return [`    public ${type} get${suffix}() {`, `        return ${property};`, '    }', '', `    public void set${suffix}(${type} value) {`, `        this.${property} = value;`, '    }'].join('\n')
  })
  const annotation = baseMapper ? [schema ? `@TableName(value = ${literal(tableName)}, schema = ${literal(quote(engine, schema))})` : `@TableName(${literal(tableName)})`] : []
  const entity = [
    `package ${packageName}.entity;`,
    '',
    ...[...imports].sort().map((item) => `import ${item};`),
    ...(imports.size ? [''] : []),
    ...annotation,
    `public class ${name} {`,
    members.join('\n\n'),
    '',
    accessors.join('\n\n'),
    '}',
    ''
  ].join('\n')
  const select = 'SELECT ' + columns.map(({ column }) => quote(engine, column.name)).join(', ') + ' FROM ' + sqlTable
  const composite = !model.readOnly && keys.length > 1 ? javaCompositeMethods(model, sqlTable, select) : undefined
  const mapperAnnotations = ['Mapper', 'Result', 'Results', 'Select', ...(composite?.imports ?? [])].sort()
  const mapper = [
    `package ${packageName}.mapper;`,
    '',
    ...(baseMapper ? ['import com.baomidou.mybatisplus.core.mapper.BaseMapper;'] : []),
    `import ${packageName}.entity.${name};`,
    'import java.util.List;',
    ...mapperAnnotations.map((item) => 'import org.apache.ibatis.annotations.' + item + ';'),
    '',
    '@Mapper',
    `public interface ${name}Mapper${baseMapper ? ` extends BaseMapper<${name}>` : ''} {`,
    `    @Select(${literal(select)})`,
    composite ? '    @Results(id = "rowMap", value = {' : '    @Results({',
    columns.map((field) => `        @Result(column = ${literal(field.column.name)}, property = ${literal(field.property)}${keys.includes(field) ? ', id = true' : ''})`).join(',\n'),
    '    })',
    `    List<${name}> findAll();`,
    ...(composite?.lines ?? []),
    '}',
    ''
  ].join('\n')
  return [
    { path: `${path}/entity/${name}.java`, text: entity },
    { path: `${path}/mapper/${name}Mapper.java`, text: mapper }
  ]
}

export function efFiles(model: OrmModel, namespace: string): SourceFile[] {
  const { columns, keys, name, schema, table, readOnly, engine } = model
  const scope = literal(table) + (schema ? ', ' + literal(schema) : '')
  const target = readOnly ? `builder.ToView(${scope});` : `builder.ToTable(${scope}, target => target.ExcludeFromMigrations());`
  const key = readOnly ? 'builder.HasNoKey();' : `builder.HasKey(row => ${keys.length === 1 ? 'row.' + keys[0].property : 'new { ' + keys.map(({ property }) => 'row.' + property).join(', ') + ' }'});`
  const fields = columns.map(({ column, property, type, nullable }) => {
    const initializer = !nullable && (type === 'string' || type.endsWith('[]')) ? ' = null!;' : ''
    const lines = commentLines(column.comment)
    return [
      ...(lines.length ? ['        /// <summary>', ...lines.map((line) => `        /// ${xmlText(line)}`.trimEnd()), '        /// </summary>'] : []),
      `        public ${type}${nullable ? '?' : ''} ${property} { get; set; }${initializer}`
    ].join('\n')
  })
  const mappings = columns.map((field) => {
    const { column, property, generated, identity } = field
    const options = [`HasColumnName(${literal(column.name)})`]
    if (engine !== 'sqlite' && column.type) options.push(`HasColumnType(${literal(column.type)})`)
    const rowVersion = engine === 'sqlserver' && /^(rowversion|timestamp)$/i.test(column.type)
    if (!readOnly) {
      if (rowVersion) options.push('IsRowVersion()')
      else if (generated) options.push('ValueGeneratedOnAddOrUpdate()')
      else if (identity) options.push('ValueGeneratedOnAdd()')
      else if (column.default !== null) options.push('HasDefaultValueSql()')
      else if (keys.includes(field)) options.push('ValueGeneratedNever()')
    }
    return [`            builder.Property(row => row.${property})`, ...options.map((option) => '                .' + option)].join('\n') + ';'
  })
  return [
    {
      path: `Models/${name}.cs`,
      text: [
        '#nullable enable',
        'using System;',
        'using Microsoft.EntityFrameworkCore;',
        'using Microsoft.EntityFrameworkCore.Metadata.Builders;',
        '',
        `namespace ${namespace}`,
        '{',
        `    public sealed class ${name}`,
        '    {',
        fields.join('\n\n'),
        '',
        `        internal static void Configure(EntityTypeBuilder<${name}> builder)`,
        '        {',
        '            ' + target,
        '            ' + key,
        '',
        mappings.join('\n\n'),
        '        }',
        '    }',
        '}',
        ''
      ].join('\n')
    }
  ]
}

export function efContext(models: readonly OrmModel[], namespace: string): SourceFile {
  return {
    path: 'SqlStudioDbContext.cs',
    text: [
      'using Microsoft.EntityFrameworkCore;',
      '',
      `namespace ${namespace}`,
      '{',
      '    public sealed class SqlStudioDbContext : DbContext',
      '    {',
      '        public SqlStudioDbContext(DbContextOptions<SqlStudioDbContext> options) : base(options) { }',
      '',
      '        protected override void OnModelCreating(ModelBuilder modelBuilder) => modelBuilder.ApplySqlStudioModels();',
      '    }',
      '',
      '    public static class SqlStudioModelConfiguration',
      '    {',
      '        public static void ApplySqlStudioModels(this ModelBuilder modelBuilder)',
      '        {',
      ...models.map(({ name }) => `            modelBuilder.Entity<${name}>(${name}.Configure);`),
      '        }',
      '    }',
      '}',
      ''
    ].join('\n')
  }
}

export function gormFiles(model: OrmModel, packageName: string): SourceFile[] {
  const { columns, name, schema, table, keys, readOnly } = model
  const fields = columns.map((field) => {
    const { column, property, nullable, type, generated, identity } = field
    const tags = ['column:' + column.name]
    if (!readOnly && keys.includes(field)) tags.push('primaryKey', 'autoIncrement:' + identity)
    else if (!readOnly && identity) tags.push('autoIncrement')
    if (readOnly || generated) tags.push('->')
    else if (column.default !== null && !identity) tags.push('default:(-)')
    if (/^createdat$/i.test(property)) tags.push('autoCreateTime:false')
    if (/^updatedat$/i.test(property)) tags.push('autoUpdateTime:false')
    const goType = nullable && type !== '[]byte' ? '*' + type : type
    const tag = '`gorm:' + literal(tags.join(';')) + '`'
    return [...commentLines(column.comment).map((line) => `\t// ${line}`.trimEnd()), `\t${property} ${goType} ${tag}`].join('\n')
  })
  return [
    {
      path: `${name.toLowerCase()}_model.go`,
      text: [
        `package ${packageName}`,
        '',
        ...(columns.some(({ type }) => type === 'time.Time') ? ['import "time"', ''] : []),
        ...(readOnly ? [`// ${name} is intended for queries only.`] : []),
        `type ${name} struct {`,
        fields.join('\n\n'),
        '}',
        '',
        `func (${name}) TableName() string {`,
        `\treturn ${literal(schema ? schema + '.' + table : table)}`,
        '}',
        ''
      ].join('\n')
    }
  ]
}
