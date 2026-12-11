import assert from 'node:assert/strict'
import test from 'node:test'

import { objectManagement as greptimeManagement } from '../src/databases/greptimedb/objectManagement/index.ts'
import { greptimeTableDesign } from '../src/databases/greptimedb/tableDesign/index.ts'
import { mysqlObjects } from '../src/databases/mysql/objectManagement/index.ts'
import { identifier as mysqlIdentifier } from '../src/databases/mysql/query/index.ts'
import { identifier as postgresIdentifier } from '../src/databases/postgresql/query/index.ts'
import { simpleObjects as sqliteObjects } from '../src/databases/sqlite/objectManagement/index.ts'
import { simpleObjects as sqlServerObjects } from '../src/databases/sqlserver/objectManagement/index.ts'
import { tableDesign as sqlServerDesign } from '../src/databases/sqlserver/tableDesign/index.ts'
import { joinedField, splitFieldType } from '../src/databases/tableDefinition/index.ts'
import { ObjectAction } from '../src/databases/typings/objectManagement/index.ts'

const target = { connectionId: 'a', database: 'db`name', table: 'old`table' }
const values = () => ({
  name: 'new`name',
  charset: 'utf8mb4',
  collation: 'utf8mb4_general_ci',
  fields: [{ ...mysqlObjects.defaultField(), name: 'id', type: 'BIGINT', primary: true, nullable: false, autoIncrement: true }],
  confirmation: ''
})
const sql = (action, form = values(), original = [], mode = '') => mysqlObjects.sql(action, target, form, original, mode)

test('SQL Server object actions protect built-ins and quote identifiers and rename literals', () => {
  const scope = { ...target, database: 'old]db', table: "[sales].[old'item]" }
  assert.equal(sqlServerObjects.sql(ObjectAction.EditDatabase, scope, 'new]db'), 'ALTER DATABASE [old]]db] MODIFY NAME = [new]]db];')
  assert.equal(sqlServerObjects.sql(ObjectAction.RenameTable, scope, "new'item"), "EXEC sys.sp_rename @objname = N'[sales].[old''item]', @newname = N'new''item', @objtype = N'OBJECT';")
  assert.equal(sqlServerObjects.canApply(ObjectAction.DropDatabase, { ...scope, database: 'MASTER' }), false)
  assert.equal(sqlServerObjects.canApply(ObjectAction.DropSchema, { ...scope, schema: 'dbo' }), false)
})

test('SQL Server table design passes default constraint removal as a T-SQL variable', () => {
  const scope = { ...target, table: '[dbo].[orders]' }
  const original = sqlServerDesign.fields([{ name: 'amount', type: 'decimal(18,2)', nullable: 'YES', key: '', default: '((0))', extra: '', comment: '' }])
  const fields = [{ ...original[0], type: 'decimal(19,4)', defaultMode: 'expression', defaultValue: '1.5' }]
  const statement = sqlServerDesign.sql(ObjectAction.EditTable, scope, { ...values(), fields }, original)
  assert.match(statement, /DECLARE @dropDefaultSQL0 nvarchar\(max\) = N'ALTER TABLE \[dbo\]\.\[orders\] DROP CONSTRAINT ' \+ QUOTENAME\(@defaultName0\);/)
  assert.match(statement, /EXEC sys\.sp_executesql @dropDefaultSQL0;\nALTER TABLE \[dbo\]\.\[orders\] ALTER COLUMN \[amount\] decimal\(19,4\) NULL;/)
})

test('SQLite and GreptimeDB emit their own scoped object SQL', () => {
  assert.equal(sqliteObjects.sql(ObjectAction.TruncateTable, { ...target, table: 'a"b' }, ''), 'DELETE FROM main."a""b";')
  assert.equal(sqliteObjects.canApply(ObjectAction.DropTable, { ...target, table: 'sqlite_sequence' }), false)
  const mysql = greptimeManagement(mysqlIdentifier)
  const postgres = greptimeManagement(postgresIdentifier)
  assert.equal(mysql.simpleObjects.sql(ObjectAction.CreateDatabase, target, 'new`db'), 'CREATE DATABASE `new``db`;')
  assert.equal(postgres.simpleObjects.sql(ObjectAction.RenameTable, { ...target, table: 'a"b' }, 'next'), 'ALTER TABLE "a""b" RENAME "next";')
  const designer = greptimeTableDesign(postgresIdentifier)
  const create = designer.sql(ObjectAction.CreateTable, target, { ...values(), fields: designer.initialFields() }, [])
  assert.match(create, /"ts" TIMESTAMP\(3\) NOT NULL/)
  assert.match(create, /TIME INDEX \("ts"\)/)
})

