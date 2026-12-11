import assert from 'node:assert/strict'
import test from 'node:test'

import { explorerTableIdentity, tableInSchema } from '../src/databases/postgresql/query/index.ts'
import { ObjectAction } from '../src/databases/typings/objectManagement/index.ts'
import { objectNodeKey as key } from '../src/pages/workspace/utils/objectTree/index.ts'
import {
  explorerAfterChange,
  explorerAfterDatabasesLoaded,
  findExplorerPage,
  pagesAfterSchemaChange,
  pagesForObjectDrop,
  queryScopesAfterChange,
  upsertConnection
} from '../src/pages/workspace/utils/workspaceTransitions/index.ts'

test('successful database reload removes missing database descendants so recreation starts collapsed', () => {
  const removed = 'db.";old'
  const branches = ['database', 'schema', 'tables', 'views', 'table', 'columns', 'column', 'indexes', 'index', 'detail-error'].map((kind) => key(kind, 'a', removed, '"public"."t"', 'id'))
  const preserved = [key('group', '分组'), key('connection', 'a'), key('database', 'a', 'kept'), key('table', 'a', 'kept', 't'), key('database', 'b', removed)]
  const original = { expanded: [...preserved, ...branches], selected: [branches[4]], search: 'test', top: 230 }
  const refreshed = explorerAfterDatabasesLoaded(original, 'a', ['kept'])
  assert.deepEqual(refreshed.expanded, preserved)
  assert.deepEqual(refreshed.selected, [])
  assert.equal(refreshed.search, 'test')
  assert.equal(refreshed.top, 230)
  assert.equal(original.expanded.length, branches.length + preserved.length)
  const recreated = explorerAfterDatabasesLoaded(refreshed, 'a', ['kept', removed])
  assert.equal(recreated, refreshed)
  assert.ok(!recreated.expanded.includes(key('database', 'a', removed)))
  assert.equal(explorerAfterChange(recreated, { action: ObjectAction.CreateDatabase, target: { connectionId: 'a', database: '', table: '' }, name: removed }), refreshed)
})

test('a successful empty database list clears only that connection and preserves unrelated selection', () => {
  const own = key('database', 'a', 'same')
  const others = [key('connection', 'a'), key('database', 'b', 'same')]
  const layout = { expanded: [own, ...others], selected: [others[1]], search: '', top: 0 }
  assert.deepEqual(explorerAfterDatabasesLoaded(layout, 'a', []), { ...layout, expanded: others })
  assert.equal(explorerAfterDatabasesLoaded(layout, 'a', ['same']), layout)
  assert.equal(explorerAfterDatabasesLoaded(layout, 'unrelated', []), layout)
})

test('database rename follows the selected connection without rewriting SQL', () => {
  const target = { connectionId: 'a', database: 'old', table: '' }
  const change = { action: ObjectAction.EditDatabase, target, name: 'new' }
  const tabs = [
    { ...target, kind: 'query', sql: 'SELECT * FROM old.dbo.t' },
    { ...target, kind: 'data', table: '[dbo].[t]' },
    { ...target, kind: 'query', connectionId: 'b' }
  ]
  assert.deepEqual(queryScopesAfterChange(tabs, change), [{ ...tabs[0], database: 'new' }, { ...tabs[1], database: 'new' }, tabs[2]])
  const selected = [key('table', 'a', 'old', '[dbo].[t]')]
  const layout = { expanded: [key('database', 'a', 'old'), key('database', 'b', 'old')], selected, search: '', top: 0 }
  assert.deepEqual(explorerAfterChange(layout, change), {
    ...layout,
    expanded: [key('database', 'a', 'new'), key('database', 'b', 'old')],
    selected: [key('table', 'a', 'new', '[dbo].[t]')]
  })
})

test('schema rename updates only matching scopes and clears old tree branches', () => {
  const engine = { tableIdentity: explorerTableIdentity, tableInSchema }
  const tabs = [
    { id: 'q', kind: 'query', connectionId: 'a', database: 'db', schema: 'old.name', table: '"old.name"."t"', sql: 'SELECT * FROM "old.name".t' },
    { id: 'd', kind: 'data', connectionId: 'a', database: 'db', schema: 'old.name', table: '"old.name"."t"' },
    { id: 'other', kind: 'query', connectionId: 'b', database: 'db', schema: 'old.name', table: '' }
  ]
  const target = { connectionId: 'a', database: 'db', schema: 'old.name', table: '' }
  const change = { action: ObjectAction.RenameSchema, target, name: 'new"name' }
  const changed = pagesAfterSchemaChange(tabs, change, engine)
  assert.equal(changed[0].table, '"new""name"."t"')
  assert.equal(changed[0].sql, tabs[0].sql)
  assert.equal(changed[1].schema, 'new"name')
  assert.equal(changed[2], tabs[2])
  const tree = { expanded: [key('schema', 'a', 'db', 'old.name'), key('table', 'a', 'db', '"old.name"."t"'), key('schema', 'b', 'db', 'old.name')], selected: [], search: '', top: 0 }
  assert.deepEqual(explorerAfterChange(tree, change, engine).expanded, [tree.expanded[2]])
  const deleted = pagesAfterSchemaChange(tabs, { ...change, action: ObjectAction.DropSchema }, engine)
  assert.equal(deleted[0].schema, '')
  assert.equal(deleted[1], tabs[1])
})

