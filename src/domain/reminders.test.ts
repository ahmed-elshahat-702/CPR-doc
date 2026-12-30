import type {
  AppEvent,
  EndEvent,
  EpinephrineEvent,
  RhythmEvent,
  RoscEvent,
  ShockEvent,
  StartEvent,
} from './events';
import { createUndoEvent, reduceEvents, type SessionState } from './reducer';
import {
  getAdrenalineReminder,
  getAntiarrhythmicReminder,
} from './reminders';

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

function rosc(at: number): RoscEvent {
  return { ...base(), type: 'ROSC', at, payload: {} };
}

function end(at: number): EndEvent {
  return { ...base(), type: 'END', at, payload: { outcome: 'STOPPED' } };
}

function fold(events: AppEvent[]): SessionState {
  return reduceEvents(events);
}

const second = 1000;

describe('adrenaline reminder', () => {
  it('row 1: Asystole/PEA before adrenaline is due immediately', () => {
    const state = fold([start(0), rhythm(10 * second, 'ASYSTOLE_PEA')]);
    const reminder = getAdrenalineReminder(state, 10 * second);
    expect(reminder).toMatchObject({
      status: 'due_now',
      alert: 'none',
      count: 0,
      lastDoseAt: null,
      elapsedSeconds: null,
    });
  });

  it('row 2: VF/pVT with fewer than 2 shocks and no adrenaline is hidden', () => {
    const zeroShocks = fold([start(0), rhythm(10 * second, 'VF_PVT')]);
    expect(getAdrenalineReminder(zeroShocks, 20 * second).status).toBe('hidden');

    const oneShock = fold([start(0), rhythm(10 * second, 'VF_PVT'), shock(20 * second)]);
    expect(getAdrenalineReminder(oneShock, 30 * second).status).toBe('hidden');
  });

  it('row 3: VF/pVT with 2 or more shocks and no adrenaline is due now', () => {
    const twoShocks = fold([
      start(0),
      rhythm(10 * second, 'VF_PVT'),
      shock(20 * second),
      shock(30 * second),
    ]);
    expect(getAdrenalineReminder(twoShocks, 35 * second)).toMatchObject({
      status: 'due_now',
      count: 0,
    });

    const threeShocks = fold([
      start(0),
      rhythm(10 * second, 'VF_PVT'),
      shock(20 * second),
      shock(30 * second),
      shock(40 * second),
    ]);
    expect(getAdrenalineReminder(threeShocks, 45 * second).status).toBe('due_now');
  });

  it('has no adrenaline reminder before any rhythm is logged', () => {
    const state = fold([start(0), shock(10 * second)]);
    expect(getAdrenalineReminder(state, 20 * second).status).toBe('hidden');
  });

  it('follows rhythm switching between shockable and non-shockable', () => {
    const nonShockableFirst = fold([
      start(0),
      rhythm(10 * second, 'ASYSTOLE_PEA'),
      rhythm(20 * second, 'VF_PVT'),
    ]);
    expect(getAdrenalineReminder(nonShockableFirst, 25 * second).status).toBe('hidden');

    const shockableWithOneShock = fold([
      start(0),
      rhythm(10 * second, 'ASYSTOLE_PEA'),
      shock(15 * second),
      rhythm(20 * second, 'VF_PVT'),
    ]);
    expect(getAdrenalineReminder(shockableWithOneShock, 25 * second).status).toBe('hidden');

    const shockableWithTwoShocks = fold([
      start(0),
      rhythm(10 * second, 'ASYSTOLE_PEA'),
      shock(15 * second),
      rhythm(20 * second, 'VF_PVT'),
      shock(25 * second),
    ]);
    expect(getAdrenalineReminder(shockableWithTwoShocks, 30 * second).status).toBe('due_now');

    const nonShockableAgain = fold([
      start(0),
      rhythm(10 * second, 'VF_PVT'),
      shock(20 * second),
      shock(30 * second),
      rhythm(40 * second, 'ASYSTOLE_PEA'),
    ]);
    expect(getAdrenalineReminder(nonShockableAgain, 45 * second).status).toBe('due_now');
  });

  it('uses 2:59, 3:00, 5:00 and 5:01 boundaries after a dose', () => {
    const doseAt = 10 * second;
    const state = fold([start(0), epinephrine(doseAt)]);

    expect(getAdrenalineReminder(state, doseAt)).toMatchObject({
      status: 'neutral',
      alert: 'none',
      elapsedSeconds: 0,
    });
    expect(getAdrenalineReminder(state, doseAt + 179 * second)).toMatchObject({
      status: 'neutral',
      alert: 'none',
      elapsedSeconds: 179,
      count: 1,
      lastDoseAt: doseAt,
    });
    expect(getAdrenalineReminder(state, doseAt + 180 * second)).toMatchObject({
      status: 'window_open',
      alert: 'single',
      elapsedSeconds: 180,
    });
    expect(getAdrenalineReminder(state, doseAt + 300 * second)).toMatchObject({
      status: 'window_open',
      alert: 'single',
      elapsedSeconds: 300,
    });
    expect(getAdrenalineReminder(state, doseAt + 301 * second)).toMatchObject({
      status: 'overdue',
      alert: 'repeated',
      elapsedSeconds: 301,
    });
  });

  it('uses the latest dose after a second dose', () => {
    const state = fold([
      start(0),
      epinephrine(10 * second),
      epinephrine(200 * second),
    ]);
    expect(getAdrenalineReminder(state, 260 * second)).toMatchObject({
      status: 'neutral',
      elapsedSeconds: 60,
      count: 2,
      lastDoseAt: 200 * second,
    });
  });

  it('is hidden after END or ROSC and after undoing ROSC', () => {
    const ended = fold([start(0), epinephrine(10 * second), end(20 * second)]);
    expect(getAdrenalineReminder(ended, 30 * second)).toMatchObject({
      status: 'hidden',
      alert: 'none',
    });

    const roscEvents: AppEvent[] = [start(0), epinephrine(10 * second), rosc(20 * second)];
    const withRosc = fold(roscEvents);
    expect(getAdrenalineReminder(withRosc, 220 * second)).toMatchObject({
      status: 'hidden',
      alert: 'none',
    });

    const undo = createUndoEvent(withRosc, { id: 'void-1', at: 230 * second, seq: 10 })!;
    const restored = fold([...roscEvents, undo]);
    expect(getAdrenalineReminder(restored, 230 * second)).toMatchObject({
      status: 'window_open',
      alert: 'single',
      elapsedSeconds: 220,
    });
  });

  it('undoing adrenaline restores the pre-dose reminder state', () => {
    const events: AppEvent[] = [
      start(0),
      rhythm(10 * second, 'VF_PVT'),
      shock(20 * second),
      shock(30 * second),
      epinephrine(40 * second),
    ];
    let state = fold(events);
    expect(getAdrenalineReminder(state, 240 * second).status).toBe('window_open');

    const undo = createUndoEvent(state, { id: 'void-adrenaline', at: 240 * second, seq: 10 })!;
    state = fold([...events, undo]);
    expect(getAdrenalineReminder(state, 240 * second)).toMatchObject({
      status: 'due_now',
      count: 0,
      lastDoseAt: null,
      elapsedSeconds: null,
    });
  });
});

