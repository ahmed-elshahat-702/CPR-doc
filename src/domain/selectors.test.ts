import { protocol } from '../clinical/protocol';
import type {
  AirwayEvent,
  AppEvent,
  CauseCheckEvent,
  EndEvent,
  EpinephrineEvent,
  RhythmEvent,
  RoscEvent,
  ShockEvent,
  StartEvent,
} from './events';
import { createUndoEvent, reduceEvents, type SessionState } from './reducer';
import {
  countEpinephrine,
  countShocks,
  getCheckedCauseIds,
  getCompressionMode,
  getCycleTimer,
  getElapsedSeconds,
  getLastEpinephrine,
  getSecondsSinceLastEpinephrine,
  hasAdvancedAirway,
} from './selectors';

const sessionId = 'session-1';

let seq = 0;

function base() {
  seq += 1;
  return { id: `e${seq}`, sessionId, seq };
}

function start(at = 0): StartEvent {
  return { ...base(), type: 'START', at, payload: {} };
}

function rhythm(at: number, value: RhythmEvent['payload']['rhythm']): RhythmEvent {
  return { ...base(), type: 'RHYTHM', at, payload: { rhythm: value } };
}

function shock(at: number): ShockEvent {
  return { ...base(), type: 'SHOCK', at, payload: {} };
}

function epinephrine(at: number): EpinephrineEvent {
  return { ...base(), type: 'EPINEPHRINE', at, payload: { doseMg: 1 } };
}

function airway(at: number): AirwayEvent {
  return { ...base(), type: 'AIRWAY', at, payload: { airway: 'ETT' } };
}

function rosc(at: number): RoscEvent {
  return { ...base(), type: 'ROSC', at, payload: {} };
}

function end(at: number): EndEvent {
  return { ...base(), type: 'END', at, payload: { outcome: 'STOPPED' } };
}

function fold(events: AppEvent[]): SessionState {
  return reduceEvents(events);
}