test('explorer page reuse matches the complete scope and result kind', () => {
  const tabs = [
    { id: 'query', kind: 'query', connectionId: 'a', database: 'db', schema: 's', table: '"s"."t"' },
    { id: 'other-connection', kind: 'data', connectionId: 'b', database: 'db', schema: 's', table: '"s"."t"' },
    { id: 'table', kind: 'data', connectionId: 'a', database: 'db', schema: 's', table: '"s"."t"' },
    { id: 'schema', kind: 'structure', connectionId: 'a', database: 'db', schema: 's', table: '' },
    { id: 'database', kind: 'structure', connectionId: 'a', database: 'db', table: '' }
  ]
  assert.equal(findExplorerPage(tabs, 'data', 'a', 'db', '"s"."t"', 's')?.id, 'table')
  assert.equal(findExplorerPage(tabs, 'structure', 'a', 'db', '', 's')?.id, 'schema')
  assert.equal(findExplorerPage(tabs, 'structure', 'a', 'db', '', '')?.id, 'database')
  assert.equal(findExplorerPage(tabs, 'data', 'a', 'db', '"x"."t"', 'x'), undefined)
})

test('adding a connection appends quietly and creating objects preserves the complete explorer layout', () => {
  const original = [
      { id: 'a', name: 'A' },
      { id: 'b', name: 'B' }
    ],
    saved = { id: 'c', name: 'C' }
  assert.deepEqual(upsertConnection(original, saved), [...original, saved])
  assert.equal(original.length, 2)
  const layout = { expanded: [key('group', '其他分组'), key('connection', 'b'), key('database', 'b', 'same')], selected: [key('database', 'b', 'same')], search: '', top: 300 }
  for (const action of [ObjectAction.CreateDatabase, ObjectAction.CreateTable])
    assert.equal(explorerAfterChange(layout, { action, target: { connectionId: 'a', database: 'same', table: '' }, name: 'new' }), layout)
})

test('dropping a database closes only its own tabs and prunes its tree nodes', () => {
  const expanded = [key('connection', 'a'), key('database', 'a', 'same'), key('table', 'a', 'same', 't'), key('database', 'a', 'other'), key('connection', 'b'), key('database', 'b', 'same')]
  const layout = { expanded, selected: [key('database', 'b', 'same')], search: 'kept', top: 350 }
  const change = { action: ObjectAction.DropDatabase, target: { connectionId: 'a', database: 'same', table: '' }, name: '' }
  const next = explorerAfterChange(layout, change)
  assert.deepEqual(next.expanded, [expanded[0], ...expanded.slice(3)])
  assert.deepEqual(next.selected, layout.selected)
  assert.equal(next.top, 350)
  const tabs = [
    { kind: 'query', connectionId: 'a', database: 'same', table: 't', sql: 'SELECT 1' },
    { kind: 'data', connectionId: 'a', database: 'same', table: 't' },
    { kind: 'table-create', connectionId: 'a', database: 'same', table: '' },
    { kind: 'query', connectionId: 'b', database: 'same', table: 't', sql: 'SELECT 2' },
    { kind: 'query', connectionId: 'a', database: 'other', table: 't', sql: 'SELECT 3' }
  ]
  assert.deepEqual(pagesForObjectDrop(tabs, change.action, change.target), tabs.slice(0, 3))
})

test('dropping a table keeps database-wide tabs, other schemas and same names on other connections', () => {
  const target = { connectionId: 'a', database: 'db', schema: 's', table: '"s"."t"' }
  const tabs = [
    { ...target, kind: 'data' },
    { ...target, kind: 'ddl' },
    { ...target, kind: 'table-design' },
    { ...target, kind: 'query', sql: 'SELECT * FROM "s"."t"' },
    { ...target, kind: 'structure', table: '' },
    { ...target, kind: 'data', schema: 'other', table: '"other"."t"' },
    { ...target, kind: 'data', connectionId: 'b' }
  ]
  assert.deepEqual(pagesForObjectDrop(tabs, ObjectAction.DropTable, target), tabs.slice(0, 4))
  assert.deepEqual(pagesForObjectDrop(tabs, ObjectAction.TruncateTable, target), [])
  const renamed = queryScopesAfterChange(tabs, { action: ObjectAction.RenameTable, target, name: '"s"."renamed"' })
  assert.equal(renamed[3].table, '"s"."renamed"')
  assert.equal(renamed[3].sql, tabs[3].sql)
})
