import assert from 'node:assert/strict'
import test from 'node:test'

import { stripHistoryMarkers } from '../src/databases/mysql/history/index.ts'
import { identifier, tableDataSQL } from '../src/databases/mysql/query/index.ts'
import { isSQLColumn } from '../src/databases/mysql/resultSQL/index.ts'
import { splitSQLStatements, useDatabaseSQL } from '../src/databases/mysql/statements/index.ts'

test('recognizes SQL definitions and statement result columns without treating ordinary metadata as SQL', () => {
  for (const name of [
    'DDL',
    'Create Table',
    'Create View',
    'Create Database',
    'Create Procedure',
    'Create Function',
    'Create Trigger',
    'Create Event',
    'SQL Original Statement',
    'Statement',
    'VIEW_DEFINITION',
    'ROUTINE_DEFINITION',
    'ACTION_STATEMENT',
    'EVENT_DEFINITION',
    'SQL_TEXT',
    'SQL',
    'Query',
    '  create_table  '
  ]) {
    assert.equal(isSQLColumn(name), true, name)
  }
  for (const name of ['Table', 'View', 'Database', 'Field', 'Type', 'Default', 'Comment', 'Info', 'sql_mode', 'character_set_client', 'description', '']) {
    assert.equal(isSQLColumn(name), false, name)
  }
})

test('MySQL table preview keeps its target explicit and escapes identifiers', () => {
  assert.equal(identifier('db`name'), '`db``name`')
  assert.equal(tableDataSQL('db`name', 'table`name'), 'SELECT * FROM `db``name`.`table``name` LIMIT 1000;')
})

test('splits complete scripts and selected fragments, ignoring empty statements', () => {
  assert.deepEqual(splitSQLStatements('SELECT 1;\nSELECT 2;'), ['SELECT 1;', 'SELECT 2;'])
  assert.deepEqual(splitSQLStatements(' ; SELECT 1;;\nSELECT 2'), ['SELECT 1;', 'SELECT 2'])
})

test('preserves semicolons inside strings and quoted identifiers', () => {
  const sql = "SELECT 'a;b', \"c;d\", `a;b`; SELECT 'it''s;ok';"
  assert.deepEqual(splitSQLStatements(sql), ['SELECT \'a;b\', "c;d", `a;b`;', "SELECT 'it''s;ok';"])
  assert.deepEqual(splitSQLStatements("SELECT 'a\\';b'; SELECT 2;"), ["SELECT 'a\\';b';", 'SELECT 2;'])
  assert.deepEqual(splitSQLStatements('SELECT `a``;b`; SELECT 2;'), ['SELECT `a``;b`;', 'SELECT 2;'])
  assert.deepEqual(splitSQLStatements('SELECT * FROM `ends\\`; SELECT 2;'), ['SELECT * FROM `ends\\`;', 'SELECT 2;'])
})

test('literal session sql_mode changes quoting for subsequent MySQL statements only', () => {
  const backslash = "SELECT 'tail\\' AS literal_backslash;"
  const escaped = "SELECT 'it\\'s;SQL';"
  for (const setMode of [
    "SET SESSION sql_mode='NO_BACKSLASH_ESCAPES';",
    "/* ordinary */ SET /* scope */ LOCAL sql_mode := 'STRICT_TRANS_TABLES, no_backslash_escapes';",
    "SET @@SESSION.sql_mode = 'NO_BACKSLASH_ESCAPES';",
    "SET @@sql_mode = 'NO_BACKSLASH_ESCAPES';"
  ]) {
    const restore = "SET sql_mode='';"
    assert.deepEqual(splitSQLStatements([setMode, backslash, restore, escaped].join('\n')), [setMode, backslash, restore, escaped])
  }
  for (const ignored of ["SET GLOBAL sql_mode='NO_BACKSLASH_ESCAPES';", "/*!99999 SET sql_mode='NO_BACKSLASH_ESCAPES' */;", "SELECT 'SET sql_mode=''NO_BACKSLASH_ESCAPES''';"]) {
    assert.deepEqual(splitSQLStatements(ignored + ' ' + escaped), [ignored, escaped])
  }
  assert.throws(() => splitSQLStatements(backslash), /未闭合/)
  assert.throws(() => splitSQLStatements("SET sql_mode='NO_BACKSLASH_ESCAPES'; SELECT 'unfinished"), /未闭合/)
})

