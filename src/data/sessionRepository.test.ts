/// <reference types="node" />
/** @jest-environment node */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import type { SQLiteBindParams, SQLiteRunResult } from 'expo-sqlite';

import type {
  AntiarrhythmicEvent,
  AppEvent,
  AirwayEvent,
  CauseCheckEvent,
  EpinephrineEvent,
  Etco2Event,
  RhythmEvent,
  RoscEvent,
  ShockEvent,
  StartEvent,
  VoidEvent,
} from '../domain/events';
import { initializeDatabase, type Database } from './migrations';
import {
  appendEvent,
  appendEvents,
  deleteSession,
  flagSessionClockBackwards,
  listEndedSessions,
  loadSessionById,
  restoreActiveSession,
  startSession,
  type StartSessionInput,
} from './sessionRepository';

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

function openTestDatabase(fileName = ':memory:') {
  const raw = new DatabaseSync(fileName);
  return { raw, db: wrapNodeDatabase(raw) };
}

const sessionInput: StartSessionInput = {
  id: 'session-1',
  startEventId: 'event-start',
  startedAt: 1_000,
  protocolVersion: 'AHA 2025',
  appVersion: '1.0.0',
};

const startEvent: StartEvent = {
  id: sessionInput.startEventId,
  sessionId: sessionInput.id,
  type: 'START',
  at: sessionInput.startedAt,
  payload: {},
  seq: 1,
};

describe('database migrations', () => {
  it('creates the latest schema version and is safe to run again', async () => {
    const { db, raw } = openTestDatabase();
    try {
      await initializeDatabase(db);

      const version = await db.getFirstAsync<{ user_version: number }>(
        'PRAGMA user_version',
        []
      );
      expect(version?.user_version).toBe(3);

      const tables = await db.getAllAsync<{ name: string }>(
        `SELECT name FROM sqlite_master
         WHERE type = 'table' AND name IN ('sessions', 'events', 'settings')
         ORDER BY name`,
        []
      );
      expect(tables.map((table) => table.name)).toEqual([
        'events',
        'sessions',
        'settings',
      ]);

      await initializeDatabase(db);
      const versionAfterSecondRun = await db.getFirstAsync<{ user_version: number }>(
        'PRAGMA user_version',
        []
      );
      expect(versionAfterSecondRun?.user_version).toBe(3);
    } finally {
      raw.close();
    }
  });

  it('upgrades a version 1 database without losing saved sessions', async () => {
    const { db, raw } = openTestDatabase();
    try {
      raw.exec(`
        CREATE TABLE sessions (
          id TEXT PRIMARY KEY NOT NULL,
          startedAt INTEGER NOT NULL,
          endedAt INTEGER,
          outcome TEXT,
          protocolVersion TEXT NOT NULL,
          appVersion TEXT NOT NULL
        );
        INSERT INTO sessions (id, startedAt, protocolVersion, appVersion)
        VALUES ('old-session', 500, 'AHA 2025', '1.0.0');
        PRAGMA user_version = 1;
      `);

      await initializeDatabase(db);

      const version = await db.getFirstAsync<{ user_version: number }>(
        'PRAGMA user_version',
        []
      );
      expect(version?.user_version).toBe(3);

      const columns = await db.getAllAsync<{ name: string }>(
        'PRAGMA table_info(sessions)',
        []
      );
      expect(columns.map((column) => column.name)).toContain('clockBackwardsAt');

      const settingsTable = await db.getFirstAsync<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'settings'",
        []
      );
      expect(settingsTable?.name).toBe('settings');

      const oldSession = await db.getFirstAsync<{ id: string; clockBackwardsAt: number | null }>(
        'SELECT id, clockBackwardsAt FROM sessions WHERE id = ?',
        ['old-session']
      );
      expect(oldSession).toEqual({ id: 'old-session', clockBackwardsAt: null });
    } finally {
      raw.close();
    }
  });
});

