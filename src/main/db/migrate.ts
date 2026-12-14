import type { Database } from 'better-sqlite3'

/** Append only. The position in this list is the schema version. */
const migrations = [
  `
  CREATE TABLE buses (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    number    TEXT NOT NULL UNIQUE,
    capacity  INTEGER NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE routes (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    shift TEXT NOT NULL CHECK (shift IN ('morning', 'day', 'college')),
    name  TEXT NOT NULL,
    UNIQUE (shift, name)
  );
  CREATE TABLE stands (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    route_id INTEGER NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    name     TEXT NOT NULL,
    boys     INTEGER NOT NULL,
    girls    INTEGER
  );
  CREATE INDEX idx_stands_route ON stands(route_id);
  `,
]

export function runMigrations(sqlite: Database): void {
  const current = sqlite.pragma('user_version', { simple: true }) as number

  for (let version = current; version < migrations.length; version++) {
    sqlite.transaction(() => {
      sqlite.exec(migrations[version])
      sqlite.pragma(`user_version = ${version + 1}`)
    })()
  }
}
