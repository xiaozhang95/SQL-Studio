import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'

import { splitSQLStatements, useDatabaseSQL } from '../src/databases/mysql/statements/index.ts'
import { splitPostgreSQLStatements } from '../src/databases/postgresql/statements/index.ts'
import { splitBatches, useDatabase } from '../src/databases/sqlserver/statements/index.ts'
import { DatabaseEngine } from '../src/databases/typings/index.ts'
import { executeQueryBatch } from '../src/services/queryBatch/index.ts'
import { RequestError } from '../src/utils/request/index.ts'
import { step } from './integration-steps.mjs'

// Opt in against an isolated SQL Studio backend. Credentials only come from the environment.
const enabled = process.env.SQLDESK_SQL_WINDOW_INTEGRATION === '1'
const enabledEngine = process.env.SQLDESK_SQL_WINDOW_ENGINE
const base = process.env.SQLDESK_TEST_API || 'http://127.0.0.1:18080/api'
const executionSource = readFileSync(new URL('../src/pages/workspace/hooks/useQueryExecution/index.ts', import.meta.url), 'utf8')
const implementation = stripTypeScriptTypes(executionSource.slice(executionSource.indexOf('  async function executeSQL('), executionSource.indexOf('  return executeSQL')))

async function api(path, body, signal, method = body === undefined ? 'GET' : 'POST') {
  const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), signal })
  const result = await response.json()
  if (!response.ok) throw new RequestError(result.error || `HTTP ${response.status}`, response.status, result.statementError === true)
  return result
}

function windowRunner(connection, scope) {
  const adapter = {
    mysql: { sessionBatch: true, splitStatements: splitSQLStatements, useDatabase: useDatabaseSQL },
    postgresql: { sessionBatch: true, splitStatements: splitPostgreSQLStatements, useDatabase: () => undefined },
    sqlserver: { sessionBatch: true, splitStatements: splitBatches, useDatabase }
  }[connection.type]
  return async (script, cancelAfter) => {
    const calls = [],
      histories = [],
      results = [],
      verifiedConnections = [],
      messages = []
    let pages = [
      { ...scope, id: 'origin', kind: 'query' },
      { ...scope, id: 'other', kind: 'query', database: 'unchanged' }
    ]
    const request = { current: null }
    let timer,
      finished = false
    const dependencies = {
      DatabaseEngine,
      RequestError,
      connections: [connection],
      objects: {
        snapshots: { [connection.id]: { status: 'connected' } },
        verifyConnection: (id) => verifiedConnections.push(id)
      },
      running: false,
      request,
      getDatabaseAdapter: () => adapter,
      message: Object.fromEntries(['error', 'info', 'success'].map((name) => [name, (value) => messages.push({ name, value })])),
      startRun: (id, initial) => {
        assert.equal(id, 'origin')
        results.push(initial)
        request.current = new AbortController()
        if (cancelAfter) timer = setTimeout(() => request.current?.abort(), cancelAfter)
        return request.current
      },
      finishRun: () => {
        finished = true
        request.current = null
        clearTimeout(timer)
      },
      executeQuery: async (id, input, signal) => {
        calls.push({ id, ...input })
        return api(`/connections/${id}/query`, input, signal)
      },
      executeQueryBatch: async (id, database, statements, signal, onStep, schema) => {
        calls.push({ id, database, statements, schema })
        const fetchOriginal = globalThis.fetch
        globalThis.fetch = (path, options) => fetchOriginal(base + path.slice('/api'.length), options)
        try {
          await executeQueryBatch(id, database, statements, signal, onStep, schema)
        } finally {
          globalThis.fetch = fetchOriginal
        }
      },
      setTabs: (update) => {
        pages = update(pages)
      },
      appendHistory: (item) => histories.push(item),
      publishResult: (id, result) => {
        assert.equal(id, 'origin')
        results.push(result)
      },
      setResultViews() {}
    }
    const execute = new Function(...Object.keys(dependencies), implementation + ';return executeSQL')(...Object.values(dependencies))
    await execute(script, scope, 'origin')
    assert.equal(pages[1].database, 'unchanged')
    if (calls.length) assert.ok(finished, 'execution must release its running state')
    return { calls, histories, results, messages, pages, verifiedConnections, batch: results.at(-1) }
  }
}

