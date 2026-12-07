import type { SQLDatabaseType } from '@/databases/typings/index.ts'
import type { Column } from '@/typings/database/index.ts'

import { ormColumnType } from './columnTypes/index.ts'
import { nameAllocator, validPackage } from './names/index.ts'
import { efContext, efFiles, gormFiles, mybatisFiles } from './templates/index.ts'
import type { OrmField, OrmModel, SourceFile } from './templates/index.ts'

export const ormFormats = {
  mybatis: { label: 'MyBatis-Plus', nameLabel: 'Java 包名', defaultName: 'com.example.persistence', fieldType: 'java', render: mybatisFiles },
  efcore: { label: 'EF Core', nameLabel: 'C# 命名空间', defaultName: 'SqlStudio.Models', fieldType: 'csharp', render: efFiles },
  gorm: { label: 'GORM', nameLabel: 'Go 包名', defaultName: 'models', fieldType: 'go', render: gormFiles }
} as const
export type OrmFormat = keyof typeof ormFormats
export type OrmOptions = { format: OrmFormat; packageName: string }
export type OrmTable = { schema: string; name: string; columns: Column[]; primary: string[]; sqliteRowId: boolean }

export function validOrmName(options: OrmOptions) {
  return validPackage(options.packageName, options.format === 'gorm')
}