test('ANSI and ANSI_QUOTES change double-quoted identifiers without changing string escapes', () => {
  const alias = 'SELECT 17 AS "trail\\";'
  const string = "SELECT 'it\\'s;SQL';"
  const doubleQuotedString = 'SELECT "it\\"s;SQL";'
  for (const mode of ['ANSI', 'STRICT_TRANS_TABLES, ansi_quotes']) {
    const statements = [`SET SESSION sql_mode='${mode}';`, alias, string, "SET SESSION sql_mode='';", doubleQuotedString]
    assert.deepEqual(splitSQLStatements(statements.join('\n')), statements)
  }
  const statements = ["SET SESSION sql_mode='ANSI_QUOTES,NO_BACKSLASH_ESCAPES';", alias, "SELECT 'trail\\';"]
  assert.deepEqual(splitSQLStatements(statements.join('\n')), statements)
})

test('preserves comments and ignores their delimiters and quotes', () => {
  assert.deepEqual(splitSQLStatements("-- 历史记录 ; '\nSELECT 1; # comment ;\nSELECT 2; /* ; */"), ["-- 历史记录 ; '\nSELECT 1;", '# comment ;\nSELECT 2;'])
  assert.deepEqual(splitSQLStatements("/* ; ' */ SELECT 1; -- tail ;"), ["/* ; ' */ SELECT 1;"])
  assert.deepEqual(splitSQLStatements('SELECT 1--2; SELECT 3;'), ['SELECT 1--2;', 'SELECT 3;'])
  assert.deepEqual(splitSQLStatements('SELECT 1;--\r\nSELECT 2;'), ['SELECT 1;', '--\r\nSELECT 2;'])
  assert.deepEqual(splitSQLStatements('SELECT 1;-- comment\rSELECT 2;\nSELECT 3;'), ['SELECT 1;', '-- comment\rSELECT 2;\nSELECT 3;'])
})

test('MySQL client delimiters preserve complete routines and ignore directives inside SQL', () => {
  const routine = "CREATE PROCEDURE example() BEGIN SELECT 'value;$$'; /* $$ */ SELECT 2; END"
  const script = ['/*', 'DELIMITER ignored', '*/', '  DELIMITER $$', routine + '$$', 'DELIMITER ;', "SELECT 'DELIMITER //';"].join('\r\n')
  assert.deepEqual(splitSQLStatements(script), [routine, "SELECT 'DELIMITER //';"])
  assert.throws(() => splitSQLStatements('DELIMITER\nSELECT 1;'), /有效的 SQL 分隔符/)
})

test('does not execute whitespace or ordinary comments as statements', () => {
  for (const sql of ['', '  ; ; ', '-- comment ;', '# comment ;', '/* comment ; */; -- tail']) assert.deepEqual(splitSQLStatements(sql), [])
  assert.deepEqual(splitSQLStatements('/*!80000 SELECT 1 */;'), ['/*!80000 SELECT 1 */;'])
})

test('line-leading comments without spaces are skipped or normalized without changing subtraction and literals', () => {
  const comment = `-- 打印执行与运营管理扩展表
--CREATE TABLE IF NOT EXISTS oa_print_task (
--    id BIGINT PRIMARY KEY,
--    create_by BIGINT NULL, create_time DATETIME NULL,
--    KEY idx_print_task_apply (apply_id)
--);`
  assert.deepEqual(splitSQLStatements(comment), [])
  assert.deepEqual(splitSQLStatements('--CREATE TABLE ignored (id INT);\nSELECT 1;'), ['-- CREATE TABLE ignored (id INT);\nSELECT 1;'])
  assert.deepEqual(splitSQLStatements("SELECT 1\n  --comment; '\n;SELECT 3;"), ["SELECT 1\n  -- comment; '\n;", 'SELECT 3;'])
  assert.deepEqual(splitSQLStatements("SELECT 1--2, '--CREATE', `--column`;"), ["SELECT 1--2, '--CREATE', `--column`;"])
})