test('sqlserver: real SQL window orchestration and HTTP execution', { skip: !enabled || enabledEngine !== 'sqlserver', timeout: 120000 }, async (t) => {
  const password = process.env.SQLDESK_MSSQL_PASSWORD
  assert.ok(password, 'provide SQLDESK_MSSQL_PASSWORD for the isolated server')
  const database = 'sqldesk_window_' + randomUUID().replaceAll('-', '')
  const connection = await api('/connections', {
    name: database,
    type: 'sqlserver',
    host: '127.0.0.1',
    port: Number(process.env.SQLDESK_MSSQL_PORT || 1433),
    username: process.env.SQLDESK_MSSQL_USER || 'sa',
    password,
    database: 'master'
  })
  const path = `/connections/${connection.id}/query`
  const query = (sql, extra = {}) => api(path, { database, sql, ...extra })
  const admin = (sql) => api(path, { database: 'master', sql, allowWrite: true })
  const run = windowRunner(connection, { connectionId: connection.id, database, schema: 'dbo', table: '' })
  const success = async (script, count = 1) => {
    const output = await run(script)
    assert.equal(output.batch?.error, undefined)
    assert.equal(output.histories.length, count)
    assert.ok(output.histories.every(({ ok }) => ok))
    return output.batch.statements.map(({ result }) => result)
  }
  let created = false
  try {
    await admin(`CREATE DATABASE [${database}]`)
    created = true
    const {
      rows: [[version, defaultLevel]]
    } = await query("SELECT CONVERT(varchar(32), SERVERPROPERTY('ProductVersion')), compatibility_level FROM sys.databases WHERE name = DB_NAME()")
    const level = Number(process.env.SQLDESK_MSSQL_COMPATIBILITY || defaultLevel)
    assert.ok([130, 140, 150, 160, 170].includes(level))
    if (level !== Number(defaultLevel)) await admin(`ALTER DATABASE [${database}] SET COMPATIBILITY_LEVEL = ${level}`)
    t.diagnostic(`SQL Server ${version}, compatibility ${level}`)
    const major = Number(version.split('.')[0])
    if (process.env.SQLDESK_MSSQL_MAJOR) assert.equal(major, Number(process.env.SQLDESK_MSSQL_MAJOR))

    await step(t, 'complex CTE, JOIN, window function, JSON and exact types', async () => {
      const [r] = await success(`CREATE TABLE dbo.sample (id bigint PRIMARY KEY, label nvarchar(100), amount decimal(28,8), payload varbinary(8));
INSERT INTO dbo.sample VALUES (1,N'中文😀;GO',12.34,0x00FF),(2,N'',NULL,NULL),(9007199254740993,NULL,12345678901234567890.12345678,0xAB);
;WITH chosen AS (SELECT id,label,amount,payload FROM dbo.sample)
SELECT a.id, b.label, a.amount, a.payload, ROW_NUMBER() OVER (ORDER BY a.id) AS n,
       JSON_VALUE(N'{"status":"ok"}','$.status') AS status
FROM chosen a JOIN chosen b ON a.id=b.id ORDER BY a.id;
SELECT id, id FROM dbo.sample WHERE 1=0;`)
      assert.deepEqual(r.rows, [
        ['1', '中文😀;GO', '12.34000000', '0x00ff', '1', 'ok'],
        ['2', '', null, null, '2', 'ok'],
        ['9007199254740993', null, '12345678901234567890.12345678', '0xab', '3', 'ok']
      ])
      assert.deepEqual(
        r.additionalResults[0].columns.map(({ name }) => name),
        ['id', 'id']
      )
      assert.deepEqual(r.additionalResults[0].rows, [])
    })

    await step(t, 'long single command and GO script reuse local session', async () => {
      const comment = '/* ' + 'regression padding '.repeat(112000) + '\nGO\n */'
      const [large] = await success(`${comment}\nDECLARE @name nvarchar(30)=N'it''s;sql'; SELECT @name;`)
      assert.deepEqual(large.rows, [["it's;sql"]])
      const blocks = Array.from({ length: 128 }, (_, n) => `INSERT INTO #script_rows VALUES (${n + 1});`)
      const results = await success(['CREATE TABLE #script_rows (n int PRIMARY KEY);', ...blocks, 'SELECT COUNT(*) AS count, SUM(n) AS total FROM #script_rows;'].join('\r\nGO -- next\r\n'), 130)
      assert.deepEqual(
        results.at(-1).rows.map((row) => row.map(String)),
        [['128', '8256']]
      )
      assert.deepEqual((await success("SELECT OBJECT_ID('tempdb..#script_rows');"))[0].rows, [[null]])
      const changed = await run('USE [master];\nGO\nSELECT DB_NAME() AS current_database;')
      assert.equal(changed.pages[0].database, 'master')
      assert.equal(changed.histories[1].schema, '')
      assert.deepEqual(changed.batch.statements[1].result.rows, [['master']])
    })

    await step(t, 'recursive data, temporal history, MERGE, APPLY, PIVOT and XML', async () => {
      const results = await success(
        `CREATE TABLE dbo.temporal_sales (
  id int PRIMARY KEY, channel nvarchar(12) NOT NULL, amount decimal(12,2) NOT NULL,
  valid_from datetime2 GENERATED ALWAYS AS ROW START HIDDEN NOT NULL,
  valid_to datetime2 GENERATED ALWAYS AS ROW END HIDDEN NOT NULL,
  PERIOD FOR SYSTEM_TIME (valid_from,valid_to)
) WITH (SYSTEM_VERSIONING=ON (HISTORY_TABLE=dbo.temporal_sales_history));
;WITH seq AS (SELECT 1 AS n UNION ALL SELECT n+1 FROM seq WHERE n<256)
INSERT dbo.temporal_sales (id,channel,amount)
SELECT n, CASE WHEN n%2=0 THEN N'web' ELSE N'store' END, n FROM seq OPTION (MAXRECURSION 0);
GO
MERGE dbo.temporal_sales AS target
USING (VALUES(1,N'store',101.50),(2,N'web',103.25)) AS source(id,channel,amount)
   ON target.id=source.id
WHEN MATCHED THEN UPDATE SET amount=source.amount
WHEN NOT MATCHED THEN INSERT(id,channel,amount) VALUES(source.id,source.channel,source.amount);
GO
;WITH extracted AS (
  SELECT s.id, tags.channel, s.amount
  FROM dbo.temporal_sales s
  CROSS APPLY OPENJSON(CONCAT(N'{"channel":"', s.channel, N'"}')) WITH(channel nvarchar(12) '$.channel') tags
), totals AS (
  SELECT id, channel, amount FROM extracted WHERE id<=4
), summary AS (
  SELECT [web], [store] FROM (SELECT channel, amount FROM totals) x
  PIVOT (SUM(amount) FOR channel IN ([web], [store])) p
)
SELECT [web], [store],
  CONVERT(nvarchar(max), (SELECT id AS [@id] FROM totals ORDER BY id FOR XML PATH('row'), ROOT('sales'), TYPE)) AS details,
  (SELECT COUNT_BIG(*) FROM dbo.temporal_sales FOR SYSTEM_TIME ALL WHERE id IN (1,2)) AS versions
FROM summary;`,
        3
      )
      const [[web, store, xml, versions]] = results[2].rows
      assert.deepEqual([web, store, versions], ['107.25', '104.50', '4'])
      assert.match(xml, /^<sales>.*<\/sales>$/)
      assert.deepEqual(
        [...xml.matchAll(/<row id="(\d+)"\s*\/>/g)].map(([, id]) => id),
        ['1', '2', '3', '4']
      )
    })

    await step(t, 'stored procedure, multiple results, version-specific SQL', async () => {
      const results = await success(
        `CREATE OR ALTER PROCEDURE dbo.fixture_proc AS
BEGIN
  SET NOCOUNT ON;
  SELECT COUNT_BIG(*) FROM dbo.sample;
  SELECT 'second' AS marker;
END;
GO
EXEC dbo.fixture_proc;`,
        2
      )
      assert.deepEqual(results[1].rows, [['3']])
      assert.deepEqual(results[1].additionalResults[0].rows, [['second']])
      const [common] = await success("SELECT STRING_AGG(label,N'|') WITHIN GROUP (ORDER BY id) FROM dbo.sample WHERE id < 3;")
      assert.deepEqual(common.rows, [['中文😀;GO|']])
      if (major >= 16 && level >= 160) {
        const [modern] = await success("SELECT STRING_AGG(CONVERT(varchar(10),value),',') WITHIN GROUP (ORDER BY value) FROM GENERATE_SERIES(1,4);")
        assert.deepEqual(modern.rows, [['1,2,3,4']])
      } else {
        const unavailable = await run('SELECT value FROM GENERATE_SERIES(1,4);\nGO\nSELECT 999;')
        assert.equal(unavailable.batch.statements.length, 1)
        assert.equal(unavailable.batch.statements[0].statementError, true)
      }
      if (major >= 17 && level >= 170) {
        const [latest] = await success(`SELECT REGEXP_SUBSTR('item-456','[0-9]+') AS matched,
          VECTOR_DISTANCE('euclidean', CAST('[1,0]' AS VECTOR(2)), CAST('[4,4]' AS VECTOR(2))) AS distance,
          CAST(N'{"status":"native"}' AS JSON) AS payload, CAST('[1,2,3]' AS VECTOR(3)) AS coordinates;`)
        const [[matched, distance, payload, coordinates]] = latest.rows
        assert.equal(matched, '456')
        assert.equal(Number(distance), 5)
        assert.deepEqual(JSON.parse(payload), { status: 'native' })
        assert.deepEqual(JSON.parse(coordinates), [1, 2, 3])
      }
    })

    await step(t, 'row and byte limits, result-set cap, read-only boundary', async () => {
      const partial = await query('SELECT id FROM dbo.sample ORDER BY id', { limit: 2 })
      assert.equal(partial.rowCount, 2)
      assert.equal(partial.truncatedBy, 'row-limit')
      const [oversized] = await success("SELECT REPLICATE(CAST('x' AS varchar(max)), 9000000) AS huge;")
      assert.equal(oversized.truncatedBy, 'oversized-row')
      assert.equal(oversized.rowPreview[0].shortened, true)
      const [many] = await success(Array.from({ length: 35 }, (_, n) => `SELECT ${n} AS n;`).join('\n'))
      assert.equal(many.additionalResults.length, 31)
      assert.equal(many.resultSetsTruncated, true)
      await assert.rejects(query('SELECT * INTO dbo.rejected FROM dbo.sample;'), (error) => error.statementError === true)
    })

    await step(t, 'commit, uncommitted rollback, error and cancellation stop later batches', async () => {
      const rejected = await run('BEGIN TRANSACTION; INSERT dbo.sample (id) VALUES (17);\nGO\nSELECT 1;')
      assert.match(rejected.batch.error, /未提交.*回滚/)
      assert.deepEqual((await success('SELECT id FROM dbo.sample WHERE id=17;'))[0].rows, [])
      const [committed] = await success('BEGIN TRANSACTION; INSERT dbo.sample (id) VALUES (18); COMMIT; SELECT id FROM dbo.sample WHERE id=18;')
      assert.deepEqual(committed.rows, [['18']])
      const failure = await run("SELECT 41;\nGO\nTHROW 50000, 'fixture failure', 1;\nGO\nINSERT dbo.sample (id) VALUES (19);")
      assert.equal(failure.batch.statements.length, 2)
      assert.ok(failure.batch.statements[1].statementError)
      assert.ok(failure.batch.statements[0].result)
      const cancelled = await run("SELECT 1;\nGO\nWAITFOR DELAY '00:00:08';\nGO\nINSERT dbo.sample (id) VALUES (19);", 1500)
      assert.equal(cancelled.batch.cancelled, true)
      assert.equal(cancelled.batch.statements.length, 2)
      assert.ok(cancelled.batch.statements[0].result)
      assert.deepEqual((await success('SELECT id FROM dbo.sample WHERE id=19;'))[0].rows, [])
    })

    await step(t, 'compile-only batch settings preserve the session without executing statements', async () => {
      await success('SET NOEXEC ON;')
      const batches = await success(
        `SET NOEXEC ON;
GO
INSERT dbo.sample (id) VALUES (20);
GO
SET NOEXEC OFF;
GO
SELECT id FROM dbo.sample WHERE id=20;`,
        4
      )
      assert.deepEqual(batches[3].rows, [])
      const plan = await success('SET SHOWPLAN_TEXT ON;\nGO\nSELECT id FROM dbo.sample;\nGO\nSET SHOWPLAN_TEXT OFF;', 3)
      assert.match(plan[1].rows[0][0], /select/i)
    })
  } finally {
    try {
      if (created) {
        await admin(`DROP DATABASE [${database}]`)
        assert.deepEqual((await admin(`SELECT name FROM sys.databases WHERE name = '${database}'`)).rows, [])
      }
    } finally {
      await api(`/connections/${connection.id}`, undefined, undefined, 'DELETE')
    }
  }
})