function canMapIdentifier(name: string, format: OrmFormat, tablePart: boolean) {
  if (!name || /[\x00-\x1f\x7f]/.test(name)) return false
  if (format === 'mybatis') return !/[$#]\{/.test(name)
  if (format === 'gorm') return name.trim() === name && !(tablePart ? /[.`"'[\]]/ : /[.;`"'[\]]/).test(name)
  return true
}

function makeModel(table: OrmTable, engine: SQLDatabaseType, options: OrmOptions, allocate: ReturnType<typeof nameAllocator>): OrmModel | string {
  const { format } = options
  const fieldType = ormFormats[format].fieldType
  if (!canMapIdentifier(table.name, format, true) || (table.schema && !canMapIdentifier(table.schema, format, true))) return 'Unsupported table or schema identifier'
  const name = allocate(table.name, 'Table')
  const member = nameAllocator([name, 'Class', 'ClassLoader', 'TableName', 'Configure', 'GetType', 'Equals', 'GetHashCode', 'ToString', 'MemberwiseClone', 'Finalize', 'ReferenceEquals'])
  const fields: OrmField[] = []
  let queryOnly = engine === 'greptimedb'
  for (const column of table.columns) {
    if (!canMapIdentifier(column.name, format, false)) return `Unsupported column identifier: ${JSON.stringify(column.name)}`
    const mapping = ormColumnType(column, engine)
    if (!mapping) return `Unsupported column type: ${JSON.stringify(column.name)} (${column.type || 'untyped'})`
    if (mapping.queryOnly?.some((type) => type === fieldType)) queryOnly = true
    const key = table.primary.includes(column.name)
    const extra = column.extra.toLowerCase()
    const generated = /stored generated|virtual generated|generated virtual|computed/.test(extra) || (engine === 'sqlserver' && /^(timestamp|rowversion)$/i.test(column.type))
    const identity = /auto_increment|\bidentity\b/.test(extra) || (engine === 'postgresql' && key && /^nextval\(/i.test(column.default ?? '')) || (key && table.sqliteRowId)
    const nullable = column.nullable.toUpperCase() !== 'NO' && !(key && identity)
    fields.push({ column, property: member(column.name, 'Column', format === 'mybatis'), type: mapping[fieldType], nullable, identity, generated })
  }
  if (!fields.length) return 'No accessible columns'
  const keys = table.primary.flatMap((key) => fields.filter(({ column }) => column.name === key))
  if (keys.length !== table.primary.length) return 'Incomplete primary-key metadata'
  const readOnly = queryOnly || !keys.length || keys.some((key) => key.nullable)
  return { name, engine, table: table.name, schema: table.schema, columns: fields, keys, readOnly }
}

const setup = {
  mybatis: [
    'Copy src/main/java into an existing application with MyBatis-Plus 3.x and the JDBC driver for your database.',
    'Register the generated mapper package via MapperScan (or your existing mapper configuration).',
    'Each mapper exposes findAll(). Add a WHERE clause or use a BaseMapper query for large tables.',
    'Single-key mappers use BaseMapper.insert, selectById, updateById, and deleteById.',
    'Composite-key mappers provide insert, findByKey, updateByKey, and deleteByKey in primary-key order. updateByKey takes the new row and the original key values.',
    'For a junction table containing only writable key columns, updateByKey replaces those columns. A table whose columns are all database-generated has no update method.'
  ],
  efcore: [
    'Copy Models and SqlStudioDbContext.cs into an EF Core 8+ project using a relational provider for your database.',
    'Register SqlStudioDbContext with that provider and connection string, then query context.Set<TEntity>().',
    'For an existing context, call modelBuilder.ApplySqlStudioModels() in OnModelCreating.',
    'For keyed entities use Add, FindAsync (all keys in order), tracked changes, and Remove. Apply writes with SaveChangesAsync.',
    'Query-only mappings use HasNoKey. Existing tables are excluded from migrations.'
  ],
  gorm: [
    'Copy the Go files into one package in a project configured with a GORM v2 dialect for your database.',
    'Use db.Find(&rows) with a slice of the generated struct. Query-only structs are for reads.',
    'For keyed models use Create, Find or First, Updates, and Delete. For key lookup and writes, bind every key column in the WHERE clause. Use an explicit column list or map to update zero values.',
    'Treat decimal fields as exact decimal text. With Go MySQL use parseTime=true for DATE and DATETIME values.',
    'Use the existing schema. These models do not reproduce DDL and should not be passed to AutoMigrate.'
  ]
} satisfies Record<OrmFormat, string[]>

/** Generate source only from metadata, independent of the network and download destination. */
export function generateOrmFiles(tables: readonly OrmTable[], engine: SQLDatabaseType, options: OrmOptions) {
  if (!validOrmName(options)) throw new Error('Invalid ORM package or namespace')
  const allocate = nameAllocator()
  const models: OrmModel[] = []
  const skipped: { table: string; reason: string }[] = []
  const files: SourceFile[] = []
  const format = ormFormats[options.format]
  const qualified = (table: Pick<OrmTable, 'schema' | 'name'>) => (table.schema ? table.schema + '.' + table.name : table.name)
  for (const table of tables) {
    const model = makeModel(table, engine, options, allocate)
    if (typeof model === 'string') skipped.push({ table: qualified(table), reason: model })
    else {
      models.push(model)
      files.push(...format.render(model, options.packageName))
    }
  }
  if (options.format === 'efcore' && models.length) files.push(efContext(models, options.packageName))
  const firstModel = models[0]?.name
  const example = firstModel
    ? {
        mybatis: ['java', `// With an injected ${firstModel}Mapper named mapper:`, `List<${firstModel}> rows = mapper.findAll();`],
        efcore: ['csharp', '// With a configured SqlStudioDbContext named context:', `var rows = await context.Set<${firstModel}>().Take(100).ToListAsync();`],
        gorm: ['go', '// With a configured *gorm.DB named db:', `var rows []${options.packageName}.${firstModel}`, 'err := db.Limit(100).Find(&rows).Error']
      }[options.format]
    : undefined
  const report = [
    `# ${format.label} source files`,
    '',
    `Database engine: ${engine}. Package or namespace: ${options.packageName}.`,
    '',
    ...setup[options.format],
    '',
    ...(example ? ['## Usage example', '', '```' + example[0], ...example.slice(1), '```', ''] : []),
    'Set the provider connection to the source database or an equivalent schema. No connection credentials are included.',
    'Mappings target existing tables. Relationships and provider-specific converters are not generated. Verify unusual value ranges, custom types, and database-specific defaults in your provider.',
    '',
    '## Generated models',
    '',
    ...models.map(({ name, schema, table, readOnly, keys, columns }) => {
      const noWritableColumns = columns.every((field) => field.generated || field.identity)
      const operations = noWritableColumns ? 'insert, query, delete; all columns are database-generated' : 'CRUD'
      const actions = readOnly ? 'query only' : operations + ', key order: ' + keys.map(({ column }) => JSON.stringify(column.name)).join(', ')
      return `${name} -> ${JSON.stringify(qualified({ schema, name: table }))} (${actions})`
    }),
    ...(skipped.length ? ['', '## Skipped tables', '', ...skipped.map(({ table, reason }) => `${JSON.stringify(table)}: ${reason}`)] : []),
    ''
  ].join('\n')
  files.push({ path: 'README.md', text: report })
  return { files, count: models.length, skipped }
}
