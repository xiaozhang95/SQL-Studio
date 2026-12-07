import assert from 'node:assert/strict'
import test from 'node:test'

import JSZip from 'jszip'

import { generateOrmFiles, validOrmName } from '../src/pages/workspace/utils/ormExport/index.ts'

const column = (name, type, extra = '', nullable = 'NO') => ({ name, type, extra, nullable, key: '', default: null, comment: '' })
const table = (schema, name, columns, primary, sqliteRowId = false) => ({ schema, name, columns, primary, sqliteRowId })
const source = (result, suffix) => result.files.find(({ path }) => path.endsWith(suffix))?.text

test('MyBatis-Plus escapes database names and generates safe mapper shapes for single and compound keys', () => {
  const result = generateOrmFiles(
    [
      table('', 'order-items', [column('order-id', 'bigint unsigned', 'auto_increment'), column('external-id', 'varchar(64)', '', 'YES')], ['order-id']),
      table('', 'access_scopes', [column('role_id', 'int'), column('scope_id', 'int')], ['role_id', 'scope_id']),
      table('', 'without_key', [column('id', 'int')], [])
    ],
    'mysql',
    { format: 'mybatis', packageName: 'com.example.persistence' }
  )
  assert.equal(result.count, 3)
  assert.match(source(result, '/OrderItems.java'), /@TableId\(value = "`order-id`", type = IdType.AUTO\)\s+private BigInteger orderId;/)
  assert.match(source(result, '/OrderItemsMapper.java'), /extends BaseMapper<OrderItems>/)
  for (const name of ['AccessScopesMapper', 'WithoutKeyMapper']) {
    const mapper = source(result, `/${name}.java`)
    assert.doesNotMatch(mapper, /BaseMapper/)
    assert.match(mapper, /@Select\("SELECT .+ FROM /)
  }
})

test('EF Core preserves PK order, nullable fields, rowversion and keyless registration across schemas', () => {
  const result = generateOrmFiles(
    [
      table('sales', 'Order', [column('item_id', 'int'), column('tenant_id', 'int'), column('amount', 'decimal(18,2)', '', 'YES'), column('version', 'timestamp')], ['tenant_id', 'item_id']),
      table('audit', 'Order', [column('description', 'nvarchar(100)')], [])
    ],
    'sqlserver',
    { format: 'efcore', packageName: 'SqlStudio.Models' }
  )
  const generated = result.files.filter(({ path }) => path.startsWith('Models/')).map(({ text }) => text)
  assert.equal(new Set(result.files.map(({ path }) => path.toLowerCase())).size, result.files.length)
  assert.match(generated[0], /HasKey\(row => new \{ row.TenantId, row.ItemId \}\)/)
  assert.match(generated[0], /public decimal\? Amount/)
  assert.match(generated[0], /HasColumnName\("version"\)\.HasColumnType\("timestamp"\)\.IsRowVersion\(\)/)
  assert.match(generated[1], /ToView\("Order", "audit"\);\s+builder.HasNoKey/)
  assert.match(source(result, 'SqlStudioDbContext.cs'), /ApplySqlStudioModels/)
})

test('GORM retains exact decimals and explicit identity tags, and reports unsupported columns in a valid ZIP', async () => {
  const result = generateOrmFiles(
    [
      table('sales', 'orders', [column('tenant_id', 'int'), column('order_id', 'bigint'), column('amount', 'decimal(18,2)', '', 'YES')], ['tenant_id', 'order_id']),
      table('sales', 'coordinates', [column('position', 'geography')], [])
    ],
    'postgresql',
    { format: 'gorm', packageName: 'models' }
  )
  const model = source(result, 'orders_model.go')
  assert.match(model, /TenantId\s+int32\s+.*column:tenant_id;primaryKey;autoIncrement:false/)
  assert.match(model, /Amount\s+\*string/)
  assert.match(model, /return "sales\.orders"/)
  assert.equal(result.skipped[0]?.table, 'sales.coordinates')
  const zip = new JSZip()
  for (const file of result.files) zip.file(file.path, file.text)
  const archive = await JSZip.loadAsync(await zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' }))
  assert.equal(await archive.file('orders_model.go').async('string'), model)
  assert.match(await archive.file('README.md').async('string'), /Unsupported column type/)
})

test('SQLite rowid falls back to database generation and invalid package or unsafe source identifiers are rejected', () => {
  const result = generateOrmFiles([table('', 'tasks', [column('id', 'INTEGER', '', 'YES')], ['id'], true)], 'sqlite', { format: 'gorm', packageName: 'models' })
  assert.match(source(result, 'tasks_model.go'), /\bId\s+int64\s+.*primaryKey;autoIncrement:true/)
  assert.equal(validOrmName({ format: 'gorm', packageName: '../models' }), false)
  assert.equal(validOrmName({ format: 'mybatis', packageName: 'com.example.class' }), false)
  const unsafe = generateOrmFiles([table('', 'x${injected}', [column('id', 'int')], ['id'])], 'mysql', { format: 'mybatis', packageName: 'com.example' })
  assert.equal(unsafe.count, 0)
})