for (const type of ['mysql', 'postgresql']) {
  test(`${type}: real SQL window orchestration and HTTP execution`, { skip: !enabled || (enabledEngine && enabledEngine !== type), timeout: 90000 }, async (t) => {
    const name = 'sqldesk_window_' + randomUUID().replaceAll('-', '')
    const connection = await api('/connections', {
      name,
      group: 'SQL window integration',
      type,
      host: '127.0.0.1',
      port: type === 'mysql' ? Number(process.env.SQLDESK_MYSQL_PORT || 3306) : Number(process.env.SQLDESK_PG_PORT || 5432),
      username: type === 'mysql' ? 'root' : 'postgres',
      password: process.env[type === 'mysql' ? 'SQLDESK_MYSQL_PASSWORD' : 'SQLDESK_PG_PASSWORD'],
      ...(type === 'postgresql' ? { database: 'postgres' } : {})
    })
    const quote = (value) => (type === 'mysql' ? '`' + value + '`' : '"' + value + '"')
    const root = { database: type === 'mysql' ? '' : 'postgres' }
    const scope = { connectionId: connection.id, database: type === 'mysql' ? name : 'postgres', schema: type === 'mysql' ? '' : name, table: '' }
    const query = (sql, extra = {}) => api(`/connections/${connection.id}/query`, { ...scope, connectionId: undefined, table: undefined, sql, ...extra })
    let created = false
    try {
      await api(`/connections/${connection.id}/query`, { ...root, sql: `CREATE ${type === 'mysql' ? 'DATABASE' : 'SCHEMA'} ${quote(name)}`, allowWrite: true })
      created = true
      await query('CREATE TABLE sample (id BIGINT PRIMARY KEY, label VARCHAR(100), amount DECIMAL(20,4))', { allowWrite: true })
      await query("INSERT INTO sample VALUES (1, '中文;one', 12.3400), (2, '', 0), (9007199254740993, NULL, -99.0001)", { allowWrite: true })
      await query(`CREATE TABLE ${quote('odd;table')} (id INT)`, { allowWrite: true })
      const run = windowRunner(connection, scope)
      const success = async (script, count = 1) => {
        const output = await run(script)
        assert.equal(output.calls.length, 1)
        assert.equal(output.histories.length, count)
        assert.equal(output.batch.statements.length, count)
        assert.ok(
          output.histories.every((item) => item.ok),
          JSON.stringify(output.batch.statements.map(({ error }) => error))
        )
        assert.ok(output.calls.every((call) => call.id === connection.id && call.schema === (scope.schema || undefined)))
        assert.ok(output.batch.endedAt)
        return output.batch.statements.map((entry) => entry.result)
      }
      const cases = [
        ['constant', 'SELECT 1 AS n', (r) => assert.equal(r.rows[0][0], '1')],
        ['NULL and empty text', "SELECT NULL AS n, '' AS e, '中文😀;分号' AS text_value", (r) => assert.deepEqual(r.rows[0], [null, '', '中文😀;分号'])],
        ['exact BIGINT and decimal', 'SELECT id, amount FROM sample WHERE id=9007199254740993', (r) => assert.deepEqual(r.rows[0], ['9007199254740993', '-99.0001'])],
        [
          'duplicate column names',
          'SELECT id AS duplicate, amount AS duplicate FROM sample WHERE id=1',
          (r) => {
            assert.deepEqual(
              r.columns.map((c) => c.name),
              ['duplicate', 'duplicate']
            )
            assert.deepEqual(r.rows[0], ['1', '12.3400'])
          }
        ],
        [
          'empty result retains columns',
          'SELECT id, label FROM sample WHERE 1=0',
          (r) => {
            assert.equal(r.isQuery, true)
            assert.equal(r.rowCount, 0)
            assert.equal(r.columns.length, 2)
          }
        ],
        ['CTE', 'WITH chosen AS (SELECT id FROM sample WHERE id < 3) SELECT COUNT(*) AS n FROM chosen', (r) => assert.equal(r.rows[0][0], '2')],
        [
          'join and ordering',
          'SELECT a.id,b.label FROM sample a JOIN sample b ON a.id=b.id WHERE a.id<3 ORDER BY a.id DESC',
          (r) =>
            assert.deepEqual(r.rows, [
              ['2', ''],
              ['1', '中文;one']
            ])
        ],
        ['window function', 'SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS position FROM sample ORDER BY id', (r) => assert.equal(r.rows[2][1], '3')],
        ['aggregate', 'SELECT COUNT(*), MIN(amount), MAX(amount) FROM sample', (r) => assert.deepEqual(r.rows[0], ['3', '-99.0001', '12.3400'])],
        ['quoted identifier contains semicolon', `SELECT * FROM ${quote('odd;table')}`, (r) => assert.equal(r.rowCount, 0)],
        ['escaped quote', "SELECT 'it''s;SQL' AS value", (r) => assert.equal(r.rows[0][0], "it's;SQL")]
      ]
      for (const [label, sql, verify] of cases) await step(t, label, async () => verify((await success(sql))[0]))
      await step(t, 'multi-statement script preserves semicolons and comments', async () => {
        const results = await success("/* ; ignored */ SELECT 'a;b' AS v; -- ; ignored\nSELECT 2 AS n; SELECT 3 AS n;", 3)
        assert.deepEqual(
          results.map((r) => r.rows[0][0]),
          ['a;b', '2', '3']
        )
      })
      await step(t, 'SQL error stops later statements and retains the completed result', async () => {
        const output = await run('SELECT 11 AS kept; SELECT * FROM missing_window_table; SELECT 33 AS never_sent;')
        assert.equal(output.calls.length, 1)
        assert.equal(output.batch.statements[0].result.rows[0][0], '11')
        assert.match(output.batch.statements[1].error, /后续 1 条语句未执行/)
        assert.equal(output.batch.statements[1].statementError, true)
        assert.deepEqual(
          output.histories.map((h) => h.ok),
          [true, false]
        )
        assert.equal((await success('SELECT 44'))[0].rows[0][0], '44')
      })
      await step(t, 'incomplete script rejects the entire batch before sending SQL', async () => {
        const output = await run("SELECT 1; SELECT 'unclosed")
        assert.equal(output.calls.length, 0)
        assert.equal(output.histories.length, 0)
        assert.equal(output.messages[0].name, 'error')
      })
      await step(t, 'comments and whitespace send no requests', async () => {
        const output = await run(' ; -- comment\n /* empty */ ; ')
        assert.equal(output.calls.length, 0)
      })
      await step(t, 'cancellation stops the batch and permits the next run', async () => {
        const output = await run(type === 'mysql' ? 'SELECT SLEEP(3); SELECT 2;' : 'SELECT pg_sleep(3); SELECT 2;', 120)
        assert.equal(output.calls.length, 1)
        assert.equal(output.batch.cancelled, true)
        assert.equal(output.batch.error, undefined)
        assert.deepEqual(
          output.histories.map(({ ok, cancelled }) => [ok, cancelled]),
          [[false, true]]
        )
        assert.equal((await success('SELECT 55'))[0].rows[0][0], '55')
      })
      await step(t, 'manual SQL keeps returned rows and respects explicit limits', async () => {
        const sql =
          type === 'postgresql'
            ? 'SELECT generate_series(1,10000) AS n'
            : 'WITH d AS (SELECT 0 AS n UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9) SELECT a.n FROM d a CROSS JOIN d b CROSS JOIN d c CROSS JOIN d e'
        const [result] = await success(sql)
        assert.equal(result.rowCount, 10000)
        assert.equal(result.truncated, false)
        const [batchResult] = await success(`${sql}; SELECT 1`, 2)
        assert.equal(batchResult.rowCount, 10000)
        assert.equal(batchResult.truncated, false)
        const [limitedSQL] = await success(`${sql} LIMIT 5`)
        assert.equal(limitedSQL.rowCount, 5)
        assert.equal(limitedSQL.truncated, false)
        const defaultAPI = await query(sql)
        assert.equal(defaultAPI.rowCount, 1000)
        assert.equal(defaultAPI.truncatedBy, 'row-limit')
        const small = await query(sql, { limit: 5 })
        assert.equal(small.rowCount, 5)
        assert.equal(small.truncated, true)
      })
      if (type === 'mysql') {
        await step(t, 'literal session sql_mode changes backslash parsing in the window batch', async () => {
          const r = await success("SET SESSION sql_mode='NO_BACKSLASH_ESCAPES'; SELECT 'tail\\' AS literal_backslash; SET @@SESSION.sql_mode=''; SELECT 'it\\'s;SQL';", 4)
          assert.deepEqual(r[1].rows, [['tail\\']])
          assert.deepEqual(r[3].rows, [["it's;SQL"]])
        })
        await step(t, 'bulk write receipts do not create global notifications', async () => {
          const statements = Array.from({ length: 160 }, (_, index) => `SET @sql_studio_notice = ${index};`)
          const output = await run([...statements, 'SELECT @sql_studio_notice AS notice_value;'].join('\n'))
          assert.equal(output.batch.statements.length, 161)
          assert.equal(output.histories.length, 161)
          assert.ok(
            output.histories.every(({ ok }) => ok),
            output.batch.error
          )
          assert.equal(output.batch.statements.at(-1).result.rows[0][0], '159')
          assert.deepEqual(output.messages, [])
        })
        await step(t, 'restore session variables and preserve transactions across dump statements', async () => {
          const original = (await query('SELECT @@SESSION.sql_mode, @@SESSION.foreign_key_checks')).rows[0]
          const output = await success(
            `SET @sql_studio_old_sql_mode = @@SESSION.sql_mode;
             SET @sql_studio_old_fk = @@SESSION.foreign_key_checks;
             SET SESSION sql_mode = CONCAT_WS(',', @@SESSION.sql_mode, 'NO_AUTO_VALUE_ON_ZERO');
             SET FOREIGN_KEY_CHECKS = 0;
             CREATE TABLE parent(id INT PRIMARY KEY);
             CREATE TABLE child(id INT AUTO_INCREMENT PRIMARY KEY, parent_id INT, FOREIGN KEY (parent_id) REFERENCES parent(id));
             BEGIN; INSERT INTO child VALUES(0,9); COMMIT;
             INSERT INTO parent VALUES(9);
             SELECT id,parent_id FROM child;
             SET SESSION sql_mode = @sql_studio_old_sql_mode;
             SET FOREIGN_KEY_CHECKS = @sql_studio_old_fk;
             SELECT @@SESSION.sql_mode, @@SESSION.foreign_key_checks;`,
            14
          )
          assert.deepEqual(output[10].rows, [['0', '9']])
          assert.deepEqual(output[13].rows[0], original)
          const failed = await run('BEGIN; INSERT INTO parent VALUES(20); INSERT INTO parent VALUES(20); COMMIT;')
          assert.equal(failed.batch.statements.length, 3)
          assert.match(failed.batch.error, /后续 1 条语句未执行/)
          assert.deepEqual((await query('SELECT id FROM parent')).rows, [['9']])
          assert.deepEqual((await query('SELECT @@SESSION.sql_mode, @@SESSION.foreign_key_checks')).rows[0], original)
        })
        await step(t, 'truncated results retain the session and cancellation rolls back an open transaction', async () => {
          const batch = `/connections/${connection.id}/query-batch`
          const response = await fetch(base + batch, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ database: name, statements: ['SET @window_state = 42', 'SELECT 1 AS n UNION ALL SELECT 2', 'SELECT @window_state'], allowWrite: true, limit: 1 })
          })
          assert.equal(response.status, 200)
          const events = (await response.text()).trim().split('\n').map(JSON.parse)
          assert.equal(events[1].result.truncated, true)
          assert.deepEqual(events[2].result.rows, [['42']])
          assert.equal(events[3].type, 'done')
          const cancelled = await run('BEGIN; INSERT INTO parent VALUES(30); SELECT SLEEP(3); COMMIT;', 120)
          assert.equal(cancelled.batch.cancelled, true)
          assert.deepEqual(
            cancelled.histories.map(({ ok, cancelled }) => [ok, Boolean(cancelled)]),
            [
              [true, false],
              [true, false],
              [false, true]
            ]
          )
          assert.deepEqual((await query('SELECT id FROM parent')).rows, [['9']])
        })
        await step(t, 'USE changes only the originating page and subsequent request scope', async () => {
          const output = await run(`USE ${quote(name)}; SELECT DATABASE(); SELECT COUNT(*) FROM sample;`)
          assert.equal(output.calls.length, 1)
          assert.ok(
            output.histories.every((h) => h.ok),
            output.batch.error
          )
          assert.equal(output.pages[0].database, name)
          assert.equal(output.batch.statements[1].result.rows[0][0], name)
          assert.equal(output.batch.statements[2].result.rows[0][0], '3')
        })
        await step(t, 'Export-style setup, table recreation, inserts, updates and deletes execute in the window', async () => {
          const r = await success(
            "/* Export-style dump */ SET NAMES utf8mb4; SET FOREIGN_KEY_CHECKS=0; DROP TABLE IF EXISTS flow; CREATE TABLE flow(id BIGINT PRIMARY KEY,label VARCHAR(100),amount DECIMAL(20,4)); INSERT INTO flow VALUES(9007199254740993,'中文;one',12.3400),(2,'',0); SELECT * FROM flow ORDER BY id; UPDATE flow SET label='changed' WHERE id=2; DELETE FROM flow WHERE id=2; UPDATE flow SET label='none' WHERE id=2; SET FOREIGN_KEY_CHECKS=1; SELECT * FROM flow;",
            11
          )
          assert.equal(r[3].isQuery, false)
          assert.equal(r[4].affectedRows, 2)
          assert.deepEqual(r[5].rows, [
            ['2', '', '0.0000'],
            ['9007199254740993', '中文;one', '12.3400']
          ])
          assert.equal(r[6].affectedRows, 1)
          assert.equal(r[7].affectedRows, 1)
          assert.equal(r[8].affectedRows, 0)
          assert.deepEqual(r[10].rows, [['9007199254740993', '中文;one', '12.3400']])
        })
        await step(t, 'ALTER, RENAME, TRUNCATE, DROP and executable comments are not blocked', async () => {
          const r = await success(
            'ALTER TABLE flow ADD note TEXT; RENAME TABLE flow TO flow_renamed; TRUNCATE TABLE flow_renamed; SELECT COUNT(*) FROM flow_renamed; DROP TABLE flow_renamed; /*!80000 CREATE TABLE flow (id INT PRIMARY KEY,label VARCHAR(100)) */; SELECT COUNT(*) FROM flow;',
            7
          )
          assert.equal(r[3].rows[0][0], '0')
          assert.equal(r[6].rows[0][0], '0')
        })
        await step(t, 'committed writes before an error stay committed and later writes are not sent', async () => {
          const output = await run("INSERT INTO flow VALUES(10,'kept'); INSERT INTO flow VALUES(10,'duplicate'); INSERT INTO flow VALUES(11,'never');")
          assert.equal(output.batch.statements.length, 2)
          assert.match(output.batch.error, /后续 1 条语句未执行/)
          assert.deepEqual((await success('SELECT * FROM flow'))[0].rows, [['10', 'kept']])
        })
        await step(t, 'default API read requests stay separate from explicit window runs', async () => {
          for (const sql of ['CREATE TABLE blocked(id INT)', 'DROP TABLE sample', "INSERT INTO sample VALUES(3,'blocked',1)", 'SET autocommit=1']) await assert.rejects(query(sql), /只读/)
          assert.equal((await success('SHOW COLUMNS FROM sample'))[0].rowCount, 3)
          assert.equal((await success('SELECT COUNT(*) FROM sample'))[0].rows[0][0], '3')
          assert.equal((await success("SELECT '/*! literal */' AS text_value"))[0].rows[0][0], '/*! literal */')
        })
        await step(t, 'binary and JSON', async () => {
          const [result] = await success("SELECT X'00FF' AS b, JSON_EXTRACT('{\"a\":2}', '$.a') AS j")
          assert.deepEqual(result.rows[0], ['0x00ff', '2'])
        })
      } else {
        await step(t, 'window batch honors PostgreSQL session and transaction-local string modes', async () => {
          const r = await success(
            "SET standard_conforming_strings=off; SELECT 'a\\'b;c' AS quoted_value; RESET standard_conforming_strings; BEGIN; SET LOCAL standard_conforming_strings=off; SELECT 'a\\'b'; COMMIT; SELECT 'tail\\' AS literal_backslash;",
            8
          )
          assert.deepEqual(r[1].rows, [["a'b;c"]])
          assert.deepEqual(r[5].rows, [["a'b"]])
          assert.deepEqual(r[7].rows, [['tail\\']])
        })
        await step(t, 'DDL, DML, RETURNING and zero-row write feedback', async () => {
          const r = await success(
            "CREATE TABLE flow (id INT PRIMARY KEY, label TEXT); INSERT INTO flow VALUES (1,'first') RETURNING id,label; UPDATE flow SET label='second' WHERE id=1 RETURNING label; DELETE FROM flow WHERE id=1 RETURNING id; UPDATE flow SET label='none'; SELECT COUNT(*) FROM flow;",
            6
          )
          assert.equal(r[0].isQuery, false)
          assert.deepEqual(r[1].rows[0], ['1', 'first'])
          assert.deepEqual(r[2].rows[0], ['second'])
          assert.deepEqual(r[3].rows[0], ['1'])
          assert.equal(r[4].isQuery, false)
          assert.equal(r[4].affectedRows, 0)
          assert.equal(r[5].rows[0][0], '0')
        })
        await step(t, 'committed writes before an error remain committed; later writes do not run', async () => {
          const output = await run("INSERT INTO flow VALUES (10,'kept'); INSERT INTO flow VALUES (10,'duplicate'); INSERT INTO flow VALUES (11,'never');")
          assert.equal(output.calls.length, 1)
          assert.match(output.batch.error, /后续 1 条语句未执行/)
          assert.deepEqual((await success('SELECT id,label FROM flow ORDER BY id'))[0].rows, [['10', 'kept']])
        })
        await step(t, 'dollar bodies, nested comments and E strings', async () => {
          const r = await success("DO $body$ BEGIN RAISE NOTICE 'inside;body'; END $body$; /* outer /* inner ; */ still */ SELECT $tag$a;b$tag$ AS v; SELECT E'line\\nnext;end' AS v;", 3)
          assert.equal(r[0].isQuery, false)
          assert.equal(r[1].rows[0][0], 'a;b')
          assert.equal(r[2].rows[0][0], 'line\nnext;end')
        })
        await step(t, 'explicit rollback and temporary tables use the same PostgreSQL session', async () => {
          const results = await success(
            "BEGIN; CREATE TEMP TABLE window_tmp(id INT); INSERT INTO window_tmp VALUES (42); SELECT id FROM window_tmp; INSERT INTO flow VALUES (42,'rolled back'); ROLLBACK;",
            6
          )
          assert.deepEqual(results[3].rows, [['42']])
          assert.deepEqual((await success('SELECT id FROM flow WHERE id=42'))[0].rows, [])
          assert.equal((await success("SELECT to_regclass('pg_temp.window_tmp')"))[0].rows[0][0], null)
          await assert.rejects(query('BEGIN', { allowWrite: true }), /同一个 SQL 批次/)
          const unclosed = await run("BEGIN; INSERT INTO flow VALUES (43,'rolled back');")
          assert.match(unclosed.batch.error, /未提交的更改已回滚/)
          assert.deepEqual(unclosed.verifiedConnections, [connection.id])
          assert.deepEqual((await success('SELECT id FROM flow WHERE id=43'))[0].rows, [])
        })
        await step(t, 'BYTEA, JSONB, booleans and schema search path', async () => {
          const [result] = await success("SELECT decode('00ff','hex'), '{\"a\":2}'::jsonb ->> 'a', true, current_schema()")
          assert.deepEqual(result.rows[0], ['\\x00ff', '2', true, name])
        })
        await step(t, 'API remains read-only unless explicitly enabled', async () => {
          await assert.rejects(query("INSERT INTO flow VALUES (12,'blocked')"), /read.only|只读/i)
        })
      }
      await step(t, 'API rejects multiple statements in one request', async () => {
        await assert.rejects(query('SELECT 1; SELECT 2', { allowWrite: true }))
        if (type === 'mysql') {
          const batch = `/connections/${connection.id}/query-batch`
          await assert.rejects(api(batch, { database: name, statements: ['SELECT 1'] }), /显式允许写入/)
          const response = await fetch(base + batch, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ database: name, statements: ["INSERT INTO flow VALUES(99,'never'); SELECT 2", 'SELECT 3'], allowWrite: true })
          })
          const events = (await response.text()).trim().split('\n').map(JSON.parse)
          assert.equal(events.length, 2)
          assert.ok(events[0].error)
          assert.equal(events[1].type, 'done')
          assert.deepEqual((await query('SELECT id FROM flow')).rows, [['10']])
        }
      })
    } finally {
      if (created)
        await api(`/connections/${connection.id}/query`, {
          ...root,
          sql: `DROP ${type === 'mysql' ? 'DATABASE' : 'SCHEMA'} ${quote(name)}${type === 'postgresql' ? ' CASCADE' : ''}`,
          allowWrite: true
        })
      await api(`/connections/${connection.id}`, undefined, undefined, 'DELETE')
    }
  })
}
