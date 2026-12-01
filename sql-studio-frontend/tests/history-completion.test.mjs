import assert from 'node:assert/strict'
import test from 'node:test'

import { CompletionContext, pickedCompletion } from '@codemirror/autocomplete'
import { EditorState } from '@codemirror/state'
import { keymap } from '@codemirror/view'

import { mariadbCompletion } from '../src/databases/mariadb/completion/index.ts'
import { mysqlCompletion } from '../src/databases/mysql/completion/index.ts'
import { oracleCompletion } from '../src/databases/oracle/completion/index.ts'
import { postgresqlCompletion } from '../src/databases/postgresql/completion/index.ts'
import { buildAIContext } from '../src/pages/workspace/utils/aiContext/index.ts'
import { editorTabKeymap } from '../src/pages/workspace/utils/editorKeymap/index.ts'
import { normalizeHistories, retainConnectionHistories } from '../src/pages/workspace/utils/queryHistory/index.ts'

test('editor Tab inserts at the end of the last line and still indents selected lines', () => {
  const doc = 'SELECT 1;\nSELECT 2;'
  const extensions = [editorTabKeymap]
  const editor = {
    state: EditorState.create({ doc, selection: { anchor: doc.length }, extensions }),
    dispatch: (transaction) => {
      editor.state = transaction.state
    }
  }
  const binding = editor.state
    .facet(keymap)
    .flat()
    .find((entry) => entry.key === 'Tab')
  assert.ok(binding)
  assert.equal(binding.run(editor), true)
  assert.equal(editor.state.doc.toString(), `${doc}\t`)
  assert.equal(editor.state.selection.main.head, doc.length + 1)

  editor.state = EditorState.create({ doc, selection: { anchor: 0, head: doc.length }, extensions })
  assert.equal(binding.run(editor), true)
  assert.equal(editor.state.doc.toString(), '  SELECT 1;\n  SELECT 2;')
  assert.equal(binding.shift(editor), true)
  assert.equal(editor.state.doc.toString(), doc)
})

test('restored histories retain the latest 50 per connection and remove deleted owners only', () => {
  const records = Array.from({ length: 85 }, (_, i) => ({ id: String(i), connectionId: 'a', sql: `-- 历史记录\nSELECT ${i};` }))
  let cleaned = 0
  const histories = normalizeHistories({ a: records, b: [{ id: 'b0', connectionId: 'b', sql: 'SELECT 2;' }] }, (sql) => {
    cleaned++
    return sql.replace('-- 历史记录\n', '')
  })
  assert.equal(histories.a.length, 50)
  assert.equal(histories.a[0].id, '0')
  assert.equal(histories.a.at(-1).id, '49')
  assert.equal(cleaned, 51)
  assert.equal(records.length, 85)
  assert.equal(retainConnectionHistories(histories, ['a', 'b']), histories)
  assert.deepEqual(retainConnectionHistories(histories, ['b']), { b: histories.b })
  assert.throws(() => normalizeHistories({ a: [{ connectionId: 'b', sql: 'SELECT 1' }] }, (sql) => sql), /格式不受支持/)
})

test('AI context selects referenced and current tables from 10000 cached tables without mutating metadata', () => {
  const tables = Array.from({ length: 10000 }, (_, i) => ({ name: `t_${i}`, type: 'BASE TABLE', comment: 'x'.repeat(2100) }))
  const scope = { connectionId: 'a', database: 'db', table: 't_9998' }
  const columns = Array.from({ length: 150 }, (_, i) => ({ name: `c_${i}`, type: 'varchar', key: '', comment: 'y'.repeat(200) }))
  const context = buildAIContext(scope, tables, { '["db","t_9999"]': { columns } }, 'SELECT * FROM `db`.`t_9999`')
  assert.equal(context.connectionId, 'a')
  assert.equal(context.tables[0].name, 't_9998')
  assert.equal(context.tables[1].name, 't_9999')
  assert.equal(context.tables.length, 12)
  assert.equal(context.tables[1].columns.length, 128)
  assert.equal(context.tables[1].columns[0].length, 128)
  assert.equal(context.tables[0].comment.length, 2000)
  assert.equal(tables[0].name, 't_0')
  const quoted = buildAIContext({ ...scope, table: '' }, [{ name: 'order`item', comment: '' }], {}, 'SELECT * FROM `order``item`')
  assert.equal(quoted.tables[0].name, 'order`item')
})

test('native SQL completion still supports database prefixes, aliases and cached fields', async () => {
  const support = mysqlCompletion({ database: 'db', table: '', schema: { db: { orders: ['id', 'total'], users: ['name'] }, other: { audit: ['event'] } } })
  async function labels(doc, pos = doc.length) {
    const state = EditorState.create({ doc, extensions: [support] })
    const sources = state.languageDataAt('autocomplete', pos)
    const results = await Promise.all(sources.map((source) => source(new CompletionContext(state, pos, true))))
    return new Set(results.flatMap((result) => result?.options.map((item) => item.label) || []))
  }
  assert.ok((await labels('SELECT * FROM ')).has('orders'))
  assert.ok((await labels('SELECT * FROM other.')).has('audit'))
  const alias = await labels('SELECT o. FROM orders o', 9)
  assert.ok(alias.has('id'))
  assert.ok(alias.has('total'))
  assert.ok(!alias.has('name'))
})