test('object SQL quotes its explicit target; database names are independent of the active page', () => {
  assert.equal(sql(ObjectAction.DropDatabase), 'DROP DATABASE `db``name`;')
  assert.equal(sql(ObjectAction.DropTable), 'DROP TABLE `db``name`.`old``table`;')
  assert.equal(sql(ObjectAction.TruncateTable), 'TRUNCATE TABLE `db``name`.`old``table`;')
  assert.equal(sql(ObjectAction.RenameTable), 'RENAME TABLE `db``name`.`old``table` TO `db``name`.`new``name`;')
  assert.equal(sql(ObjectAction.CreateDatabase), 'CREATE DATABASE `new``name` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;')
  assert.match(sql(ObjectAction.CreateTable), /^CREATE TABLE `db``name`\.`new``name`/)
})
test('field definitions reject SQL fragments, invalid keys and duplicate names', () => {
  let input = values()
  input.fields[0].type = 'INT); DROP TABLE secrets; --'
  assert.throws(() => sql(ObjectAction.CreateTable, input), /特殊定义/)
  input = values()
  input.fields[0].nullable = true
  assert.throws(() => sql(ObjectAction.CreateTable, input), /主键字段/)
  input = values()
  input.fields.push({ ...input.fields[0], name: 'ID', autoIncrement: false })
  assert.throws(() => sql(ObjectAction.CreateTable, input), /重复/)
  input = values()
  input.fields[0].defaultMode = 'expression'
  input.fields[0].defaultValue = 'CURRENT_TIMESTAMP; DROP DATABASE x'
  assert.throws(() => sql(ObjectAction.CreateTable, input), /仅支持/)
  input = values()
  input.charset = 'utf8mb4;DROP DATABASE x'
  assert.throws(() => sql(ObjectAction.CreateDatabase, input), /请选择/)
})
test('comments and string defaults respect the loaded SQL mode', () => {
  const input = values()
  input.fields[0].comment = "quote' slash\\"
  const normal = sql(ObjectAction.CreateTable, input)
  assert.ok(normal.includes("COMMENT 'quote'' slash\\\\'"))
  const noEscape = sql(ObjectAction.CreateTable, input, [], 'STRICT_TRANS_TABLES,NO_BACKSLASH_ESCAPES')
  assert.ok(noEscape.includes("COMMENT 'quote'' slash\\'"))
})
test('ALTER preserves untouched fields and does not recreate tables or secondary indexes', () => {
  const original = mysqlObjects.fields([
    { name: 'id', type: 'bigint', nullable: 'NO', key: 'PRI', default: null, extra: 'auto_increment', comment: '' },
    { name: 'title', type: 'varchar(50)', nullable: 'YES', key: 'UNI', default: null, extra: '', comment: '' }
  ])
  const input = values()
  input.fields = structuredClone(original)
  input.fields[1].comment = 'new comment'
  const statement = sql(ObjectAction.EditTable, input, original)
  assert.match(statement, /CHANGE COLUMN `title`/)
  assert.doesNotMatch(statement, /CHANGE COLUMN `id`|DROP TABLE|CREATE TABLE|DROP INDEX/)
  input.fields = structuredClone(original)
  assert.throws(() => sql(ObjectAction.EditTable, input, original), /没有变化/)
})

