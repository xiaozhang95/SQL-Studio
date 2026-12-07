import { closeSync, openSync, readFileSync, unlinkSync } from 'node:fs'
import { resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

const databasePath = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('sql_studio_demo.sqlite', import.meta.url))
const fixture = readFileSync(new URL('init.sql', import.meta.url), 'utf8')
const file = openSync(databasePath, 'wx')

try {
  closeSync(file)
  const database = new DatabaseSync(databasePath)
  try {
    database.exec(fixture)
  } finally {
    database.close()
  }
} catch (error) {
  unlinkSync(databasePath)
  throw error
}

console.log(databasePath)
