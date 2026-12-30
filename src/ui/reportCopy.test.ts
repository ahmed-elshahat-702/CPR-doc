import type {
  AirwayEvent,
  AntiarrhythmicEvent,
  AppEvent,
  CauseCheckEvent,
  EndEvent,
  EpinephrineEvent,
  Etco2Event,
  RhythmEvent,
  RoscEvent,
  ShockEvent,
  StartEvent,
} from '../domain/events';
import { reduceEvents } from '../domain/reducer';
import {
  buildReportViewModel,
  getOutcomeLabel,
  getReportEventLabel,
  type ReportSessionMeta,
} from './reportCopy';
import { strings } from './strings.ar';

const sessionId = 'session-1';

function start(at = 0): StartEvent {
  return { id: 'start', sessionId, seq: 1, type: 'START', at, payload: {} };
}

describe('report copy', () => {
  it('labels outcomes and falls back when missing', () => {
    expect(getOutcomeLabel('ROSC')).toBe(strings.endSheet.rosc);
    expect(getOutcomeLabel('STOPPED')).toBe(strings.endSheet.stopped);
    expect(getOutcomeLabel('TRANSFERRED')).toBe(strings.endSheet.transferred);
    expect(getOutcomeLabel(null)).toBe('—');
  });

  it('labels every event with its stored details', () => {
    const rhythm: RhythmEvent = {
      id: 'rhythm',
      sessionId,
      seq: 2,
      type: 'RHYTHM',
      at: 1_000,
      payload: { rhythm: 'ASYSTOLE_PEA' },
    };
    const shockWithEnergy: ShockEvent = {
      id: 'shock-1',
      sessionId,
      seq: 3,
      type: 'SHOCK',
      at: 2_000,
      payload: { energyJ: 200 },
    };
    const shockWithoutEnergy: ShockEvent = {
      id: 'shock-2',
      sessionId,
      seq: 4,
      type: 'SHOCK',
      at: 3_000,
      payload: {},
    };
    const epinephrine: EpinephrineEvent = {
      id: 'epi',
      sessionId,
      seq: 5,
      type: 'EPINEPHRINE',
      at: 4_000,
      payload: { doseMg: 1 },
    };
    const amiodarone: AntiarrhythmicEvent = {
      id: 'amio',
      sessionId,
      seq: 6,
      type: 'ANTIARRHYTHMIC',
      at: 5_000,
      payload: { drug: 'AMIODARONE', doseNumber: 2 },
    };
    const lidocaine: AntiarrhythmicEvent = {
      id: 'lido',
      sessionId,
      seq: 7,
      type: 'ANTIARRHYTHMIC',
      at: 6_000,
      payload: { drug: 'LIDOCAINE', doseNumber: 1 },
    };
    const ett: AirwayEvent = {
      id: 'ett',
      sessionId,
      seq: 8,
      type: 'AIRWAY',
      at: 7_000,
      payload: { airway: 'ETT' },
    };
    const supraglottic: AirwayEvent = {
      id: 'supra',
      sessionId,
      seq: 9,
      type: 'AIRWAY',
      at: 8_000,
      payload: { airway: 'SUPRAGLOTTIC' },
    };
    const etco2: Etco2Event = {
      id: 'etco2',
      sessionId,
      seq: 10,
      type: 'ETCO2',
      at: 9_000,
      payload: { etco2MmHg: 32 },
    };
    const causes: CauseCheckEvent = {
      id: 'causes',
      sessionId,
      seq: 11,
      type: 'CAUSE_CHECK',
      at: 10_000,
      payload: { checkedCauseIds: ['hypoxia', 'hypovolemia'] },
    };
    const emptyCauses: CauseCheckEvent = {
      id: 'causes-empty',
      sessionId,
      seq: 12,
      type: 'CAUSE_CHECK',
      at: 11_000,
      payload: { checkedCauseIds: [] },
    };
    const rosc: RoscEvent = {
      id: 'rosc',
      sessionId,
      seq: 13,
      type: 'ROSC',
      at: 12_000,
      payload: {},
    };
    const end: EndEvent = {
      id: 'end',
      sessionId,
      seq: 14,
      type: 'END',
      at: 13_000,
      payload: { outcome: 'ROSC' },
    };

    expect(getReportEventLabel(start())).toBe(strings.report.startEvent);
    expect(getReportEventLabel(rhythm)).toBe(strings.report.rhythmAsystole);
    expect(getReportEventLabel({ ...rhythm, payload: { rhythm: 'VF_PVT' } })).toBe(
      strings.report.rhythmVF
    );
    expect(getReportEventLabel(shockWithEnergy)).toBe('Shock 200 J');
    expect(getReportEventLabel(shockWithoutEnergy)).toBe(strings.events.shock);
    expect(getReportEventLabel(epinephrine)).toBe('Adrenaline 1 mg');
    expect(getReportEventLabel(amiodarone)).toBe('Amiodarone 150 mg');
    expect(getReportEventLabel(lidocaine)).toBe('Lidocaine 1\u20131.5 mg/kg');
    expect(getReportEventLabel(ett)).toBe(strings.report.airwayETT);
    expect(getReportEventLabel(supraglottic)).toBe(strings.report.airwaySupraglottic);
    expect(getReportEventLabel(etco2)).toBe('ETCO2 32 mmHg');
    expect(getReportEventLabel(causes)).toBe('Hs و Ts: Hypovolemia، Hypoxia');
    expect(getReportEventLabel(emptyCauses)).toBe(strings.report.causesLabel);
    expect(getReportEventLabel(rosc)).toBe(strings.events.rosc);
    expect(getReportEventLabel(end)).toBe(strings.events.end);
  });

  it('builds the view model with summary, counts, versions and warning', () => {
    const startedAt = new Date(2026, 11, 30, 9, 5, 0).getTime();
    const events: AppEvent[] = [
      start(startedAt),
      {
        id: 'shock',
        sessionId,
        seq: 2,
        type: 'SHOCK',
        at: startedAt + 60_000,
        payload: { energyJ: 200 },
      },
      {
        id: 'end',
        sessionId,
        seq: 3,
        type: 'END',
        at: startedAt + 570_000,
        payload: { outcome: 'ROSC' },
      },
    ];
    const state = reduceEvents(events);
    const session: ReportSessionMeta = {
      startedAt,
      endedAt: startedAt + 570_000,
      outcome: 'ROSC',
      protocolVersion: 'AHA 2025',
      appVersion: '1.0.0',
      clockBackwardsAt: startedAt + 1_000,
    };

    const view = buildReportViewModel(session, state);

    expect(view).toEqual({
      startedAtText: '30/12/2026 09:05',
      durationText: '09:30',
      outcomeText: strings.endSheet.rosc,
      counts: [
        { label: strings.report.shocks, value: '1' },
        { label: strings.report.adrenaline, value: '0' },
        { label: strings.report.rhythms, value: '0' },
        { label: strings.report.antiarrhythmics, value: '0' },
        { label: strings.report.airways, value: '0' },
      ],
      meta: [
        { label: strings.report.protocol, value: 'AHA 2025' },
        { label: strings.report.appVersion, value: '1.0.0' },
      ],
      timeline: [
        { id: 'start', timeText: '00:00', label: strings.report.startEvent },
        { id: 'shock', timeText: '01:00', label: 'Shock 200 J' },
        { id: 'end', timeText: '09:30', label: strings.events.end },
      ],
      clockBackwards: true,
    });
    expect(buildReportViewModel(session, reduceEvents([start(startedAt)]))).toBeNull();
  });
});
