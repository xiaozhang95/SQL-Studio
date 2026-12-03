import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { step } from './integration-steps.mjs'

const enabled = process.env.SQLDESK_SQLITE_INTEGRATION === '1'
const base = process.env.SQLDESK_TEST_API || 'http://127.0.0.1:18080/api'

async function api(path, body, { method = body === undefined ? 'GET' : 'POST', signal } = {}) {
  const response = await fetch(base + path, {
    method,
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  })
  if (!response.ok) {
    const error = await response.json()
    throw Object.assign(new Error(error.error), { statementError: error.statementError })
  }
  if (response.status === 204) return undefined
  if (response.headers.get('content-type')?.startsWith('application/x-ndjson')) return response
  return response.json()
}

test('SQLite real file and SQL workspace API', { skip: !enabled, timeout: 90000 }, async (t) => {
  const { DatabaseSync } = await import('node:sqlite')
  const folder = mkdtempSync(join(tmpdir(), 'sqlstudio-sqlite-'))
  const input = { name: `SQLite ${folder}`, type: 'sqlite', filePath: join(folder, '测试 data.db') }
  const catalog = (object, name) => `/${object}?database=main${name ? `&table=${encodeURIComponent(name)}` : ''}`
  let connection
  const query = (sql, options) => api(`/connections/${connection.id}/query`, { database: 'main', sql, ...options })
  const startBatch = (statements, signal) => api(`/connections/${connection.id}/query-batch`, { database: 'main', allowWrite: true, statements }, { signal })
  const batch = async (statements) => (await (await startBatch(statements)).text()).trim().split('\n').map(JSON.parse)
  const successfulBatch = async (statements) => {
    const events = await batch(statements)
    assert.equal(events.at(-1).type, 'done', JSON.stringify(events.at(-1)))
    const results = events.slice(0, -1)
    assert.equal(results.length, statements.length, JSON.stringify(results.at(-1)))
    assert.ok(
      results.every((event) => event.result),
      JSON.stringify(results.find((event) => !event.result))
    )
    return results.map(({ result }) => result)
  }
  try {
    const source = new DatabaseSync(input.filePath)
    let version
    try {
      version = source.prepare('SELECT sqlite_version() AS version').get().version
      source.exec(`PRAGMA journal_mode=WAL;
      CREATE TABLE parent (id INTEGER PRIMARY KEY, name TEXT NOT NULL) STRICT;
      CREATE TABLE child (id INTEGER PRIMARY KEY, parent_id INTEGER REFERENCES parent(id) ON DELETE CASCADE,
        word TEXT NOT NULL, score INTEGER NOT NULL, scaled INTEGER GENERATED ALWAYS AS (score * 10) STORED) STRICT;
      CREATE TABLE audit (label TEXT, id INTEGER);
      INSERT INTO parent VALUES (1,'first'), (2,'second');`)
    } finally {
      source.close()
    }

    await step(t, 'existing WAL file, relative/missing/malformed paths and backend SQLite version', async () => {
      const missing = join(folder, 'missing.db')
      const malformed = join(folder, 'bad.db')
      writeFileSync(malformed, 'This is plain text, not a SQLite file.')
      for (const filePath of ['relative.db', missing, malformed]) {
        await assert.rejects(api('/connections/test', { ...input, filePath }))
      }
      assert.equal(existsSync(missing), false)
      const { version: serverVersion } = await api('/connections/test', input)
      assert.match(serverVersion, /^SQLite 3\./)
      t.diagnostic(`SQLite file writer ${version}, backend ${serverVersion}`)
      connection = await api('/connections', input)
      assert.deepEqual(await api(`/connections/${connection.id}/databases`), ['main'])
      assert.deepEqual((await query('SELECT journal_mode FROM pragma_journal_mode')).rows, [['wal']])
      await assert.rejects(query('SELECT 1', { database: 'other' }))
      await assert.rejects(query("ATTACH DATABASE ':memory:' AS other", { allowWrite: true }), (error) => error.statementError === true)
    })

    await step(t, 'STRICT, generated columns, FK, trigger, UPSERT, RETURNING, FTS5 and R-Tree', async () => {
      const results = await successfulBatch([
        'CREATE INDEX child_score_partial ON child(score DESC) WHERE score > 5',
        'CREATE VIEW display AS SELECT p.name,c.word,c.scaled FROM parent p JOIN child c ON p.id=c.parent_id',
        `CREATE TRIGGER after_child_insert AFTER INSERT ON child BEGIN
          INSERT INTO audit VALUES(CASE WHEN NEW.score > 5 THEN 'high; END' ELSE 'low' END, NEW.id);
          UPDATE audit SET label = label || '; checked' WHERE id=NEW.id;
        END;`,
        "INSERT INTO child(id,parent_id,word,score) VALUES(1,1,'中文😀;BLOB',7),(9007199254740993,2,'second',3) RETURNING id,scaled",
        "INSERT INTO child(id,parent_id,word,score) VALUES(1,1,'new',8) ON CONFLICT(id) DO UPDATE SET score=excluded.score RETURNING score,scaled",
        'CREATE VIRTUAL TABLE documents USING fts5(body)',
        "INSERT INTO documents VALUES('SQLite transactional example'),('SQLite query window'),('other words')",
        'CREATE VIRTUAL TABLE regions USING rtree(id, minimum, maximum)',
        'INSERT INTO regions VALUES(1,0,10),(2,20,30),(3,-4,2)'
      ])
      assert.deepEqual(results[3].rows, [
        ['1', '70'],
        ['9007199254740993', '30']
      ])
      assert.deepEqual(results[4].rows, [['8', '80']])
      assert.deepEqual((await query('SELECT label FROM audit ORDER BY id')).rows, [['high; END; checked'], ['low; checked']])
      assert.deepEqual((await query("SELECT highlight(documents,0,'[',']') FROM documents WHERE documents MATCH 'sqlite AND window'")).rows, [['[SQLite] query [window]']])
      assert.deepEqual((await query('SELECT id FROM regions WHERE minimum <= 1 AND maximum >= 1 ORDER BY id')).rows, [['1'], ['3']])
      await assert.rejects(query("INSERT INTO child VALUES(77,1,'invalid','not an integer')", { allowWrite: true }), /INT/i)
      await assert.rejects(query("INSERT INTO child VALUES(78,88,'invalid',1)", { allowWrite: true }), /FOREIGN KEY/i)
    })

    await step(t, 'view metadata, index order, native DDL and exact values', async () => {
      const metadata = (object, name) => api(`/connections/${connection.id}` + catalog(object, name))
      const tables = await metadata('tables')
      assert.deepEqual(
        tables.map(({ name }) => name),
        ['audit', 'child', 'display', 'documents', 'parent', 'regions']
      )
      assert.equal(tables.find(({ name }) => name === 'display').type, 'VIEW')
      assert.equal((await metadata('columns', 'child')).find(({ name }) => name === 'scaled').extra, 'STORED GENERATED')
      const partial = (await metadata('indexes', 'child')).find(({ name }) => name === 'child_score_partial')
      assert.equal(partial.type, 'PARTIAL')
      assert.equal(partial.columns[0].order, 'D')
      assert.equal((await metadata('foreign-keys', 'child'))[0].referencedTable, 'parent')
      assert.match((await metadata('ddl', 'display')).ddl, /CREATE VIEW display/i)
      const values = await query("SELECT id AS duplicate,id AS duplicate,word,X'00ff',NULL,scaled/3.0 FROM child WHERE id=1")
      assert.deepEqual(
        values.columns.slice(0, 2).map(({ name }) => name),
        ['duplicate', 'duplicate']
      )
      assert.deepEqual(values.rows, [['1', '1', '中文😀;BLOB', '0x00ff', null, 80 / 3]])
    })

    await step(t, 'large recursive SQL, windows, aggregates, JSONB, limits and shared temporary state', async () => {
      const padding = '/*' + ' regression '.repeat(185000) + '*/'
      const [complex] = await successfulBatch([
        `${padding}
        WITH RECURSIVE seq(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM seq WHERE x<10000),
          parts AS (SELECT x, x%10 AS bucket, SUM(x) OVER (ORDER BY x ROWS BETWEEN 4 PRECEDING AND CURRENT ROW) AS rolling FROM seq),
          sums AS (SELECT bucket, SUM(x) AS total, MAX(rolling) AS running FROM parts GROUP BY bucket)
        SELECT total,running, json_extract(jsonb_object('bucket',bucket,'sum',total),'$.sum') FROM sums WHERE bucket=0`
      ])
      assert.deepEqual(complex.rows, [['5005000', '49990', '5005000']])
      const blocks = Array.from({ length: 128 }, (_, i) => `INSERT INTO temp.bulk VALUES(${i + 1})`)
      const groups = await successfulBatch(['CREATE TEMP TABLE bulk(n INTEGER PRIMARY KEY)', ...blocks, 'SELECT COUNT(*),SUM(n) FROM bulk'])
      assert.deepEqual(groups.at(-1).rows, [['128', '8256']])
      await assert.rejects(query('SELECT * FROM temp.bulk'), /no such table/i)
      assert.equal((await query('SELECT * FROM child ORDER BY id', { limit: 1 })).truncatedBy, 'row-limit')
      assert.equal((await query("SELECT replace(hex(zeroblob(4500000)),'0','x')")).truncatedBy, 'oversized-row')
    })

    await step(t, 'transaction commit, rollback, error stop, cancellation and second runtime readback', async () => {
      await successfulBatch(['BEGIN IMMEDIATE', "INSERT INTO parent VALUES(5,'commit')", 'COMMIT'])
      const interrupted = await batch(['BEGIN', "INSERT INTO parent VALUES(6,'uncommitted')", "INSERT INTO parent VALUES(1,'duplicate')", 'COMMIT'])
      assert.equal(interrupted.filter(({ type }) => type === 'statement').length, 3)
      assert.equal(interrupted[2].statementError, true)
      const controller = new AbortController()
      const response = await startBatch(
        ['BEGIN', "INSERT INTO parent VALUES(7,'cancelled')", 'WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<500000000) SELECT SUM(x) FROM n', 'COMMIT'],
        controller.signal
      )
      const reader = response.body.getReader()
      for (let lines = 0; lines < 2;) {
        const { done, value } = await reader.read()
        assert.equal(done, false)
        lines += value.filter((byte) => byte === 10).length
      }
      controller.abort()
      await assert.rejects(reader.read(), { name: 'AbortError' })
      await assert.rejects(query("UPDATE parent SET name='rejected'"), (error) => error.statementError === true)
      await successfulBatch(['BEGIN IMMEDIATE', "INSERT INTO parent VALUES(8,'after cancel')", 'COMMIT'])
      assert.deepEqual((await query('SELECT id FROM parent WHERE id>=5 ORDER BY id')).rows, [['5'], ['8']])
      const readback = new DatabaseSync(input.filePath, { readOnly: true })
      try {
        assert.equal(readback.prepare('SELECT name FROM parent WHERE id=5').get().name, 'commit')
        assert.equal(readback.prepare('PRAGMA integrity_check').get().integrity_check, 'ok')
      } finally {
        readback.close()
      }
    })
  } finally {
    try {
      if (connection) await api(`/connections/${connection.id}`, undefined, { method: 'DELETE' })
    } finally {
      rmSync(folder, { recursive: true, force: true, maxRetries: 5 })
    }
  }
})
