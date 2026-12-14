import Database from 'better-sqlite3'
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { app } from 'electron'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { schema } from './schema'
import { runMigrations } from './migrate'
import { defaultShifts } from './seed'
import { shifts } from './schema'

let sqlite: Database.Database | null = null
let db: BetterSQLite3Database<typeof schema> | null = null

export function initDb(): void {
  const directory = join(app.getPath('userData'), 'data')
  mkdirSync(directory, { recursive: true })

  sqlite = new Database(join(directory, 'bus.db'))
  sqlite.pragma('journal_mode = WAL')
  sqlite.pragma('foreign_keys = ON')
  runMigrations(sqlite)
  db = drizzle(sqlite, { schema })
  // Seed only while the table has never held a row, so deleted shifts stay deleted.
  if (!sqlite.prepare("SELECT 1 FROM sqlite_sequence WHERE name = 'shifts'").get()) seedShifts()
}

export function getDb(): BetterSQLite3Database<typeof schema> {
  if (!db) throw new Error('Database not initialized')
  return db
}

export function seedShifts(): void {
  getDb().insert(shifts).values(defaultShifts).run()
}

export function closeDb(): void {
  sqlite?.close()
  sqlite = null
  db = null
}
