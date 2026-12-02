import assert from 'node:assert/strict'
import test from 'node:test'

import { functionCall as mysqlCall } from '../src/databases/mysql/storedFunctions/index.ts'
import { explorerTableIdentity, tableInSchema } from '../src/databases/postgresql/query/index.ts'
import { functionCall as pgCall } from '../src/databases/postgresql/storedFunctions/index.ts'
import { ObjectAction } from '../src/databases/typings/objectManagement/index.ts'
import { buildExplorerTree, explorerQueryScope } from '../src/pages/workspace/utils/explorerTree/index.ts'
import { objectNodeKey as key } from '../src/pages/workspace/utils/objectTree/index.ts'
import { explorerAfterChange, pagesAfterSchemaChange, pagesForObjectDrop } from '../src/pages/workspace/utils/workspaceTransitions/index.ts'

test('function categories are lazy and use database or schema scope, with distinct overloads', () => {
  const database = 'demo'
  const schema = 'custom.schema'
  const functions = { first: { id: '17', name: 'cost', signature: 'n integer' }, second: { id: '18', name: 'cost', signature: 'n numeric' } }
  const common = { status: 'connected', databases: [database], tables: { [database]: [] }, tableErrors: {}, loadingTables: [] }
  const snapshots = {
    mysql: { ...common, procedures: { [database]: { items: [{ name: 'cost' }] } } },
    postgresql: { ...common, schemas: { [database]: [schema, '__proto__'] }, functions: { [database]: { [schema]: { items: Object.values(functions) } } } }
  }
  const engines = ['mysql', 'postgresql', 'oracle']
  const connections = engines.map((type) => ({ id: type, type, name: type }))
  const expanded = [
    key('group', '默认分组'),
    ...engines.flatMap((id) => [key('connection', id), key('database', id, database)]),
    key('schema', 'postgresql', database, schema),
    key('schema', 'postgresql', database, '__proto__'),
    key('functions', 'postgresql', database, schema),
    key('functions', 'postgresql', database, '__proto__'),
    key('functions', 'mysql', database)
  ]
  const render = (search = '') =>
    buildExplorerTree(connections, { ...snapshots, oracle: common }, expanded, search, { postgresql: { tableIdentity: explorerTableIdentity } }, [], {}, undefined, undefined, {
      mysql: 'database',
      postgresql: 'schema'
    })
  const result = render()
  const mysql = result.byKey.get(key('database', 'mysql', database))
  assert.deepEqual(
    mysql.children.map((node) => node.kind),
    ['tables', 'views', 'functions', 'procedures']
  )
  assert.equal(result.byKey.get(key('functions', 'oracle', database)), undefined)
  assert.deepEqual(
    result.pendingLoads.map((node) => node.schema ?? ''),
    ['', '__proto__']
  )
  const pg = result.byKey.get(key('functions', 'postgresql', database, schema))
  assert.deepEqual(
    pg.children.map((node) => node.title),
    ['cost(n integer)', 'cost(n numeric)']
  )
  assert.notEqual(pg.children[0].key, pg.children[1].key)
  assert.deepEqual(explorerQueryScope(pg.children[1], true), { connectionId: 'postgresql', database, schema, table: '' })
  assert.deepEqual(
    render('cost(n numeric)')
      .byKey.get(pg.key)
      .children.map((node) => node.table),
    ['18']
  )
})

test('function drafts quote scope, select an overload and omit output parameters', () => {
  const n = { position: 1, name: 'n', mode: 'IN', type: 'integer', castType: 'integer' }
  const definition = { name: 'f"1', ddl: 'CREATE FUNCTION …', returnType: 'integer', parameters: [n] }
  assert.equal(mysqlCall('my`db', '', { ...definition, name: 'f`1' }), 'SELECT `my``db`.`f``1`(?);')
  assert.equal(mysqlCall('my', '', { ...definition, ddl: '', parameters: [] }), undefined)
  assert.equal(pgCall('db', 'my"schema', definition), 'SELECT "my""schema"."f""1"(CAST(? AS integer));')
  assert.equal(pgCall('db', 's', { ...definition, returnType: 'TABLE(answer integer)', parameters: [n, { ...n, position: 2, mode: 'TABLE' }] }), 'SELECT * FROM "s"."f""1"(CAST(? AS integer));')
  assert.equal(pgCall('db', 's', { ...definition, parameters: [{ ...n, mode: 'VARIADIC', castType: '"extra"."custom"[]' }] }), 'SELECT "s"."f""1"(VARIADIC CAST(? AS "extra"."custom"[]));')
})

test('table operations preserve same-named functions and schema rename preserves the function identity', () => {
  const scope = { connectionId: 'pg', database: 'db', schema: 'source', table: '20000' }
  const fn = { ...scope, kind: 'function' }
  const functionKey = key('function', 'pg', 'db', '20000', 'source')
  const layout = { expanded: [key('functions', 'pg', 'db', 'source')], selected: [functionKey], search: '', top: 0 }
  const rename = { action: ObjectAction.RenameSchema, target: scope, name: 'destination' }
  const adapter = { tableIdentity: explorerTableIdentity, tableInSchema }
  assert.deepEqual(pagesAfterSchemaChange([fn], rename, adapter)[0], { ...fn, schema: 'destination' })
  assert.deepEqual(explorerAfterChange(layout, rename, adapter), { ...layout, expanded: [], selected: [] })
  assert.deepEqual(pagesForObjectDrop([fn], ObjectAction.DropTable, scope), [])
  assert.deepEqual(explorerAfterChange(layout, { ...rename, action: ObjectAction.DropTable }).selected, [functionKey])
})
