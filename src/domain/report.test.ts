import type {
  AirwayEvent,
  AntiarrhythmicEvent,
  AppEvent,
  EndEvent,
  EpinephrineEvent,
  RhythmEvent,
  RoscEvent,
  ShockEvent,
  StartEvent,
  VoidEvent,
} from './events';
import { getReportSummary, getReportTimeline } from './report';
import { EMPTY_SESSION_STATE, reduceEvents } from './reducer';

const sessionId = 'session-report';

function start(at: number): StartEvent {
  return { id: 'start', sessionId, seq: 1, type: 'START', at, payload: {} };
}

function rhythm(at: number): RhythmEvent {
  return {
    id: 'rhythm',
    sessionId,
    seq: 2,
    type: 'RHYTHM',
    at,
    payload: { rhythm: 'VF_PVT' },
  };
}

function shock(id: string, at: number, seq: number): ShockEvent {
  return { id, sessionId, seq, type: 'SHOCK', at, payload: { energyJ: 200 } };
}

function epinephrine(at: number): EpinephrineEvent {
  return {
    id: 'epi',
    sessionId,
    seq: 4,
    type: 'EPINEPHRINE',
    at,
    payload: { doseMg: 1 },
  };
}

function antiarrhythmic(at: number): AntiarrhythmicEvent {
  return {
    id: 'anti',
    sessionId,
    seq: 7,
    type: 'ANTIARRHYTHMIC',
    at,
    payload: { drug: 'AMIODARONE', doseNumber: 1 },
  };
}

function airway(at: number): AirwayEvent {
  return {
    id: 'airway',
    sessionId,
    seq: 8,
    type: 'AIRWAY',
    at,
    payload: { airway: 'ETT' },
  };
}

function rosc(at: number): RoscEvent {
  return { id: 'rosc', sessionId, seq: 9, type: 'ROSC', at, payload: {} };
}

function end(at: number, outcome: EndEvent['payload']['outcome']): EndEvent {
  return { id: 'end', sessionId, seq: 10, type: 'END', at, payload: { outcome } };
}

describe('report domain helpers', () => {
  it('returns no summary for an empty or active session', () => {
    expect(getReportSummary(EMPTY_SESSION_STATE)).toBeNull();

    const active = reduceEvents([start(0)]);
    expect(getReportSummary(active)).toBeNull();
    expect(getReportTimeline(active)).toEqual([
      { id: 'start', event: active.events[0], offsetSeconds: 0 },
    ]);
  });

  it('summarizes duration, outcome and active counts after undo', () => {
    const voidShock: VoidEvent = {
      id: 'void-shock',
      sessionId,
      seq: 6,
      type: 'VOID',
      at: 125_000,
      payload: { targetEventId: 'shock-2' },
    };
    const events: AppEvent[] = [
      start(0),
      rhythm(50_999),
      shock('shock-1', 60_000, 3),
      epinephrine(90_000),
      shock('shock-2', 120_000, 5),
      voidShock,
      antiarrhythmic(150_000),
      airway(180_000),
      rosc(570_999),
      end(570_999, 'ROSC'),
    ];

    const state = reduceEvents(events);
    const summary = getReportSummary(state);

    expect(summary).toEqual({
      startedAt: 0,
      endedAt: 570_999,
      durationSeconds: 570,
      outcome: 'ROSC',
      counts: {
        shocks: 1,
        epinephrine: 1,
        rhythms: 1,
        antiarrhythmics: 1,
        airways: 1,
      },
    });
  });

  it('builds a timeline of active events only with offset seconds', () => {
    const voidShock: VoidEvent = {
      id: 'void-shock',
      sessionId,
      seq: 6,
      type: 'VOID',
      at: 125_000,
      payload: { targetEventId: 'shock-2' },
    };
    const state = reduceEvents([
      start(0),
      rhythm(50_999),
      shock('shock-1', 60_000, 3),
      epinephrine(90_000),
      shock('shock-2', 120_000, 5),
      voidShock,
      end(570_999, 'STOPPED'),
    ]);

    const timeline = getReportTimeline(state);

    expect(timeline.map((item) => item.event.type)).toEqual([
      'START',
      'RHYTHM',
      'SHOCK',
      'EPINEPHRINE',
      'END',
    ]);
    expect(timeline.map((item) => item.id)).not.toContain('shock-2');
    expect(timeline.map((item) => item.id)).not.toContain('void-shock');
    expect(timeline.map((item) => item.offsetSeconds)).toEqual([0, 50, 60, 90, 570]);
  });

  it('clamps negative offsets caused by a backwards device clock', () => {
    const state = reduceEvents([
      start(100_000),
      shock('shock-early', 96_500, 2),
      end(200_000, 'TRANSFERRED'),
    ]);

    const timeline = getReportTimeline(state);
    expect(timeline[1].offsetSeconds).toBe(0);
  });
});
