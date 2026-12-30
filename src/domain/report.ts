import type { Outcome } from './events';
import type { SessionState } from './reducer';

type SessionEvent = SessionState['events'][number];

export type ReportCounts = {
  shocks: number;
  epinephrine: number;
  rhythms: number;
  antiarrhythmics: number;
  airways: number;
};

export type ReportSummary = {
  startedAt: number;
  endedAt: number;
  durationSeconds: number;
  outcome: Outcome | null;
  counts: ReportCounts;
};

export type ReportTimelineItem = {
  id: string;
  event: SessionEvent;
  offsetSeconds: number;
};

function countType(events: readonly SessionEvent[], type: SessionEvent['type']): number {
  return events.filter((event) => event.type === type).length;
}

export function getReportSummary(state: SessionState): ReportSummary | null {
  if (state.startedAt === null || state.endedAt === null) {
    return null;
  }

  const startedAt = state.startedAt;
  const endedAt = state.endedAt;

  return {
    startedAt,
    endedAt,
    durationSeconds: Math.max(0, Math.floor((endedAt - startedAt) / 1000)),
    outcome: state.outcome,
    counts: {
      shocks: countType(state.events, 'SHOCK'),
      epinephrine: countType(state.events, 'EPINEPHRINE'),
      rhythms: countType(state.events, 'RHYTHM'),
      antiarrhythmics: countType(state.events, 'ANTIARRHYTHMIC'),
      airways: countType(state.events, 'AIRWAY'),
    },
  };
}

/** Active events in order with their offset from the session start. */
export function getReportTimeline(state: SessionState): ReportTimelineItem[] {
  if (state.startedAt === null) {
    return [];
  }

  return state.events.map((event) => ({
    id: event.id,
    event,
    offsetSeconds: Math.max(0, Math.floor((event.at - state.startedAt!) / 1000)),
  }));
}
