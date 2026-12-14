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
  // Routes and stops become permanent geography; shifts own the student counts.
  // There was no real user data, so the old per-shift tables are dropped.
  `
  DROP TABLE stands;
  DROP TABLE routes;
  CREATE TABLE routes (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    name             TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name_bn          TEXT,
    color            TEXT NOT NULL DEFAULT 'blue',
    is_active        INTEGER NOT NULL DEFAULT 1,
    notes            TEXT,
    inbound_minutes  INTEGER NOT NULL DEFAULT 0,
    outbound_minutes INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE stops (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    route_id  INTEGER NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
    name      TEXT NOT NULL,
    name_bn   TEXT,
    position  INTEGER NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1
  );
  CREATE INDEX idx_stops_route ON stops(route_id);
  CREATE TABLE shifts (
    id                     INTEGER PRIMARY KEY AUTOINCREMENT,
    name                   TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name_bn                TEXT,
    sort_order             INTEGER NOT NULL DEFAULT 1,
    is_active              INTEGER NOT NULL DEFAULT 1,
    inbound_depart_school  TEXT,
    inbound_arrive_stops   TEXT,
    inbound_arrive_school  TEXT,
    school_start_time      TEXT,
    school_end_time        TEXT,
    outbound_depart_school TEXT,
    outbound_arrive_stops  TEXT,
    counts_by_gender       INTEGER NOT NULL DEFAULT 1,
    gender_mode            TEXT NOT NULL DEFAULT 'COMBINED' CHECK (gender_mode IN ('COMBINED', 'SEPARATED', 'AUTO')),
    default_overload       INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE stop_configs (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    stop_id   INTEGER NOT NULL REFERENCES stops(id) ON DELETE CASCADE,
    shift_id  INTEGER NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
    is_active INTEGER NOT NULL DEFAULT 1,
    boys      INTEGER NOT NULL DEFAULT 0,
    girls     INTEGER NOT NULL DEFAULT 0,
    UNIQUE (stop_id, shift_id)
  );
  CREATE INDEX idx_stop_configs_shift ON stop_configs(shift_id);
  `,
  // Recorded announcement clips, and where each stop is spoken in a route's clip.
  `
  CREATE TABLE audio_clips (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    type        TEXT NOT NULL CHECK (type IN ('GREETING', 'ROUTE', 'BUS', 'GENDER')),
    ref_id      TEXT NOT NULL,
    file_path   TEXT NOT NULL,
    duration_ms INTEGER NOT NULL DEFAULT 0,
    updated_at  INTEGER NOT NULL,
    UNIQUE (type, ref_id)
  );
  CREATE TABLE route_stop_timestamps (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    route_id INTEGER NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
    stop_id  INTEGER NOT NULL REFERENCES stops(id) ON DELETE CASCADE,
    start_ms INTEGER NOT NULL,
    end_ms   INTEGER NOT NULL,
    UNIQUE (route_id, stop_id)
  );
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
