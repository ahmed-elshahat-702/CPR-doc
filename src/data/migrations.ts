import type { SQLiteBindParams, SQLiteRunResult } from 'expo-sqlite';

export const DATABASE_NAME = 'cpr-doc.db';
export const SCHEMA_VERSION = 1;

/**
 * The small part of expo-sqlite that the repository needs.
 * Tests use the same interface with Node's built-in SQLite.
 */
export interface Database {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: SQLiteBindParams): Promise<SQLiteRunResult>;
  getFirstAsync<T>(source: string, params: SQLiteBindParams): Promise<T | null>;
  getAllAsync<T>(source: string, params: SQLiteBindParams): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

const INITIAL_SCHEMA = `
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY NOT NULL,
  startedAt INTEGER NOT NULL,
  endedAt INTEGER,
  outcome TEXT,
  protocolVersion TEXT NOT NULL,
  appVersion TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY NOT NULL,
  sessionId TEXT NOT NULL,
  type TEXT NOT NULL,
  at INTEGER NOT NULL,
  payload TEXT NOT NULL,
  seq INTEGER NOT NULL,
  FOREIGN KEY (sessionId) REFERENCES sessions(id) ON DELETE CASCADE,
  UNIQUE (sessionId, seq)
);

CREATE INDEX IF NOT EXISTS idx_events_session_seq ON events (sessionId, seq);
CREATE INDEX IF NOT EXISTS idx_sessions_startedAt ON sessions (startedAt);

CREATE TRIGGER IF NOT EXISTS events_are_append_only
BEFORE UPDATE ON events
BEGIN
  SELECT RAISE(ABORT, 'events are append-only');
END;
`;

export async function migrateDatabase(db: Database): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  const currentVersion = row?.user_version ?? 0;

  if (currentVersion > SCHEMA_VERSION) {
    throw new Error(
      `Database schema version ${currentVersion} is newer than supported version ${SCHEMA_VERSION}.`
    );
  }

  if (currentVersion === 0) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(INITIAL_SCHEMA);
      await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION};`);
    });
  }
}

export async function initializeDatabase(db: Database): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await migrateDatabase(db);
}