describe('selectors', () => {
  it('counts shocks and adrenaline and restores them after undo', () => {
    const events: AppEvent[] = [start(), shock(10_000), epinephrine(20_000), shock(30_000)];
    let state = fold(events);
    expect(countShocks(state)).toBe(2);
    expect(countEpinephrine(state)).toBe(1);
    expect(getLastEpinephrine(state)?.at).toBe(20_000);

    // VOID targets by ID, so keep the same event objects instead of regenerating them.
    const undo = createUndoEvent(state, { id: 'void-1', at: 40_000, seq: 10 })!;
    const afterUndoEvents = [...events, undo];
    state = fold(afterUndoEvents);
    expect(countShocks(state)).toBe(1);
    expect(countEpinephrine(state)).toBe(1);

    const undo2 = createUndoEvent(state, { id: 'void-2', at: 50_000, seq: 11 })!;
    state = fold([...afterUndoEvents, undo2]);
    expect(countEpinephrine(state)).toBe(0);
    expect(getLastEpinephrine(state)).toBeNull();
    expect(getSecondsSinceLastEpinephrine(state, 90_000)).toBeNull();
  });

  it('computes total elapsed time while running and after END', () => {
    const running = fold([start(1_000)]);
    expect(getElapsedSeconds(running, 1_000)).toBe(0);
    expect(getElapsedSeconds(running, 66_900)).toBe(65);

    const ended = fold([start(1_000), end(61_000)]);
    expect(getElapsedSeconds(ended, 999_000)).toBe(60);
  });

  it('computes the 2-minute cycle from START and resets it on rhythm', () => {
    const state = fold([start(0)]);
    expect(getCycleTimer(state, 0)).toMatchObject({
      startedAt: 0,
      dueAt: protocol.rhythm.checkEverySeconds * 1000,
      remainingSeconds: 120,
      isDue: false,
    });
    expect(getCycleTimer(state, 119_000)).toMatchObject({
      remainingSeconds: 1,
      isDue: false,
    });
    expect(getCycleTimer(state, 120_000)).toMatchObject({
      remainingSeconds: 0,
      isDue: true,
    });

    const checkedEvents: AppEvent[] = [start(0), rhythm(50_000, 'VF_PVT')];
    const checked = fold(checkedEvents);
    expect(getCycleTimer(checked, 50_000)).toMatchObject({
      startedAt: 50_000,
      dueAt: 170_000,
      remainingSeconds: 120,
      isDue: false,
    });
    expect(getCycleTimer(checked, 170_000)?.isDue).toBe(true);

    const undoRhythm = createUndoEvent(checked, { id: 'void-1', at: 60_000, seq: 10 })!;
    const undone = fold([...checkedEvents, undoRhythm]);
    expect(getCycleTimer(undone, 60_000)).toMatchObject({
      startedAt: 0,
      dueAt: 120_000,
    });
  });

  it('stops the cycle timer after END or ROSC and restores it if ROSC is undone', () => {
    expect(getCycleTimer(fold([start(0), end(20_000)]), 30_000)).toBeNull();

    const roscEvents: AppEvent[] = [start(0), rosc(40_000)];
    const withRosc = fold(roscEvents);
    expect(getCycleTimer(withRosc, 50_000)).toBeNull();

    const undo = createUndoEvent(withRosc, { id: 'void-1', at: 60_000, seq: 10 })!;
    const restored = fold([...roscEvents, undo]);
    expect(getCycleTimer(restored, 60_000)).toMatchObject({
      startedAt: 0,
      dueAt: 120_000,
    });
  });

  it('computes seconds since the last adrenaline dose', () => {
    const state = fold([start(0), epinephrine(10_000)]);
    expect(getSecondsSinceLastEpinephrine(state, 10_000)).toBe(0);
    expect(getSecondsSinceLastEpinephrine(state, 19_999)).toBe(9);
    expect(getSecondsSinceLastEpinephrine(state, 20_000)).toBe(10);
  });

  it('switches compression mode to continuous when an advanced airway is active', () => {
    const withoutAirway = fold([start(0)]);
    expect(hasAdvancedAirway(withoutAirway)).toBe(false);
    expect(getCompressionMode(withoutAirway)).toBe('RATIO_30_2');
    expect(getCompressionMode(withoutAirway, 'CONTINUOUS')).toBe('CONTINUOUS');

    const airwayEvents: AppEvent[] = [start(0), airway(30_000)];
    const withAirway = fold(airwayEvents);
    expect(hasAdvancedAirway(withAirway)).toBe(true);
    expect(getCompressionMode(withAirway)).toBe('CONTINUOUS');
    expect(getCompressionMode(withAirway, 'RATIO_30_2')).toBe('CONTINUOUS');

    const undoAirway = createUndoEvent(withAirway, { id: 'void-1', at: 40_000, seq: 10 })!;
    const undone = fold([...airwayEvents, undoAirway]);
    expect(hasAdvancedAirway(undone)).toBe(false);
    expect(getCompressionMode(undone)).toBe('RATIO_30_2');
  });

  it('returns the latest checked reversible causes snapshot and restores it after undo', () => {
    const first: CauseCheckEvent = {
      ...base(),
      type: 'CAUSE_CHECK',
      at: 10_000,
      payload: { checkedCauseIds: ['hypoxia'] },
    };
    const second: CauseCheckEvent = {
      ...base(),
      type: 'CAUSE_CHECK',
      at: 20_000,
      payload: { checkedCauseIds: ['hypoxia', 'hypovolemia'] },
    };
    const events: AppEvent[] = [start(0), first, second];

    let state = fold(events);
    expect(getCheckedCauseIds(state)).toEqual(['hypoxia', 'hypovolemia']);
    expect(getCheckedCauseIds(fold([start(0)]))).toEqual([]);

    const undo = createUndoEvent(state, { id: 'void-1', at: 30_000, seq: 10 })!;
    state = fold([...events, undo]);
    expect(getCheckedCauseIds(state)).toEqual(['hypoxia']);
  });
});
