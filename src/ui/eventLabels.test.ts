import type {
  AntiarrhythmicEvent,
  EpinephrineEvent,
  RhythmEvent,
  RoscEvent,
  ShockEvent,
  StartEvent,
} from '../domain/events';
import { getEventLabel } from './eventLabels';

const base = {
  sessionId: 'session-1',
  at: 1_000,
};

describe('getEventLabel', () => {
  it('returns Arabic labels with medical terms kept in English', () => {
    const start: StartEvent = {
      ...base,
      id: 'e1',
      type: 'START',
      payload: {},
      seq: 1,
    };
    const shock: ShockEvent = {
      ...base,
      id: 'e2',
      type: 'SHOCK',
      payload: {},
      seq: 2,
    };
    const rhythm: RhythmEvent = {
      ...base,
      id: 'e3',
      type: 'RHYTHM',
      payload: { rhythm: 'VF_PVT' },
      seq: 3,
    };
    const epinephrine: EpinephrineEvent = {
      ...base,
      id: 'e4',
      type: 'EPINEPHRINE',
      payload: { doseMg: 1 },
      seq: 4,
    };
    const rosc: RoscEvent = {
      ...base,
      id: 'e5',
      type: 'ROSC',
      payload: {},
      seq: 5,
    };

    expect(getEventLabel(start)).toBe('بداية الجلسة');
    expect(getEventLabel(shock)).toBe('Shock');
    expect(getEventLabel(rhythm)).toBe('فحص الـ rhythm');
    expect(getEventLabel(epinephrine)).toBe('Adrenaline');
    expect(getEventLabel(rosc)).toBe('ROSC');
  });

  it('names the specific antiarrhythmic drug', () => {
    const amiodarone: AntiarrhythmicEvent = {
      ...base,
      id: 'e1',
      type: 'ANTIARRHYTHMIC',
      payload: { drug: 'AMIODARONE', doseNumber: 1 },
      seq: 1,
    };
    const lidocaine: AntiarrhythmicEvent = {
      ...base,
      id: 'e2',
      type: 'ANTIARRHYTHMIC',
      payload: { drug: 'LIDOCAINE', doseNumber: 2 },
      seq: 2,
    };

    expect(getEventLabel(amiodarone)).toBe('Amiodarone');
    expect(getEventLabel(lidocaine)).toBe('Lidocaine');
  });
});