test('SQL keywords replace the matching word even if the active range starts midway through it', async () => {
  const prefix = '-- 查询customers\nSELECT * '
  for (const dialect of [mysqlCompletion, mariadbCompletion, postgresqlCompletion, oracleCompletion]) {
    const extensions = [dialect({ database: '', table: '', schema: {} })]
    for (const typed of ['fr', 'from', 'fRoM']) {
      const doc = prefix + typed
      const pos = doc.length
      const state = EditorState.create({ doc, selection: { anchor: pos }, extensions })
      const sources = state.languageDataAt('autocomplete', pos)
      const results = await Promise.all(sources.map((source) => source(new CompletionContext(state, pos, true))))
      const completion = results.flatMap((result) => result?.options ?? []).find((item) => item.type === 'keyword' && item.label === 'FROM')
      assert.equal(typeof completion?.apply, 'function')

      // Simulate a live candidate whose range covers only the final part of the word.
      for (const from of new Set([prefix.length, pos - 2, pos - 1, pos])) {
        const view = { state, dispatch: (spec) => (view.transaction = state.update(spec)) }
        completion.apply(view, completion, from, pos)
        assert.equal(view.transaction.state.doc.toString(), prefix + 'FROM')
        assert.equal(view.transaction.state.selection.main.head, prefix.length + 4)
        assert.equal(view.transaction.annotation(pickedCompletion), completion)
      }
    }

    const subtraction = 'SELECT $fee-fr'
    const pos = subtraction.length
    const state = EditorState.create({ doc: subtraction, selection: { anchor: pos }, extensions })
    const sources = state.languageDataAt('autocomplete', pos)
    const results = await Promise.all(sources.map((source) => source(new CompletionContext(state, pos, true))))
    const keyword = results.flatMap((result) => result?.options ?? []).find((item) => item.type === 'keyword' && item.label === 'FROM')
    const view = { state, dispatch: (spec) => (view.state = state.update(spec).state) }
    keyword.apply(view, keyword, pos - 1, pos)
    assert.equal(view.state.doc.toString(), 'SELECT $fee-FROM')
  }
})

for (const dialect of [mysqlCompletion, mariadbCompletion, postgresqlCompletion, oracleCompletion]) {
  test(`${dialect.name} replaces prefixes for every SQL keyword candidate`, async () => {
    const empty = EditorState.create({ extensions: dialect({ database: '', table: '', schema: {} }) })
    const sources = empty.languageDataAt('autocomplete', 0)
    const results = await Promise.all(sources.map((source) => source(new CompletionContext(empty, 0, true))))
    const keywords = results.flatMap((result) => result?.options ?? []).filter((item) => item.type === 'keyword')
    assert.ok(keywords.some(({ label }) => label === 'WHERE'))
    assert.ok(keywords.some(({ label }) => label === 'END-EXEC'))

    const prefix = '-- keep surrounding text\n('
    const suffix = ') -- keep this too'
    for (const completion of keywords) {
      assert.equal(typeof completion.apply, 'function', completion.label)
      const { label } = completion
      for (const typed of new Set([label.toLowerCase(), label.slice(0, -1).toLowerCase(), label[0] + label.slice(1).toLowerCase()])) {
        if (!typed) continue
        const to = prefix.length + typed.length
        const state = empty.update({ changes: { from: 0, insert: prefix + typed + suffix }, selection: { anchor: to } }).state
        const view = { state, dispatch: (spec) => (view.state = state.update(spec).state) }
        completion.apply(view, completion, to - 1, to)
        assert.equal(view.state.doc.toString(), prefix + label + suffix, label)
        assert.equal(view.state.selection.main.head, prefix.length + label.length, label)
      }
    }
  })
}

test('PostgreSQL completion uses the selected schema and keeps cross-schema aliases separate', async () => {
  const support = postgresqlCompletion({ database: 'db', namespace: 'cron', table: '', schema: { db: { '"cron"."jobs"': ['job_id'], '"public"."users"': ['user_id'] } } })
  async function labels(doc, pos = doc.length) {
    const state = EditorState.create({ doc, extensions: [support] })
    const sources = state.languageDataAt('autocomplete', pos)
    const results = await Promise.all(sources.map((source) => source(new CompletionContext(state, pos, true))))
    return new Set(results.flatMap((result) => result?.options.map((item) => item.label) || []))
  }
  assert.ok((await labels('SELECT * FROM ')).has('jobs'))
  assert.ok((await labels('SELECT * FROM public.')).has('users'))
  const alias = await labels('SELECT j. FROM jobs j', 9)
  assert.ok(alias.has('job_id'))
  assert.ok(!alias.has('user_id'))
})
