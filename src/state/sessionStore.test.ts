/// <reference types="node" />
/** @jest-environment node */
import { DatabaseSync } from 'node:sqlite';

import type { SQLiteBindParams, SQLiteRunResult } from 'expo-sqlite';

import { openAppDatabase } from '../data/database';
import { initializeDatabase, type Database } from '../data/migrations';
import { restoreActiveSession, startSession } from '../data/sessionRepository';
import { useSessionStore } from './sessionStore';

jest.mock('../data/database', () => ({
  openAppDatabase: jest.fn(),
}));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { version: '1.0.0' } },
}));

const openAppDatabaseMock = openAppDatabase as jest.MockedFunction<typeof openAppDatabase>;

type BindValue = string | number | null | Uint8Array;

function positionalParams(params: SQLiteBindParams): BindValue[] {
  if (!Array.isArray(params)) {
    throw new Error('Test adapter only supports positional parameters.');
  }
  return params as BindValue[];
}

function wrapNodeDatabase(raw: DatabaseSync): Database {
  return {
    async execAsync(source) {
      raw.exec(source);
    },
    async runAsync(source, params) {
      const result = raw.prepare(source).run(...positionalParams(params));
      return {
        changes: Number(result.changes),
        lastInsertRowId: Number(result.lastInsertRowid),
      } satisfies SQLiteRunResult;
    },
    async getFirstAsync<T>(source: string, params: SQLiteBindParams): Promise<T | null> {
      const row = raw.prepare(source).get(...positionalParams(params));
      return (row as T | undefined) ?? null;
    },
    async getAllAsync<T>(source: string, params: SQLiteBindParams): Promise<T[]> {
      return raw.prepare(source).all(...positionalParams(params)) as unknown as T[];
    },
    async withTransactionAsync(task) {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

const emptyStoreState = {
  status: 'idle' as const,
  initError: null,
  db: null,
  activeSession: null,
  isStarting: false,
  startError: null,
};

describe('sessionStore', () => {
  let raw: DatabaseSync;
  let db: Database;

  beforeEach(async () => {
    raw = new DatabaseSync(':memory:');
    db = wrapNodeDatabase(raw);
    await initializeDatabase(db);

    useSessionStore.setState(emptyStoreState);
    openAppDatabaseMock.mockReset();
    openAppDatabaseMock.mockResolvedValue(db);
  });

  afterEach(() => {
    raw.close();
  });

  it('initializes from SQLite and starts a new session with START saved', async () => {
    await useSessionStore.getState().initialize();

    expect(useSessionStore.getState().status).toBe('ready');
    expect(useSessionStore.getState().activeSession).toBeNull();

    const started = await useSessionStore.getState().startNewSession();
    expect(started).toBe(true);

    const activeSession = useSessionStore.getState().activeSession;
    expect(activeSession?.session).toMatchObject({
      endedAt: null,
      outcome: null,
      protocolVersion: 'AHA 2025',
      appVersion: '1.0.0',
    });
    expect(typeof activeSession?.session.startedAt).toBe('number');
    expect(activeSession?.storedEvents).toHaveLength(1);
    expect(activeSession?.storedEvents[0]).toMatchObject({
      type: 'START',
      at: activeSession?.session.startedAt,
      seq: 1,
      payload: {},
    });

    const restored = await restoreActiveSession(db);
    expect(restored?.session.id).toBe(activeSession?.session.id);
    expect(restored?.storedEvents).toEqual(activeSession?.storedEvents);
  });

  it('restores an active session on launch and does not start a second one', async () => {
    await startSession(db, {
      id: 'restored-session',
      startEventId: 'restored-start',
      startedAt: 5_000,
      protocolVersion: 'AHA 2025',
      appVersion: '1.0.0',
    });

    await useSessionStore.getState().initialize();

    expect(useSessionStore.getState().status).toBe('ready');
    expect(useSessionStore.getState().activeSession?.session.id).toBe('restored-session');

    const result = await useSessionStore.getState().startNewSession();
    expect(result).toBe(true);
    expect(useSessionStore.getState().activeSession?.session.id).toBe('restored-session');

    const restored = await restoreActiveSession(db);
    expect(restored?.session.id).toBe('restored-session');
  });

  it('creates only one session when start is pressed twice quickly', async () => {
    await useSessionStore.getState().initialize();

    const first = useSessionStore.getState().startNewSession();
    const second = useSessionStore.getState().startNewSession();

    expect(await second).toBe(false);
    expect(await first).toBe(true);

    const count = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM sessions',
      []
    );
    expect(count?.count).toBe(1);
  });

  it('reports initialization errors and can retry', async () => {
    openAppDatabaseMock.mockRejectedValueOnce(new Error('disk full'));

    await useSessionStore.getState().initialize();
    expect(useSessionStore.getState()).toMatchObject({
      status: 'error',
      initError: 'disk full',
    });

    await useSessionStore.getState().initialize();
    expect(useSessionStore.getState()).toMatchObject({
      status: 'ready',
      initError: null,
    });
  });
});
