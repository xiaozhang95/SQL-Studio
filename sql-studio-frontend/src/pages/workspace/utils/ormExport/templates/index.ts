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

export function mybatisFiles(model: OrmModel, packageName: string): SourceFile[] {
  const { name, schema, table, keys, columns, engine } = model
  const path = 'src/main/java/' + packageName.replaceAll('.', '/')
  const writable = !model.readOnly && keys.length === 1
  const imports = new Set<string>()
  const members: string[] = []
  const tableName = quote(engine, table)
  const sqlTable = schema ? quote(engine, schema) + '.' + tableName : tableName
  if (writable) imports.add('com.baomidou.mybatisplus.annotation.TableName')
  for (const { column, property, type, generated, identity } of columns) {
    if (/^(Local|Offset)/.test(type)) imports.add('java.time.' + type)
    if (/^Big/.test(type)) imports.add('java.math.' + type)
    if (type === 'UUID') imports.add('java.util.UUID')
    const columnName = literal(quote(engine, column.name))
    if (writable) {
      if (keys[0]?.column === column) {
        imports.add('com.baomidou.mybatisplus.annotation.TableId')
        imports.add('com.baomidou.mybatisplus.annotation.IdType')
        members.push(`    @TableId(value = ${columnName}, type = IdType.${identity ? 'AUTO' : 'INPUT'})`)
      } else {
        imports.add('com.baomidou.mybatisplus.annotation.TableField')
        if (generated || identity) {
          imports.add('com.baomidou.mybatisplus.annotation.FieldStrategy')
          members.push(`    @TableField(value = ${columnName}, insertStrategy = FieldStrategy.NEVER, updateStrategy = FieldStrategy.NEVER)`)
        } else members.push(`    @TableField(${columnName})`)
      }
    }
    members.push(`    private ${type} ${property};`)
  }
  const accessors = columns.map(({ property, type }) => {
    const suffix = property[0].toUpperCase() + property.slice(1)
    return [`    public ${type} get${suffix}() {`, `        return ${property};`, '    }', '', `    public void set${suffix}(${type} value) {`, `        this.${property} = value;`, '    }'].join('\n')
  })
  const annotation = writable ? [schema ? `@TableName(value = ${literal(tableName)}, schema = ${literal(quote(engine, schema))})` : `@TableName(${literal(tableName)})`] : []
  const entity = [
    `package ${packageName}.entity;`,
    '',
    ...[...imports].sort().map((item) => `import ${item};`),
    ...(imports.size ? [''] : []),
    ...annotation,
    `public class ${name} {`,
    members.join('\n'),
    '',
    accessors.join('\n\n'),
    '}',
    ''
  ].join('\n')
  const baseMapper = writable ? 'import com.baomidou.mybatisplus.core.mapper.BaseMapper;\n' : ''
  const mapper = [
    `package ${packageName}.mapper;`,
    '',
    baseMapper + `import ${packageName}.entity.${name};`,
    'import java.util.List;',
    'import org.apache.ibatis.annotations.Mapper;',
    'import org.apache.ibatis.annotations.Result;',
    'import org.apache.ibatis.annotations.Results;',
    'import org.apache.ibatis.annotations.Select;',
    '',
    '@Mapper',
    `public interface ${name}Mapper${writable ? ` extends BaseMapper<${name}>` : ''} {`,
    `    @Select(${literal('SELECT ' + columns.map(({ column }) => quote(engine, column.name)).join(', ') + ' FROM ' + sqlTable)})`,
    '    @Results({',
    columns.map((field) => `        @Result(column = ${literal(field.column.name)}, property = ${literal(field.property)}${keys.includes(field) ? ', id = true' : ''})`).join(',\n'),
    '    })',
    `    List<${name}> findAll();`,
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
  const fields = columns.map(({ property, type, nullable }) => {
    const initializer = !nullable && (type === 'string' || type.endsWith('[]')) ? ' = null!;' : ''
    return `        public ${type}${nullable ? '?' : ''} ${property} { get; set; }${initializer}`
  })
  const mappings = columns.map((field) => {
    const { column, property, generated, identity } = field
    const sqlType = engine !== 'sqlite' && column.type ? `.HasColumnType(${literal(column.type)})` : ''
    const options = [`builder.Property(row => row.${property}).HasColumnName(${literal(column.name)})${sqlType}`]
    const rowVersion = engine === 'sqlserver' && /^(rowversion|timestamp)$/i.test(column.type)
    if (!readOnly) {
      if (rowVersion) options.push('IsRowVersion()')
      else if (generated) options.push('ValueGeneratedOnAddOrUpdate()')
      else if (identity) options.push('ValueGeneratedOnAdd()')
      else if (column.default !== null) options.push('HasDefaultValueSql()')
      else if (keys.includes(field)) options.push('ValueGeneratedNever()')
    }
    return '            ' + options.join('.') + ';'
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
        ...fields,
        '',
        `        internal static void Configure(EntityTypeBuilder<${name}> builder)`,
        '        {',
        '            ' + target,
        '            ' + key,
        ...mappings,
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
    const tag = literal('gorm:' + literal(tags.join(';')))
    return { property, goType, tag }
  })
  const nameWidth = Math.max(...fields.map(({ property }) => property.length))
  const typeWidth = Math.max(...fields.map(({ goType }) => goType.length))
  return [
    {
      path: `${name.toLowerCase()}_model.go`,
      text: [
        `package ${packageName}`,
        '',
        ...(columns.some(({ type }) => type === 'time.Time') ? ['import "time"', ''] : []),
        ...(readOnly ? [`// ${name} is intended for queries only.`] : []),
        `type ${name} struct {`,
        ...fields.map(({ property, goType, tag }) => `\t${property.padEnd(nameWidth)} ${goType.padEnd(typeWidth)} ${tag}`),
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
