import { protocol } from './protocol';

describe('protocol', () => {
  it('identifies the source and unreviewed status', () => {
    expect(protocol.version).toBe('AHA 2025');
    expect(protocol.source.reviewStatus).toBe('NOT REVIEWED');
  });

  it('matches compression and cycle values', () => {
    expect(protocol.compressions.ratePerMinute).toEqual({ min: 100, max: 120 });
    expect(protocol.metronome.defaultRatePerMinute).toBe(110);
    expect(protocol.compressions.depthCm).toEqual({ min: 5 });
    expect(protocol.compressions.fullRecoil).toBe(true);
    expect(protocol.compressions.changeCompressorEverySeconds).toBe(120);
    expect(protocol.compressions.changeSoonerIfTired).toBe(true);
    expect(protocol.rhythm.checkEverySeconds).toBe(120);
  });

  it('matches ventilation values', () => {
    expect(protocol.ventilation.noAdvancedAirway).toEqual({ compressions: 30, breaths: 2 });
    expect(protocol.ventilation.advancedAirway).toEqual({
      continuousCompressions: true,
      breathEverySeconds: 6,
    });
  });

  it('matches epinephrine and reminder thresholds', () => {
    expect(protocol.epinephrine).toEqual({
      route: 'IV/IO',
      doseMg: 1,
      intervalMinutes: { min: 3, max: 5 },
    });
    expect(protocol.reminders.adrenaline.windowOpenAtSeconds).toBe(180);
    expect(protocol.reminders.adrenaline.overdueAfterSeconds).toBe(300);
    expect(protocol.reminders.adrenaline.shockable).toEqual({
      noAdrenalineReminderBeforeShocks: 2,
      adrenalineDueAtShocks: 2,
      considerAntiarrhythmicAtShocks: 3,
    });
  });

  it('matches antiarrhythmic doses', () => {
    expect(protocol.antiarrhythmics.amiodarone).toEqual({
      route: 'IV/IO',
      firstDoseMg: 300,
      secondDoseMg: 150,
    });
    expect(protocol.antiarrhythmics.lidocaine).toEqual({
      route: 'IV/IO',
      firstDoseMgPerKg: { min: 1, max: 1.5 },
      secondDoseMgPerKg: { min: 0.5, max: 0.75 },
    });
  });

  it('matches defibrillation and capnography rules', () => {
    expect(protocol.defibrillation.biphasic).toEqual({
      recommendation: 'manufacturer',
      exampleEnergyJ: { min: 120, max: 200 },
      useMaximumIfUnknown: true,
      laterDoses: 'equal_or_higher',
    });
    expect(protocol.defibrillation.monophasic).toEqual({ energyJ: 360 });
    expect(protocol.capnography.lowOrFallingEtco2Action).toBe('reassess_cpr_quality');
  });

  it('lists all reversible causes in order with exact labels', () => {
    expect(protocol.reversibleCauses.map((cause) => cause.label)).toEqual([
      'Hypovolemia',
      'Hypoxia',
      'Hydrogen ion (acidosis)',
      'Hypo/hyperkalemia',
      'Hypothermia',
      'Tension pneumothorax',
      'Tamponade (cardiac)',
      'Toxins',
      'Thrombosis (pulmonary)',
      'Thrombosis (coronary)',
    ]);
  });
});
