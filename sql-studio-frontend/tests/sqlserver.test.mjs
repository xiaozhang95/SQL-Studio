import assert from 'node:assert/strict'
import test from 'node:test'

import { identifier, tableIdentity, tableListResult } from '../src/databases/sqlserver/query/index.ts'
import { splitBatches, useDatabase } from '../src/databases/sqlserver/statements/index.ts'

test('preserves local variables and semicolons within a SQL Server batch', () => {
  const first = 'DECLARE @n int = 7;\nSELECT @n AS value;'
  assert.deepEqual(splitBatches(`${first}\r\nGO -- next batch\r\nSELECT 2`), [first, 'SELECT 2'])
})

test('keeps GO inside quoted tokens and nested comments', () => {
  const first = 'SELECT \'inside\'\'string\nGO\nend\', [inside]]name\nGO\nend], "inside""name\nGO\nend";\n/* outer\n/* inner */\nGO\n*/'
  assert.deepEqual(splitBatches(`${first}\nGO\n-- comment only\nGO\nSELECT 2`), [first, 'SELECT 2'])
  assert.throws(() => splitBatches('SELECT 1\nGO 3'), /GO/)
})

test('preserves schema and escaped identifier identity', () => {
  const name = `${identifier('finance.ops')}.${identifier('ledger]2026')}`
  assert.deepEqual(tableIdentity(name), { schema: 'finance.ops', name: 'ledger]2026' })
  const tables = [
    { name, type: 'BASE TABLE', comment: '' },
    { name: '[dbo].[ledger]]2026]', type: 'VIEW', comment: '' }
  ]
  assert.deepEqual(tableListResult(tables, 'finance.ops').rows, [['finance.ops', 'ledger]2026', 'BASE TABLE', '']])
  assert.equal(useDatabase('USE [db]]archive];'), 'db]archive')
  assert.equal(useDatabase('USE [db]; SELECT 1;'), undefined)
})