describe('sessionRepository', () => {
  let raw: DatabaseSync;
  let db: Database;

  beforeEach(async () => {
    const opened = openTestDatabase();
    raw = opened.raw;
    db = opened.db;
    await initializeDatabase(db);
  });

  afterEach(() => {
    raw.close();
  });

  it('starts a session atomically and restores the active session', async () => {
    const started = await startSession(db, sessionInput);

    expect(started.session).toEqual({
      id: 'session-1',
      startedAt: 1_000,
      endedAt: null,
      outcome: null,
      protocolVersion: 'AHA 2025',
      appVersion: '1.0.0',
      clockBackwardsAt: null,
    });
    expect(started.storedEvents).toEqual([startEvent]);
    expect(started.state).toMatchObject({
      sessionId: 'session-1',
      startedAt: 1_000,
      endedAt: null,
      events: [startEvent],
    });

    const restored = await restoreActiveSession(db);
    expect(restored).toEqual(started);
  });

  it('returns null when there is no active session', async () => {
    expect(await restoreActiveSession(db)).toBeNull();
  });

  it('flags a backwards clock once and keeps the first timestamp', async () => {
    await startSession(db, sessionInput);

    await flagSessionClockBackwards(db, sessionInput.id, 2_000);
    await flagSessionClockBackwards(db, sessionInput.id, 9_000);

    const restored = await restoreActiveSession(db);
    expect(restored?.session.clockBackwardsAt).toBe(2_000);
  });

  it('rolls back the session row if the START event cannot be saved', async () => {
    const first = await startSession(db, sessionInput);

    await expect(
      startSession(db, { ...sessionInput, id: 'session-2' })
    ).rejects.toThrow();

    const orphan = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM sessions WHERE id = ?',
      ['session-2']
    );
    expect(orphan?.count).toBe(0);
    expect(await restoreActiveSession(db)).toEqual(first);
  });

  it('round-trips every event type, keeps VOID rows, and folds them out of state', async () => {
    await startSession(db, sessionInput);

    const rhythm: RhythmEvent = {
      id: 'event-rhythm',
      sessionId: sessionInput.id,
      type: 'RHYTHM',
      at: 101_000,
      payload: { rhythm: 'VF_PVT' },
      seq: 2,
    };
    const shock: ShockEvent = {
      id: 'event-shock',
      sessionId: sessionInput.id,
      type: 'SHOCK',
      at: 102_000,
      payload: { energyJ: 200 },
      seq: 3,
    };
    const epinephrine: EpinephrineEvent = {
      id: 'event-epi',
      sessionId: sessionInput.id,
      type: 'EPINEPHRINE',
      at: 103_000,
      payload: { doseMg: 1 },
      seq: 4,
    };
    const antiarrhythmic: AntiarrhythmicEvent = {
      id: 'event-amio',
      sessionId: sessionInput.id,
      type: 'ANTIARRHYTHMIC',
      at: 104_000,
      payload: { drug: 'AMIODARONE', doseNumber: 1 },
      seq: 5,
    };
    const airway: AirwayEvent = {
      id: 'event-airway',
      sessionId: sessionInput.id,
      type: 'AIRWAY',
      at: 105_000,
      payload: { airway: 'ETT' },
      seq: 6,
    };
    const etco2: Etco2Event = {
      id: 'event-etco2',
      sessionId: sessionInput.id,
      type: 'ETCO2',
      at: 106_000,
      payload: { etco2MmHg: 32 },
      seq: 7,
    };
    const causeCheck: CauseCheckEvent = {
      id: 'event-causes',
      sessionId: sessionInput.id,
      type: 'CAUSE_CHECK',
      at: 107_000,
      payload: { checkedCauseIds: ['hypoxia', 'hypovolemia'] },
      seq: 8,
    };
    const rosc: RoscEvent = {
      id: 'event-rosc',
      sessionId: sessionInput.id,
      type: 'ROSC',
      at: 108_000,
      payload: {},
      seq: 9,
    };
    const undoRosc: VoidEvent = {
      id: 'event-undo',
      sessionId: sessionInput.id,
      type: 'VOID',
      at: 109_000,
      payload: { targetEventId: rosc.id },
      seq: 10,
    };

    const events: AppEvent[] = [
      rhythm,
      shock,
      epinephrine,
      antiarrhythmic,
      airway,
      etco2,
      causeCheck,
      rosc,
      undoRosc,
    ];
    for (const event of events) {
      await appendEvent(db, event);
    }

    const restored = await restoreActiveSession(db);
    expect(restored).not.toBeNull();
    expect(restored?.storedEvents).toEqual([startEvent, ...events]);
    expect(restored?.state.events.map((event) => event.type)).toEqual([
      'START',
      'RHYTHM',
      'SHOCK',
      'EPINEPHRINE',
      'ANTIARRHYTHMIC',
      'AIRWAY',
      'ETCO2',
      'CAUSE_CHECK',
    ]);
    expect(restored?.state.voidedEventIds).toEqual([rosc.id]);
  });

  it('saves END outcome and then has no active session', async () => {
    await startSession(db, sessionInput);
    const end = {
      id: 'event-end',
      sessionId: sessionInput.id,
      type: 'END',
      at: 200_000,
      payload: { outcome: 'ROSC' },
      seq: 2,
    } as const;

    await appendEvent(db, end);
    expect(await restoreActiveSession(db)).toBeNull();

    const row = await db.getFirstAsync<{ endedAt: number | null; outcome: string | null }>(
      'SELECT endedAt, outcome FROM sessions WHERE id = ?',
      [sessionInput.id]
    );
    expect(row).toEqual({ endedAt: 200_000, outcome: 'ROSC' });
  });

  it('restores only the latest active session after an earlier session ended', async () => {
    await startSession(db, sessionInput);
    await appendEvent(db, {
      id: 'event-end-1',
      sessionId: sessionInput.id,
      type: 'END',
      at: 50_000,
      payload: { outcome: 'STOPPED' },
      seq: 2,
    });

    const second = await startSession(db, {
      ...sessionInput,
      id: 'session-2',
      startEventId: 'event-start-2',
      startedAt: 100_000,
    });

    const restored = await restoreActiveSession(db);
    expect(restored?.session.id).toBe('session-2');
    expect(restored?.session.startedAt).toBe(100_000);
    expect(restored?.storedEvents).toEqual(second.storedEvents);
  });

  it('rejects events for unknown or ended sessions and START through appendEvent', async () => {
    await startSession(db, sessionInput);

    await expect(
      appendEvent(db, {
        id: 'event-unknown',
        sessionId: 'missing-session',
        type: 'SHOCK',
        at: 2_000,
        payload: {},
        seq: 2,
      })
    ).rejects.toThrow('does not exist');

    await expect(appendEvent(db, startEvent)).rejects.toThrow('startSession');

    await appendEvent(db, {
      id: 'event-end',
      sessionId: sessionInput.id,
      type: 'END',
      at: 3_000,
      payload: { outcome: 'TRANSFERRED' },
      seq: 2,
    });
    await expect(
      appendEvent(db, {
        id: 'event-late',
        sessionId: sessionInput.id,
        type: 'SHOCK',
        at: 4_000,
        payload: {},
        seq: 3,
      })
    ).rejects.toThrow('already ended');

    const count = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM events WHERE sessionId = ?',
      [sessionInput.id]
    );
    expect(count?.count).toBe(2);
  });

  it('appends airway and ETCO2 as one atomic batch', async () => {
    await startSession(db, sessionInput);
    const airway: AirwayEvent = {
      id: 'event-airway',
      sessionId: sessionInput.id,
      type: 'AIRWAY',
      at: 2_000,
      payload: { airway: 'ETT' },
      seq: 2,
    };
    const etco2: Etco2Event = {
      id: 'event-etco2',
      sessionId: sessionInput.id,
      type: 'ETCO2',
      at: 2_000,
      payload: { etco2MmHg: 32 },
      seq: 3,
    };

    await appendEvents(db, [airway, etco2]);
    const restored = await restoreActiveSession(db);
    expect(restored?.storedEvents).toEqual([startEvent, airway, etco2]);
    expect(restored?.state.events.map((event) => event.type)).toEqual([
      'START',
      'AIRWAY',
      'ETCO2',
    ]);

    const conflicting: AirwayEvent = {
      id: 'event-airway-conflict',
      sessionId: sessionInput.id,
      type: 'AIRWAY',
      at: 3_000,
      payload: { airway: 'SUPRAGLOTTIC' },
      seq: 4,
    };
    await expect(
      appendEvents(db, [
        conflicting,
        { ...etco2, id: 'event-etco2-conflict', at: 3_000, seq: 4 },
      ])
    ).rejects.toThrow();

    const count = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM events WHERE sessionId = ?',
      [sessionInput.id]
    );
    expect(count?.count).toBe(3);
  });

  it('rejects batches with START, mixed sessions, or END not last', async () => {
    await startSession(db, sessionInput);
    await expect(appendEvents(db, [startEvent])).rejects.toThrow('startSession');

    const airway: AirwayEvent = {
      id: 'event-airway',
      sessionId: sessionInput.id,
      type: 'AIRWAY',
      at: 2_000,
      payload: { airway: 'ETT' },
      seq: 2,
    };
    await expect(
      appendEvents(db, [airway, { ...airway, id: 'other', sessionId: 'other-session' }])
    ).rejects.toThrow('same session');

    await expect(
      appendEvents(db, [
        {
          id: 'event-end',
          sessionId: sessionInput.id,
          type: 'END',
          at: 3_000,
          payload: { outcome: 'STOPPED' },
          seq: 3,
        },
        { ...airway, id: 'event-late', seq: 4 },
      ])
    ).rejects.toThrow('END must be the last');

    const count = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM events WHERE sessionId = ?',
      [sessionInput.id]
    );
    expect(count?.count).toBe(1);
  });

  it('blocks direct updates to stored events', async () => {
    await startSession(db, sessionInput);
    await appendEvent(db, {
      id: 'event-shock',
      sessionId: sessionInput.id,
      type: 'SHOCK',
      at: 2_000,
      payload: { energyJ: 150 },
      seq: 2,
    });

    await expect(
      db.runAsync(`UPDATE events SET payload = '{}' WHERE id = ?`, ['event-shock'])
    ).rejects.toThrow('append-only');

    const restored = await restoreActiveSession(db);
    expect(restored?.storedEvents[1].payload).toEqual({ energyJ: 150 });
  });
});

