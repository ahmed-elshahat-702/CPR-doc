/// <reference types="node" />
/** @jest-environment node */
import { DatabaseSync } from 'node:sqlite';

import type { SQLiteBindParams, SQLiteRunResult } from 'expo-sqlite';

import { openAppDatabase } from '../data/database';
import { initializeDatabase, type Database } from '../data/migrations';
import {
  appendEvent,
  restoreActiveSession,
  startSession,
} from '../data/sessionRepository';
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
  isSavingEvent: false,
  actionError: null,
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

  it('saves adrenaline to SQLite before updating the screen state', async () => {
    await useSessionStore.getState().initialize();
    await useSessionStore.getState().startNewSession();
    const started = useSessionStore.getState().activeSession;

    const saved = await useSessionStore.getState().logAdrenaline();
    expect(saved).toBe(true);

    const activeSession = useSessionStore.getState().activeSession;
    expect(activeSession?.storedEvents).toHaveLength(2);
    expect(activeSession?.storedEvents[1]).toMatchObject({
      sessionId: started?.session.id,
      type: 'EPINEPHRINE',
      payload: { doseMg: 1 },
      seq: 2,
    });
    expect(activeSession?.storedEvents[1].at).toBeGreaterThanOrEqual(
      started?.session.startedAt ?? 0
    );
    expect(activeSession?.state.events).toHaveLength(2);
    expect(activeSession?.state.events[1]).toEqual(activeSession?.storedEvents[1]);

    const restored = await restoreActiveSession(db);
    expect(restored?.storedEvents).toHaveLength(2);
    expect(restored?.storedEvents[1]).toMatchObject({
      type: 'EPINEPHRINE',
      payload: { doseMg: 1 },
      seq: 2,
    });
  });

  it('logs only one adrenaline dose when the button is pressed twice quickly', async () => {
    await useSessionStore.getState().initialize();
    await useSessionStore.getState().startNewSession();

    const first = useSessionStore.getState().logAdrenaline();
    const second = useSessionStore.getState().logAdrenaline();

    expect(await second).toBe(false);
    expect(await first).toBe(true);

    const activeSession = useSessionStore.getState().activeSession;
    const adrenalineEvents = activeSession?.storedEvents.filter(
      (event) => event.type === 'EPINEPHRINE'
    );
    expect(adrenalineEvents).toHaveLength(1);

    const row = await db.getFirstAsync<{ count: number }>(
      "SELECT COUNT(*) AS count FROM events WHERE type = 'EPINEPHRINE'",
      []
    );
    expect(row?.count).toBe(1);
  });

  it('does not update the screen when saving the event fails', async () => {
    await useSessionStore.getState().initialize();
    await useSessionStore.getState().startNewSession();
    const started = useSessionStore.getState().activeSession;
    if (!started) {
      throw new Error('Expected an active session.');
    }

    await appendEvent(db, {
      id: 'end-out-of-band',
      sessionId: started.session.id,
      type: 'END',
      at: started.session.startedAt + 10_000,
      payload: { outcome: 'STOPPED' },
      seq: 2,
    });

    const saved = await useSessionStore.getState().logAdrenaline();
    expect(saved).toBe(false);
    expect(useSessionStore.getState().actionError).toBeTruthy();
    expect(useSessionStore.getState().isSavingEvent).toBe(false);
    expect(useSessionStore.getState().activeSession?.storedEvents).toHaveLength(1);
    expect(useSessionStore.getState().activeSession?.state.events).toHaveLength(1);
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
