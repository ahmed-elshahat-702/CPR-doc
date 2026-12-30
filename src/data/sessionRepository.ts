import type { AppEvent, EventType, Outcome, StartEvent } from '../domain/events';
import { reduceEvents, type SessionState } from '../domain/reducer';
import type { Database } from './migrations';

export type SessionRecord = {
  id: string;
  startedAt: number;
  endedAt: number | null;
  outcome: Outcome | null;
  protocolVersion: string;
  appVersion: string;
  clockBackwardsAt: number | null;
};

export type LoadedSession = {
  session: SessionRecord;
  /** Every stored event in seq order, including VOID events. */
  storedEvents: AppEvent[];
  /** Active events after folding, ready for selectors. */
  state: SessionState;
};

export type StartSessionInput = {
  id: string;
  startEventId: string;
  startedAt: number;
  protocolVersion: string;
  appVersion: string;
};

type SessionRow = SessionRecord;

type EventRow = {
  id: string;
  sessionId: string;
  type: EventType;
  at: number;
  payload: string;
  seq: number;
};

type EventBase = Pick<AppEvent, 'id' | 'sessionId' | 'type' | 'at' | 'payload' | 'seq'>;

async function insertEvent(db: Database, event: AppEvent): Promise<void> {
  await db.runAsync(
    'INSERT INTO events (id, sessionId, type, at, payload, seq) VALUES (?, ?, ?, ?, ?, ?)',
    [event.id, event.sessionId, event.type, event.at, JSON.stringify(event.payload), event.seq]
  );
}

function parseEventRow(row: EventRow): AppEvent {
  const base: EventBase = {
    id: row.id,
    sessionId: row.sessionId,
    type: row.type,
    at: row.at,
    payload: JSON.parse(row.payload) as AppEvent['payload'],
    seq: row.seq,
  };
  return base as AppEvent;
}

export async function startSession(
  db: Database,
  input: StartSessionInput
): Promise<LoadedSession> {
  const startEvent: StartEvent = {
    id: input.startEventId,
    sessionId: input.id,
    type: 'START',
    at: input.startedAt,
    payload: {},
    seq: 1,
  };

  const session: SessionRecord = {
    id: input.id,
    startedAt: input.startedAt,
    endedAt: null,
    outcome: null,
    protocolVersion: input.protocolVersion,
    appVersion: input.appVersion,
    clockBackwardsAt: null,
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO sessions
         (id, startedAt, endedAt, outcome, protocolVersion, appVersion, clockBackwardsAt)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        session.id,
        session.startedAt,
        session.endedAt,
        session.outcome,
        session.protocolVersion,
        session.appVersion,
        session.clockBackwardsAt,
      ]
    );
    await insertEvent(db, startEvent);
  });

  const storedEvents: AppEvent[] = [startEvent];
  return {
    session,
    storedEvents,
    state: reduceEvents(storedEvents),
  };
}

export async function appendEvents(db: Database, events: readonly AppEvent[]): Promise<void> {
  if (events.length === 0) {
    return;
  }

  const sessionId = events[0].sessionId;
  if (events.some((event) => event.type === 'START')) {
    throw new Error('START events are written by startSession().');
  }
  if (events.some((event) => event.sessionId !== sessionId)) {
    throw new Error('All events in a batch must belong to the same session.');
  }
  const endIndex = events.findIndex((event) => event.type === 'END');
  if (endIndex !== -1 && endIndex !== events.length - 1) {
    throw new Error('END must be the last event in a batch.');
  }

  await db.withTransactionAsync(async () => {
    const session = await db.getFirstAsync<{ endedAt: number | null }>(
      'SELECT endedAt FROM sessions WHERE id = ?',
      [sessionId]
    );

    if (!session) {
      throw new Error(`Session ${sessionId} does not exist.`);
    }
    if (session.endedAt !== null) {
      throw new Error(`Session ${sessionId} has already ended.`);
    }

    for (const event of events) {
      await insertEvent(db, event);

      if (event.type === 'END') {
        await db.runAsync(
          'UPDATE sessions SET endedAt = ?, outcome = ? WHERE id = ?',
          [event.at, event.payload.outcome, event.sessionId]
        );
      }
    }
  });
}

export async function appendEvent(db: Database, event: AppEvent): Promise<void> {
  await appendEvents(db, [event]);
}

async function loadSession(db: Database, session: SessionRecord): Promise<LoadedSession> {
  const rows = await db.getAllAsync<EventRow>(
    `SELECT id, sessionId, type, at, payload, seq
     FROM events
     WHERE sessionId = ?
     ORDER BY seq ASC`,
    [session.id]
  );
  const storedEvents = rows.map(parseEventRow);
  return {
    session,
    storedEvents,
    state: reduceEvents(storedEvents),
  };
}

export async function loadSessionById(
  db: Database,
  sessionId: string
): Promise<LoadedSession | null> {
  const session = await db.getFirstAsync<SessionRow>(
    `SELECT id, startedAt, endedAt, outcome, protocolVersion, appVersion, clockBackwardsAt
     FROM sessions
     WHERE id = ?`,
    [sessionId]
  );

  if (!session) {
    return null;
  }

  return loadSession(db, session);
}

/** Ended sessions, newest first, for the history screen. */
export async function listEndedSessions(db: Database): Promise<SessionRecord[]> {
  return db.getAllAsync<SessionRow>(
    `SELECT id, startedAt, endedAt, outcome, protocolVersion, appVersion, clockBackwardsAt
     FROM sessions
     WHERE endedAt IS NOT NULL
     ORDER BY endedAt DESC, rowid DESC`,
    []
  );
}

/** Deletes an ended session and its events. Active sessions cannot be deleted. */
export async function deleteSession(db: Database, sessionId: string): Promise<boolean> {
  let deleted = false;

  await db.withTransactionAsync(async () => {
    const session = await db.getFirstAsync<{ endedAt: number | null }>(
      'SELECT endedAt FROM sessions WHERE id = ?',
      [sessionId]
    );

    if (!session || session.endedAt === null) {
      return;
    }

    await db.runAsync('DELETE FROM events WHERE sessionId = ?', [sessionId]);
    await db.runAsync('DELETE FROM sessions WHERE id = ?', [sessionId]);
    deleted = true;
  });

  return deleted;
}

export async function restoreActiveSession(db: Database): Promise<LoadedSession | null> {
  const session = await db.getFirstAsync<SessionRow>(
    `SELECT id, startedAt, endedAt, outcome, protocolVersion, appVersion, clockBackwardsAt
     FROM sessions
     WHERE endedAt IS NULL
     ORDER BY startedAt DESC, rowid DESC
     LIMIT 1`,
    []
  );

  if (!session) {
    return null;
  }

  return loadSession(db, session);
}

/** Records the first time a backwards device-clock change was seen for a session. */
export async function flagSessionClockBackwards(
  db: Database,
  sessionId: string,
  at: number
): Promise<void> {
  await db.runAsync(
    `UPDATE sessions
     SET clockBackwardsAt = COALESCE(clockBackwardsAt, ?)
     WHERE id = ? AND endedAt IS NULL`,
    [at, sessionId]
  );
}
