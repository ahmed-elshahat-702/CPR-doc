import { protocol } from '../clinical/protocol';
import type { Outcome } from '../domain/events';
import type { SessionState } from '../domain/reducer';
import { getReportSummary, getReportTimeline } from '../domain/report';
import { formatDateTime, formatDuration } from './format';
import { buildAntiarrhythmicOptions } from './liveCopy';
import { strings } from './strings.ar';

type SessionEvent = SessionState['events'][number];

export type ReportSessionMeta = {
  startedAt: number;
  endedAt: number | null;
  outcome: Outcome | null;
  protocolVersion: string;
  appVersion: string;
  clockBackwardsAt: number | null;
};

export type ReportViewRow = {
  label: string;
  value: string;
};

export type ReportTimelineRow = {
  id: string;
  timeText: string;
  label: string;
};

export type ReportViewModel = {
  startedAtText: string;
  durationText: string;
  outcomeText: string;
  counts: ReportViewRow[];
  meta: ReportViewRow[];
  timeline: ReportTimelineRow[];
  clockBackwards: boolean;
};

export function getOutcomeLabel(outcome: Outcome | null): string {
  switch (outcome) {
    case 'ROSC':
      return strings.endSheet.rosc;
    case 'STOPPED':
      return strings.endSheet.stopped;
    case 'TRANSFERRED':
      return strings.endSheet.transferred;
    default:
      return '—';
  }
}

export function getReportEventLabel(event: SessionEvent): string {
  switch (event.type) {
    case 'START':
      return strings.report.startEvent;
    case 'RHYTHM':
      return event.payload.rhythm === 'VF_PVT'
        ? strings.report.rhythmVF
        : strings.report.rhythmAsystole;
    case 'SHOCK':
      return event.payload.energyJ === undefined
        ? strings.events.shock
        : strings.report.shockEnergy(event.payload.energyJ);
    case 'EPINEPHRINE':
      return strings.report.adrenalineDose(event.payload.doseMg);
    case 'ANTIARRHYTHMIC': {
      const match = buildAntiarrhythmicOptions().find(
        (option) =>
          option.drug === event.payload.drug &&
          option.doseNumber === event.payload.doseNumber
      );
      return match?.label ?? strings.events.amiodarone;
    }
    case 'AIRWAY':
      return event.payload.airway === 'ETT'
        ? strings.report.airwayETT
        : strings.report.airwaySupraglottic;
    case 'ETCO2':
      return strings.report.etco2(event.payload.etco2MmHg);
    case 'CAUSE_CHECK': {
      const checked = new Set(event.payload.checkedCauseIds);
      const names = protocol.reversibleCauses
        .filter((cause) => checked.has(cause.id))
        .map((cause) => cause.label);
      return names.length === 0
        ? strings.report.causesLabel
        : strings.report.causesWithList(names.join('، '));
    }
    case 'ROSC':
      return strings.events.rosc;
    case 'END':
      return strings.events.end;
  }
}

export function buildReportViewModel(
  session: ReportSessionMeta,
  state: SessionState
): ReportViewModel | null {
  const summary = getReportSummary(state);
  if (!summary) {
    return null;
  }

  return {
    startedAtText: formatDateTime(summary.startedAt),
    durationText: formatDuration(summary.durationSeconds),
    outcomeText: getOutcomeLabel(summary.outcome),
    counts: [
      { label: strings.report.shocks, value: String(summary.counts.shocks) },
      { label: strings.report.adrenaline, value: String(summary.counts.epinephrine) },
      { label: strings.report.rhythms, value: String(summary.counts.rhythms) },
      {
        label: strings.report.antiarrhythmics,
        value: String(summary.counts.antiarrhythmics),
      },
      { label: strings.report.airways, value: String(summary.counts.airways) },
    ],
    meta: [
      { label: strings.report.protocol, value: session.protocolVersion },
      { label: strings.report.appVersion, value: session.appVersion },
    ],
    timeline: getReportTimeline(state).map((item) => ({
      id: item.id,
      timeText: formatDuration(item.offsetSeconds),
      label: getReportEventLabel(item.event),
    })),
    clockBackwards: session.clockBackwardsAt !== null,
  };
}