test('rejects an incomplete script before any statement is submitted', () => {
  for (const sql of ["SELECT 1; SELECT 'unfinished", 'SELECT "unfinished', 'SELECT `unfinished', 'SELECT 1; /* unfinished']) {
    assert.throws(() => splitSQLStatements(sql), /未闭合/)
  }
})

test('history markers never accumulate across save and load cycles', () => {
  let sql = 'SELECT 1;'
  for (let cycle = 0; cycle < 3; cycle++) sql = stripHistoryMarkers(`-- 历史记录\n${sql}`)
  assert.equal(sql, 'SELECT 1;')
  assert.equal(stripHistoryMarkers('-- 历史记录\n-- 历史记录\nSELECT 1;\n\n-- 历史记录\nSELECT 2;'), 'SELECT 1;\n\nSELECT 2;')
  assert.equal(stripHistoryMarkers('\uFEFF  -- 历史记录 \r\nSELECT 1;\r\n\t-- 历史记录\r\nSELECT 2;'), 'SELECT 1;\r\nSELECT 2;')
})

test('history cleanup preserves SQL literals, quoted identifiers, and ordinary comments', () => {
  assert.equal(stripHistoryMarkers('SELECT * FROM `ends\\`;\n-- 历史记录\nSELECT 2;'), 'SELECT * FROM `ends\\`;\nSELECT 2;')
  for (const sql of [
    "SELECT 'first\n-- 历史记录\nlast';",
    'SELECT "first\n-- 历史记录\nlast";',
    'SELECT `first\n-- 历史记录\nlast`;',
    "SELECT 'it\\'s\n-- 历史记录\nlast';",
    "SELECT 'it''s\n-- 历史记录\nlast';",
    '/*\n-- 历史记录\n*/ SELECT 1;',
    '-- 历史记录: 用户说明\nSELECT 1; -- 历史记录',
    '# -- 历史记录\nSELECT 1;'
  ])
    assert.equal(stripHistoryMarkers(`-- 历史记录\n${sql}`), sql)
})

test('USE extracts only a complete database switch, preserving quoted names and comments', () => {
  assert.equal(useDatabaseSQL('-- comment\rUSE db'), undefined)
  for (const [sql, database] of [
    ['use qianguanguan;', 'qianguanguan'],
    ['USE `a``b;中文`;', 'a`b;中文'],
    ['-- history\nUSE /* database */ `db name`; # tail', 'db name'],
    ['USE 中文库', '中文库']
  ])
    assert.equal(useDatabaseSQL(sql), database)
  for (const sql of ["SELECT 'USE wrong'", '-- USE wrong', 'USE db; SELECT 1', 'USEdb', 'USE', 'USE /*!80000 db */', 'USE `broken', 'USE "metrics"']) assert.equal(useDatabaseSQL(sql), undefined, sql)
})

test('GreptimeDB script mode splits SQL and TQL with ANSI line comments and quoted names', () => {
  const script = `--comment;\nUSE "metrics"; SELECT 'a;b'; TQL EVAL (0, 10, '5s') vector(1);`
  const statements = splitSQLStatements(script, [], { ansi: true })
  assert.deepEqual(statements, ['--comment;\nUSE "metrics";', "SELECT 'a;b';", "TQL EVAL (0, 10, '5s') vector(1);"])
  assert.equal(useDatabaseSQL(statements[0], { ansi: true }), 'metrics')
  assert.equal(useDatabaseSQL('USE `other`; --tail', { ansi: true }), 'other')
  assert.equal(useDatabaseSQL('USE /* name */ "a""b;中文"; --tail', { ansi: true }), 'a"b;中文')
  assert.equal(useDatabaseSQL('USE "metrics"; SELECT 1', { ansi: true }), undefined)
  assert.equal(useDatabaseSQL('USE "metrics" /* done */ SELECT /* tail */', { ansi: true }), undefined)
})
