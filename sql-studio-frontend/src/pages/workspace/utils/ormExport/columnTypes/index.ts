import type { SQLDatabaseType } from '@/databases/typings/index.ts'
import type { Column } from '@/typings/database/index.ts'

type Mapping = { java: string; csharp: string; go: string; queryOnly?: readonly ('java' | 'go')[] }

const character = { java: 'String', csharp: 'string', go: 'string' } satisfies Mapping
const integer = { java: 'Integer', csharp: 'int', go: 'int32' } satisfies Mapping
const bigint = { java: 'Long', csharp: 'long', go: 'int64' } satisfies Mapping
const decimal = { java: 'BigDecimal', csharp: 'decimal', go: 'string' } satisfies Mapping
const boolean = { java: 'Boolean', csharp: 'bool', go: 'bool' } satisfies Mapping
const binary = { java: 'byte[]', csharp: 'byte[]', go: '[]byte' } satisfies Mapping
const dateTime = { java: 'LocalDateTime', csharp: 'DateTime', go: 'time.Time' } satisfies Mapping
const date = { java: 'LocalDate', csharp: 'DateOnly', go: 'time.Time' } satisfies Mapping
const double = { java: 'Double', csharp: 'double', go: 'float64' } satisfies Mapping

export function ormColumnType(column: Column, engine: SQLDatabaseType): Mapping | undefined {
  const declaration = column.type.trim().toLowerCase()
  const base = declaration
    .replace(/\([^)]*\)/g, '')
    .replace(/\s+unsigned(?:\s+zerofill)?$/, '')
    .trim()
    .replace(/\s+/g, ' ')
  const unsigned = /\bunsigned\b/.test(declaration)
  if (engine === 'sqlite') {
    if (base === 'boolean' || base === 'bool') return boolean
    if (/^(date|datetime|timestamp)$/.test(base)) return dateTime
    if (/int/.test(base)) return bigint
    if (/char|clob|text/.test(base)) return character
    if (/blob/.test(base)) return binary
    if (!base || base === 'any') return undefined
    if (/real|floa|doub/.test(base)) return double
    if (/^(numeric|decimal|number)$/.test(base)) return decimal
    return undefined
  }
  if (
    /^(char|nchar|bpchar|varchar|varchar2|nvarchar|nvarchar2|character|character varying|national character varying|text|tinytext|mediumtext|longtext|ntext|clob|nclob|citext|string|name)$/.test(base)
  )
    return character
  if (/^(binary|varbinary|tinyblob|blob|mediumblob|longblob|bytea|raw|long raw|image|rowversion)$/.test(base) || (engine === 'sqlserver' && base === 'timestamp')) return binary
  if (/^(boolean|bool)$/.test(base) || (engine === 'sqlserver' && base === 'bit') || /^tinyint\(1\)(?!\d)/.test(declaration)) return boolean
  if (base === 'tinyint') return engine === 'sqlserver' || unsigned ? { java: 'Short', csharp: 'byte', go: 'uint8' } : { java: 'Byte', csharp: 'sbyte', go: 'int8' }
  if (/^(smallint|int2|smallserial)$/.test(base)) return unsigned ? { java: 'Integer', csharp: 'ushort', go: 'uint16' } : { java: 'Short', csharp: 'short', go: 'int16' }
  if (base === 'mediumint') return unsigned ? { ...integer, go: 'uint32' } : integer
  if (/^(int|integer|int4|serial)$/.test(base)) return unsigned ? { java: 'Long', csharp: 'uint', go: 'uint32' } : integer
  if (/^(bigint|int8|bigserial)$/.test(base)) return unsigned ? { java: 'BigInteger', csharp: 'ulong', go: 'uint64' } : bigint
  if (/^(decimal|dec|numeric|number|money|smallmoney)$/.test(base)) return decimal
  if (/^(real|float4|binary_float)$/.test(base) && engine !== 'mysql' && engine !== 'mariadb') return { java: 'Float', csharp: 'float', go: 'float32' }
  if (base === 'float' && (engine === 'mysql' || engine === 'mariadb' || (engine === 'sqlserver' && Number(declaration.match(/\((\d+)\)/)?.[1] ?? 53) <= 24)))
    return { java: 'Float', csharp: 'float', go: 'float32' }
  if (/^(double|double precision|float|float8|binary_double|real)$/.test(base)) return double
  if (base === 'date') return engine === 'oracle' || engine === 'mysql' || engine === 'mariadb' ? { ...date, java: engine === 'oracle' ? 'LocalDateTime' : date.java, csharp: 'DateTime' } : date
  if (/^(time|time without time zone)$/.test(base)) return { java: 'LocalTime', csharp: 'TimeSpan', go: 'string' }
  if (/^(datetimeoffset|timestamp with time zone|timestamptz)$/.test(base)) return { java: 'OffsetDateTime', csharp: 'DateTimeOffset', go: 'time.Time' }
  if (/^(datetime|datetime2|smalldatetime|timestamp|timestamp without time zone)$/.test(base)) return dateTime
  if (engine === 'postgresql' && base === 'uuid') return { java: 'UUID', csharp: 'Guid', go: 'string', queryOnly: ['go'] }
  if (base === 'uniqueidentifier') return { java: 'String', csharp: 'Guid', go: 'string', queryOnly: ['go'] }
  if (/^(enum|set|json|jsonb)$/.test(base)) return engine === 'mysql' || engine === 'mariadb' ? character : { ...character, queryOnly: ['java', 'go'] }
}