describe('session history queries and deletion', () => {
  let raw: DatabaseSync;
  let db: Database;

  beforeEach(async () => {
    const opened = openTestDatabase();
    raw = opened.raw;
    db = opened.db;
    await initializeDatabase(db);
  });

  afterEach(() => {
    raw.close();
  });

  it('lists ended sessions newest first and excludes active sessions', async () => {
    await startSession(db, {
      ...sessionInput,
      id: 'old-session',
      startEventId: 'start-old',
      startedAt: 1_000,
    });
    await appendEvent(db, {
      id: 'end-old',
      sessionId: 'old-session',
      type: 'END',
      at: 10_000,
      payload: { outcome: 'ROSC' },
      seq: 2,
    });
    await startSession(db, {
      ...sessionInput,
      id: 'new-session',
      startEventId: 'start-new',
      startedAt: 20_000,
    });
    await appendEvent(db, {
      id: 'end-new',
      sessionId: 'new-session',
      type: 'END',
      at: 35_000,
      payload: { outcome: 'STOPPED' },
      seq: 2,
    });
    await startSession(db, {
      ...sessionInput,
      id: 'active-session',
      startEventId: 'start-active',
      startedAt: 40_000,
    });

    const sessions = await listEndedSessions(db);

    expect(sessions.map((session) => session.id)).toEqual(['new-session', 'old-session']);
    expect(sessions[0]).toMatchObject({
      endedAt: 35_000,
      outcome: 'STOPPED',
      protocolVersion: 'AHA 2025',
      appVersion: '1.0.0',
    });
    expect(sessions[1]).toMatchObject({ endedAt: 10_000, outcome: 'ROSC' });
  });

  it('loads a session by id with folded events, or null when missing', async () => {
    await startSession(db, sessionInput);
    await appendEvent(db, {
      id: 'event-shock',
      sessionId: sessionInput.id,
      type: 'SHOCK',
      at: 2_000,
      payload: { energyJ: 200 },
      seq: 2,
    });
    await appendEvent(db, {
      id: 'event-void',
      sessionId: sessionInput.id,
      type: 'VOID',
      at: 3_000,
      payload: { targetEventId: 'event-shock' },
      seq: 3,
    });

    const active = await loadSessionById(db, sessionInput.id);
    expect(active?.storedEvents.map((event) => event.type)).toEqual([
      'START',
      'SHOCK',
      'VOID',
    ]);
    expect(active?.state.events.map((event) => event.type)).toEqual(['START']);
    expect(await loadSessionById(db, 'missing-session')).toBeNull();
  });

  it('deletes an ended session and its events but refuses active or missing sessions', async () => {
    await startSession(db, sessionInput);
    await appendEvent(db, {
      id: 'event-shock',
      sessionId: sessionInput.id,
      type: 'SHOCK',
      at: 2_000,
      payload: { energyJ: 200 },
      seq: 2,
    });

    expect(await deleteSession(db, sessionInput.id)).toBe(false);
    expect(await loadSessionById(db, sessionInput.id)).not.toBeNull();

    await appendEvent(db, {
      id: 'event-end',
      sessionId: sessionInput.id,
      type: 'END',
      at: 3_000,
      payload: { outcome: 'TRANSFERRED' },
      seq: 3,
    });

    expect(await deleteSession(db, 'missing-session')).toBe(false);
    expect(await deleteSession(db, sessionInput.id)).toBe(true);
    expect(await loadSessionById(db, sessionInput.id)).toBeNull();

    const eventCount = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM events WHERE sessionId = ?',
      [sessionInput.id]
    );
    expect(eventCount?.count).toBe(0);
    expect(await listEndedSessions(db)).toEqual([]);
  });
});

describe('restore after reopening the database file', () => {
  it('keeps the active session and its events across connections', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'cpr-doc-test-'));
    const fileName = join(directory, 'test.db');

    try {
      const first = openTestDatabase(fileName);
      await initializeDatabase(first.db);
      await startSession(first.db, sessionInput);
      const shock: ShockEvent = {
        id: 'event-shock',
        sessionId: sessionInput.id,
        type: 'SHOCK',
        at: 5_000,
        payload: { energyJ: 200 },
        seq: 2,
      };
      await appendEvent(first.db, shock);
      first.raw.close();

      const second = openTestDatabase(fileName);
      try {
        await initializeDatabase(second.db);
        const restored = await restoreActiveSession(second.db);
        expect(restored?.session).toEqual({
          id: 'session-1',
          startedAt: 1_000,
          endedAt: null,
          outcome: null,
          protocolVersion: 'AHA 2025',
          appVersion: '1.0.0',
          clockBackwardsAt: null,
        });
        expect(restored?.storedEvents).toEqual([startEvent, shock]);
        expect(restored?.state.events.map((event) => event.type)).toEqual([
          'START',
          'SHOCK',
        ]);
      } finally {
        second.raw.close();
      }
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