describe('antiarrhythmic reminder', () => {
  it('shows for VF/pVT with 3 or more shocks', () => {
    const twoShocks = fold([
      start(0),
      rhythm(10 * second, 'VF_PVT'),
      shock(20 * second),
      shock(30 * second),
    ]);
    expect(getAntiarrhythmicReminder(twoShocks)).toMatchObject({
      status: 'hidden',
      shockCount: 2,
    });

    const threeShocks = fold([
      start(0),
      rhythm(10 * second, 'VF_PVT'),
      shock(20 * second),
      shock(30 * second),
      shock(40 * second),
    ]);
    expect(getAntiarrhythmicReminder(threeShocks)).toMatchObject({
      status: 'consider',
      shockCount: 3,
    });
  });

  it('is hidden for Asystole/PEA even with 3 shocks, and after END or ROSC', () => {
    const nonShockable = fold([
      start(0),
      rhythm(10 * second, 'ASYSTOLE_PEA'),
      shock(20 * second),
      shock(30 * second),
      shock(40 * second),
    ]);
    expect(getAntiarrhythmicReminder(nonShockable).status).toBe('hidden');

    const ended = fold([
      start(0),
      rhythm(10 * second, 'VF_PVT'),
      shock(20 * second),
      shock(30 * second),
      shock(40 * second),
      end(50 * second),
    ]);
    expect(getAntiarrhythmicReminder(ended).status).toBe('hidden');

    const withRosc = fold([
      start(0),
      rhythm(10 * second, 'VF_PVT'),
      shock(20 * second),
      shock(30 * second),
      shock(40 * second),
      rosc(50 * second),
    ]);
    expect(getAntiarrhythmicReminder(withRosc).status).toBe('hidden');
  });

  it('undoing a shock drops the count and hides the reminder', () => {
    const events: AppEvent[] = [
      start(0),
      rhythm(10 * second, 'VF_PVT'),
      shock(20 * second),
      shock(30 * second),
      shock(40 * second),
    ];
    let state = fold(events);
    expect(getAntiarrhythmicReminder(state).status).toBe('consider');

    const undo = createUndoEvent(state, { id: 'void-shock', at: 50 * second, seq: 10 })!;
    state = fold([...events, undo]);
    expect(getAntiarrhythmicReminder(state)).toMatchObject({
      status: 'hidden',
      shockCount: 2,
    });
    expect(getAdrenalineReminder(state, 50 * second).status).toBe('due_now');
  });
});
