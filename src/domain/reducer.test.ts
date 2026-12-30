import {
  type AirwayEvent,
  type AntiarrhythmicEvent,
  type AppEvent,
  type CauseCheckEvent,
  type EndEvent,
  type EpinephrineEvent,
  type Etco2Event,
  type RhythmEvent,
  type RoscEvent,
  type ShockEvent,
  type StartEvent,
} from './events';
import {
  applyEvent,
  createUndoEvent,
  EMPTY_SESSION_STATE,
  getLastUndoableEvent,
  reduceEvents,
} from './reducer';

const sessionId = 'session-1';

function start(at = 1_000, id = 'e1'): StartEvent {
  return { id, sessionId, type: 'START', at, payload: {}, seq: 1 };
}

function shock(id: string, at: number, seq: number, energyJ?: number): ShockEvent {
  return {
    id,
    sessionId,
    type: 'SHOCK',
    at,
    payload: energyJ === undefined ? {} : { energyJ },
    seq,
  };
}

function epinephrine(id: string, at: number, seq: number): EpinephrineEvent {
  return { id, sessionId, type: 'EPINEPHRINE', at, payload: { doseMg: 1 }, seq };
}

describe('reducer', () => {
  it('starts empty and ignores events before START', () => {
    const result = applyEvent(EMPTY_SESSION_STATE, shock('s1', 1_100, 1));
    expect(result).toBe(EMPTY_SESSION_STATE);
    expect(EMPTY_SESSION_STATE.sessionId).toBeNull();
  });

  it('folds a full session and records the END outcome', () => {
    const rhythm: RhythmEvent = {
      id: 'e2',
      sessionId,
      type: 'RHYTHM',
      at: 1_100,
      payload: { rhythm: 'VF_PVT' },
      seq: 2,
    };
    const antiarrhythmic: AntiarrhythmicEvent = {
      id: 'e5',
      sessionId,
      type: 'ANTIARRHYTHMIC',
      at: 1_200,
      payload: { drug: 'AMIODARONE', doseNumber: 1 },
      seq: 5,
    };
    const airway: AirwayEvent = {
      id: 'e6',
      sessionId,
      type: 'AIRWAY',
      at: 1_300,
      payload: { airway: 'ETT' },
      seq: 6,
    };
    const etco2: Etco2Event = {
      id: 'e7',
      sessionId,
      type: 'ETCO2',
      at: 1_400,
      payload: { etco2MmHg: 35 },
      seq: 7,
    };
    const causes: CauseCheckEvent = {
      id: 'e8',
      sessionId,
      type: 'CAUSE_CHECK',
      at: 1_500,
      payload: { checkedCauseIds: ['hypoxia', 'hypovolemia'] },
      seq: 8,
    };
    const rosc: RoscEvent = { id: 'e9', sessionId, type: 'ROSC', at: 1_600, payload: {}, seq: 9 };
    const end: EndEvent = {
      id: 'e10',
      sessionId,
      type: 'END',
      at: 1_700,
      payload: { outcome: 'ROSC' },
      seq: 10,
    };

    const state = reduceEvents([
      start(),
      rhythm,
      shock('e3', 1_150, 3, 200),
      epinephrine('e4', 1_180, 4),
      antiarrhythmic,
      airway,
      etco2,
      causes,
      rosc,
      end,
    ]);

    expect(state.sessionId).toBe(sessionId);
    expect(state.startedAt).toBe(1_000);
    expect(state.endedAt).toBe(1_700);
    expect(state.outcome).toBe('ROSC');
    expect(state.events.map((event) => event.type)).toEqual([
      'START',
      'RHYTHM',
      'SHOCK',
      'EPINEPHRINE',
      'ANTIARRHYTHMIC',
      'AIRWAY',
      'ETCO2',
      'CAUSE_CHECK',
      'ROSC',
      'END',
    ]);
  });

  it('ignores events from another session and after END', () => {
    const state = reduceEvents([start()]);
    const otherSession = applyEvent(state, {
      ...shock('s1', 1_100, 2),
      sessionId: 'session-2',
    });
    expect(otherSession.events).toHaveLength(1);

    const ended = reduceEvents([
      start(),
      { id: 'e2', sessionId, type: 'END', at: 2_000, payload: { outcome: 'STOPPED' }, seq: 2 },
    ]);
    const afterEnd = applyEvent(ended, shock('s3', 2_100, 3));
    expect(afterEnd).toBe(ended);
  });

  it('voids the targeted event and removes it from active events', () => {
    const events: AppEvent[] = [
      start(),
      shock('e2', 1_100, 2, 150),
      epinephrine('e3', 1_200, 3),
      {
        id: 'e4',
        sessionId,
        type: 'VOID',
        at: 1_250,
        payload: { targetEventId: 'e3' },
        seq: 4,
      },
    ];

    const state = reduceEvents(events);
    expect(state.events.map((event) => event.id)).toEqual(['e1', 'e2']);
    expect(state.voidedEventIds).toEqual(['e3']);
  });

  it('ignores VOID for a missing, START, or END event', () => {
    const base = reduceEvents([start(), shock('e2', 1_100, 2)]);
    for (const targetEventId of ['missing', 'e1']) {
      const result = applyEvent(base, {
        id: `void-${targetEventId}`,
        sessionId,
        type: 'VOID',
        at: 1_200,
        payload: { targetEventId },
        seq: 3,
      });
      expect(result).toBe(base);
    }

    const ended = reduceEvents([
      start(),
      { id: 'e2', sessionId, type: 'END', at: 2_000, payload: { outcome: 'TRANSFERRED' }, seq: 2 },
    ]);
    const voidEnd = applyEvent(ended, {
      id: 'e3',
      sessionId,
      type: 'VOID',
      at: 2_100,
      payload: { targetEventId: 'e2' },
      seq: 3,
    });
    expect(voidEnd).toBe(ended);
  });

  it('undoes the last active event and restores counts and last times', () => {
    let state = reduceEvents([
      start(),
      shock('e2', 1_100, 2, 200),
      epinephrine('e3', 1_200, 3),
    ]);

    const undoEpi = createUndoEvent(state, { id: 'void-1', at: 1_300, seq: 4 });
    expect(undoEpi).toMatchObject({
      type: 'VOID',
      sessionId,
      payload: { targetEventId: 'e3' },
    });
    expect(undoEpi).not.toBeNull();
    state = applyEvent(state, undoEpi!);

    const activeShocks = state.events.filter((event) => event.type === 'SHOCK');
    const activeEpinephrine = state.events.filter((event) => event.type === 'EPINEPHRINE');
    expect(activeShocks).toHaveLength(1);
    expect(activeEpinephrine).toHaveLength(0);
    expect(activeShocks[0].at).toBe(1_100);

    const undoShock = createUndoEvent(state, { id: 'void-2', at: 1_400, seq: 5 });
    expect(undoShock).toMatchObject({ payload: { targetEventId: 'e2' } });
    state = applyEvent(state, undoShock!);
    expect(state.events.map((event) => event.type)).toEqual(['START']);
    expect(state.voidedEventIds).toEqual(['e3', 'e2']);
  });

  it('returns no undo target when empty or ended', () => {
    expect(getLastUndoableEvent(EMPTY_SESSION_STATE)).toBeNull();
    const started = reduceEvents([start()]);
    expect(getLastUndoableEvent(started)).toBeNull();
    expect(createUndoEvent(started, { id: 'v1', at: 1_100, seq: 2 })).toBeNull();

    const ended = reduceEvents([
      start(),
      shock('e2', 1_100, 2),
      { id: 'e3', sessionId, type: 'END', at: 2_000, payload: { outcome: 'STOPPED' }, seq: 3 },
    ]);
    expect(getLastUndoableEvent(ended)).toBeNull();
    expect(createUndoEvent(ended, { id: 'v2', at: 2_100, seq: 4 })).toBeNull();
  });

  it('can undo a ROSC event without ending the session', () => {
    const state = reduceEvents([
      start(),
      { id: 'e2', sessionId, type: 'ROSC', at: 1_500, payload: {}, seq: 2 },
    ]);
    expect(getLastUndoableEvent(state)?.id).toBe('e2');
    expect(state.endedAt).toBeNull();
  });
});