test('metadata types match design choices without losing precision or changing opaque type literals', () => {
  const types = ['bigint unsigned', 'datetime', 'decimal(19,4)', 'varchar(80)', "enum('KeepCase','lower')"]
  const original = mysqlObjects.fields(types.map((type, i) => ({ name: 'c' + i, type, nullable: 'YES', key: '', default: null, extra: '', comment: '' })))
  assert.deepEqual(
    original.map((field) => field.type),
    ['BIGINT UNSIGNED', 'DATETIME', 'DECIMAL(19,4)', 'VARCHAR(80)', types[4]]
  )
  assert.equal(original[4].locked, true)
  const input = values()
  input.fields = structuredClone(original)
  input.fields[1].type = mysqlObjects.fieldTypes.find((type) => type === 'DATETIME')
  assert.throws(() => sql(ObjectAction.EditTable, input, original), /没有变化/)
})
test('designer round-trips type parameters and preserves valid suffixes and opaque types', () => {
  for (const type of ['decimal(19, 4) unsigned', 'timestamp(3) with time zone', 'NUMBER(*,-2)', 'nvarchar(max)', "enum('A','B')"]) {
    const original = { ...mysqlObjects.defaultField(), type }
    assert.equal(joinedField({ ...original, ...splitFieldType(type) }, original).type, type)
  }
  const type = 'timestamp(3) with time zone'
  assert.deepEqual(splitFieldType(type), { type: 'timestamp with time zone', length: '3', scale: undefined })
  assert.equal(joinedField({ ...mysqlObjects.defaultField(), ...splitFieldType(type), length: '6' }).type, 'timestamp(6) with time zone')
})
test('column collations are preserved while unsupported generated definitions remain locked', () => {
  const columns = [{ name: 'code', type: 'varchar(50)', nullable: 'YES', key: '', default: null, extra: '', comment: '' }]
  const fields = mysqlObjects.fields(columns, 'CREATE TABLE `t` (\n  `code` varchar(50) COLLATE utf8mb4_bin DEFAULT NULL\n)')
  assert.equal(fields[0].locked, false)
  assert.equal(fields[0].collation, 'utf8mb4_bin')
  const collated = values()
  collated.fields = structuredClone(fields)
  collated.fields[0].comment = 'keep collation'
  assert.match(sql(ObjectAction.EditTable, collated, fields), /COLLATE utf8mb4_bin/)
  fields[0].locked = true
  const input = values()
  input.fields = structuredClone(fields)
  input.fields[0].name = 'renamed'
  assert.throws(() => sql(ObjectAction.EditTable, input, fields), /特殊字段/)
  input.fields = []
  assert.throws(() => sql(ObjectAction.EditTable, input, fields), /至少/)
  assert.equal(mysqlObjects.fields([{ ...columns[0], extra: 'VIRTUAL GENERATED' }])[0].locked, true)
})
test('timestamp defaults are expressions only for temporal columns; structure dumps contain no destructive statements', () => {
  const base = { name: 'v', type: 'varchar(50)', nullable: 'YES', key: '', default: 'CURRENT_TIMESTAMP', extra: '', comment: '' }
  assert.equal(mysqlObjects.fields([base])[0].defaultMode, 'literal')
  assert.equal(mysqlObjects.fields([{ ...base, type: 'timestamp', extra: 'DEFAULT_GENERATED' }])[0].defaultMode, 'expression')
  const dump = mysqlObjects.dump('db`name', 't', 'CREATE TABLE `t` (`id` INT);')
  assert.match(dump, /USE `db``name`;/)
  assert.match(dump, /CREATE TABLE/)
  assert.doesNotMatch(dump, /DROP|INSERT/)
})

test('key replacement and column removal are one ALTER and preserve other constraints', () => {
  const original = mysqlObjects.fields([
    { name: 'id', type: 'bigint', nullable: 'NO', key: 'PRI', default: null, extra: 'auto_increment', comment: '' },
    { name: 'title', type: 'varchar(50)', nullable: 'YES', key: 'UNI', default: null, extra: '', comment: '' }
  ])
  const input = values()
  input.fields = [structuredClone(original[1]), { ...mysqlObjects.defaultField(), name: 'new_id', type: 'BIGINT', primary: true, nullable: false, autoIncrement: true }]
  const statement = sql(ObjectAction.EditTable, input, original)
  assert.match(statement, /ALTER TABLE.*\n  DROP PRIMARY KEY,\n  DROP COLUMN `id`,/)
  assert.match(statement, /ADD PRIMARY KEY \(`new_id`\)/)
  assert.doesNotMatch(statement, /DROP INDEX|CREATE TABLE/)
})
test('view deletion uses DROP VIEW; unchanged rename and invalid NULL defaults are rejected', () => {
  assert.equal(mysqlObjects.sql(ObjectAction.DropTable, { ...target, view: true }, values(), [], ''), 'DROP VIEW `db``name`.`old``table`;')
  const input = values()
  input.name = target.table
  assert.throws(() => sql(ObjectAction.RenameTable, input), /原名称相同/)
  input.fields[0].defaultMode = 'null'
  assert.throws(() => sql(ObjectAction.CreateTable, input), /不允许 NULL/)
})

test('BIT literals are generated as bits; opaque existing binary defaults cannot be silently rewritten', () => {
  const input = values()
  input.fields = [{ ...mysqlObjects.defaultField(), name: 'flag', type: 'BIT(1)', defaultMode: 'literal', defaultValue: '1' }]
  assert.match(sql(ObjectAction.CreateTable, input), /DEFAULT b'1'/)
  input.fields[0].defaultValue = '2'
  assert.throws(() => sql(ObjectAction.CreateTable, input), /二进制位/)
  const column = { name: 'flag', type: 'bit(1)', nullable: 'YES', key: '', default: "b'1'", extra: '', comment: '' }
  assert.equal(mysqlObjects.fields([column])[0].locked, true)
})

test('long-lived table designers ignore the volatile table auto-increment counter but detect schema changes', () => {
  const a = "CREATE TABLE `t` (\n `id` bigint COMMENT 'AUTO_INCREMENT=1'\n) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4;"
  assert.equal(mysqlObjects.sameDefinition(a, a.replace('AUTO_INCREMENT=10', 'AUTO_INCREMENT=11')), true)
  assert.equal(mysqlObjects.sameDefinition(a, a.replace('bigint', 'int')), false)
  assert.equal(mysqlObjects.sameDefinition(a, a.replace("COMMENT 'AUTO_INCREMENT=1'", "COMMENT 'AUTO_INCREMENT=2'")), false)
})
