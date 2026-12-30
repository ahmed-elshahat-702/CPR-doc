import { protocol } from '../clinical/protocol';
import type {
  AppEvent,
  EndEvent,
  EpinephrineEvent,
  RhythmEvent,
  RoscEvent,
  StartEvent,
} from '../domain/events';
import { reduceEvents, type SessionState } from '../domain/reducer';
import {
  buildNotificationPlan,
  getDueAlertCues,
  OVERDUE_ALERT_REPEAT_MS,
  OVERDUE_BACKGROUND_REPEAT_COUNT,
} from './alertLogic';

const sessionId = 'session-1';
let seq = 0;

function base() {
  seq += 1;
  return { id: `alert-${seq}`, sessionId, seq };
}

function start(at: number): StartEvent {
  return { ...base(), type: 'START', at, payload: {} };
}

function rhythm(at: number, value: RhythmEvent['payload']['rhythm']): RhythmEvent {
  return { ...base(), type: 'RHYTHM', at, payload: { rhythm: value } };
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

function adrenalineCues(state: SessionState, now: number) {
  return getDueAlertCues(state, now).filter((cue) => cue.kind !== 'cycle_due');
}

describe('alert cues', () => {
  it('fires the cycle cue at zero and resets it after a rhythm event', () => {
    const initial = fold([start(0)]);
    expect(getDueAlertCues(initial, 120 * second - 1)).toEqual([]);
    expect(getDueAlertCues(initial, 120 * second)).toEqual([
      {
        kind: 'cycle_due',
        key: 'cycle:120000',
        severity: 'warning',
      },
    ]);

    const afterRhythm = fold([start(0), rhythm(50 * second, 'ASYSTOLE_PEA')]);
    expect(getDueAlertCues(afterRhythm, 120 * second)).toEqual([]);
    expect(getDueAlertCues(afterRhythm, (50 + 120) * second)).toEqual([
      {
        kind: 'cycle_due',
        key: `cycle:${(50 + 120) * second}`,
        severity: 'warning',
      },
    ]);
  });

  it('fires one window cue at 3:00 and keeps the same key through 5:00', () => {
    const state = fold([start(0), epinephrine(10 * second)]);
    const windowAt = 10 * second + protocol.reminders.adrenaline.windowOpenAtSeconds * second;

    expect(adrenalineCues(state, windowAt - 1)).toEqual([]);
    const cueAtOpen = adrenalineCues(state, windowAt);
    expect(cueAtOpen).toEqual([
      {
        kind: 'adrenaline_window',
        key: `window:${10 * second}`,
        severity: 'warning',
      },
    ]);

    const atFiveMinutes = adrenalineCues(state, 310 * second);
    expect(atFiveMinutes).toEqual(cueAtOpen);
  });

  it('repeats the overdue cue every 30 seconds after 5:00', () => {
    const lastDoseAt = 10 * second;
    const state = fold([start(0), epinephrine(lastDoseAt)]);
    const overdueAt =
      lastDoseAt + (protocol.reminders.adrenaline.overdueAfterSeconds + 1) * second;

    expect(adrenalineCues(state, overdueAt - 1)).toEqual([
      {
        kind: 'adrenaline_window',
        key: `window:${lastDoseAt}`,
        severity: 'warning',
      },
    ]);

    const firstOverdue = adrenalineCues(state, overdueAt);
    expect(firstOverdue).toEqual([
      {
        kind: 'adrenaline_overdue',
        key: `overdue:${lastDoseAt}:0`,
        severity: 'error',
      },
    ]);

    expect(
      adrenalineCues(state, overdueAt + OVERDUE_ALERT_REPEAT_MS - 1)
    ).toEqual(firstOverdue);
    expect(
      adrenalineCues(state, overdueAt + OVERDUE_ALERT_REPEAT_MS)
    ).toEqual([
      {
        kind: 'adrenaline_overdue',
        key: `overdue:${lastDoseAt}:1`,
        severity: 'error',
      },
    ]);
    expect(
      adrenalineCues(state, overdueAt + 2 * OVERDUE_ALERT_REPEAT_MS)
    ).toEqual([
      {
        kind: 'adrenaline_overdue',
        key: `overdue:${lastDoseAt}:2`,
        severity: 'error',
      },
    ]);
  });

  it('stops reminders after ROSC and after the session ends', () => {
    const withRosc = fold([
      start(0),
      epinephrine(10 * second),
      rosc(20 * second),
    ]);
    expect(getDueAlertCues(withRosc, 200 * second)).toEqual([]);
    expect(getDueAlertCues(withRosc, 400 * second)).toEqual([]);

    const ended = fold([start(0), epinephrine(10 * second), end(20 * second)]);
    expect(getDueAlertCues(ended, 200 * second)).toEqual([]);
    expect(getDueAlertCues(ended, 400 * second)).toEqual([]);
  });
});

describe('local notification plan', () => {
  it('schedules the next cycle end and adrenaline boundaries in order', () => {
    const state = fold([start(0), epinephrine(10 * second)]);
    const plan = buildNotificationPlan(state, 10 * second);
    const overdueAt =
      10 * second +
      (protocol.reminders.adrenaline.overdueAfterSeconds + 1) * second;

    expect(plan[0]).toEqual({ id: 'cycle', kind: 'cycle_due', at: 120 * second });
    expect(plan[1]).toEqual({
      id: 'adrenaline-window',
      kind: 'adrenaline_window',
      at: 10 * second + protocol.reminders.adrenaline.windowOpenAtSeconds * second,
    });
    expect(plan[2]).toEqual({
      id: 'adrenaline-overdue',
      kind: 'adrenaline_overdue',
      at: overdueAt,
    });
    expect(plan[3]).toEqual({
      id: 'adrenaline-overdue-1',
      kind: 'adrenaline_overdue',
      at: overdueAt + OVERDUE_ALERT_REPEAT_MS,
    });
    expect(plan).toHaveLength(2 + OVERDUE_BACKGROUND_REPEAT_COUNT);
    expect(plan[plan.length - 1].at).toBe(
      overdueAt + (OVERDUE_BACKGROUND_REPEAT_COUNT - 1) * OVERDUE_ALERT_REPEAT_MS
    );
  });

  it('drops due times that are already in the past', () => {
    const state = fold([start(0), epinephrine(10 * second)]);
    const overdueAt = 311 * second;

    const fromCycleDue = buildNotificationPlan(state, 120 * second);
    expect(fromCycleDue[0]).toEqual({
      id: 'adrenaline-window',
      kind: 'adrenaline_window',
      at: 190 * second,
    });
    expect(fromCycleDue[1]).toEqual({
      id: 'adrenaline-overdue',
      kind: 'adrenaline_overdue',
      at: overdueAt,
    });

    const later = buildNotificationPlan(state, 200 * second);
    expect(later[0]).toEqual({
      id: 'adrenaline-overdue',
      kind: 'adrenaline_overdue',
      at: overdueAt,
    });
    expect(later).toHaveLength(OVERDUE_BACKGROUND_REPEAT_COUNT);

    const afterWindow = buildNotificationPlan(
      state,
      overdueAt + OVERDUE_ALERT_REPEAT_MS - 1
    );
    expect(afterWindow[0]).toEqual({
      id: 'adrenaline-overdue-1',
      kind: 'adrenaline_overdue',
      at: overdueAt + OVERDUE_ALERT_REPEAT_MS,
    });
    expect(afterWindow).toHaveLength(OVERDUE_BACKGROUND_REPEAT_COUNT - 1);

    const afterAll = buildNotificationPlan(
      state,
      overdueAt + OVERDUE_BACKGROUND_REPEAT_COUNT * OVERDUE_ALERT_REPEAT_MS
    );
    expect(afterAll).toEqual([]);
  });

  it('resets the cycle plan after rhythm and clears it after ROSC', () => {
    const afterRhythm = fold([start(0), rhythm(50 * second, 'VF_PVT')]);
    expect(buildNotificationPlan(afterRhythm, 50 * second)).toEqual([
      { id: 'cycle', kind: 'cycle_due', at: 170 * second },
    ]);

    const afterRosc = fold([
      start(0),
      epinephrine(10 * second),
      rosc(50 * second),
    ]);
    expect(buildNotificationPlan(afterRosc, 50 * second)).toEqual([]);
  });
});
