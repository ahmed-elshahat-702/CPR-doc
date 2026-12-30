// Clinical values copied from docs/CLINICAL_RULES.md.
// Source: American Heart Association, 2025 Adult Cardiac Arrest Algorithm.
// Review status: NOT REVIEWED. Do not change values without updating docs/CLINICAL_RULES.md.

export const protocol = {
  version: 'AHA 2025',
  source: {
    title: 'American Heart Association, 2025 Adult Cardiac Arrest Algorithm',
    url: 'https://cpr.heart.org/-/media/CPR-Files/CPR-Guidelines-Files/2025-Algorithms/Algorithm-ACLS-CA-250527.pdf',
    reviewStatus: 'NOT REVIEWED',
  },
  compressions: {
    ratePerMinute: { min: 100, max: 120 },
    depthCm: { min: 5 },
    fullRecoil: true,
    changeCompressorEverySeconds: 120,
    changeSoonerIfTired: true,
  },
  rhythm: {
    checkEverySeconds: 120,
  },
  metronome: {
    // Default from PRD F9; stays inside compressions.ratePerMinute (100-120).
    defaultRatePerMinute: 110,
  },
  ventilation: {
    noAdvancedAirway: {
      compressions: 30,
      breaths: 2,
    },
    advancedAirway: {
      continuousCompressions: true,
      breathEverySeconds: 6,
    },
  },
  epinephrine: {
    route: 'IV/IO',
    doseMg: 1,
    intervalMinutes: { min: 3, max: 5 },
  },
  antiarrhythmics: {
    amiodarone: {
      route: 'IV/IO',
      firstDoseMg: 300,
      secondDoseMg: 150,
    },
    lidocaine: {
      route: 'IV/IO',
      firstDoseMgPerKg: { min: 1, max: 1.5 },
      secondDoseMgPerKg: { min: 0.5, max: 0.75 },
    },
  },
  defibrillation: {
    biphasic: {
      recommendation: 'manufacturer',
      exampleEnergyJ: { min: 120, max: 200 },
      useMaximumIfUnknown: true,
      laterDoses: 'equal_or_higher',
    },
    monophasic: {
      energyJ: 360,
    },
  },
  capnography: {
    lowOrFallingEtco2Action: 'reassess_cpr_quality',
  },
  reminders: {
    adrenaline: {
      // 0:00–2:59 neutral, 3:00–5:00 window open, after 5:00 overdue.
      windowOpenAtSeconds: 180,
      overdueAfterSeconds: 300,
      shockable: {
        // VF/pVT with fewer than 2 shocks and no adrenaline yet: no reminder.
        noAdrenalineReminderBeforeShocks: 2,
        adrenalineDueAtShocks: 2,
        considerAntiarrhythmicAtShocks: 3,
      },
    },
  },
  reversibleCauses: [
    { id: 'hypovolemia', label: 'Hypovolemia' },
    { id: 'hypoxia', label: 'Hypoxia' },
    { id: 'hydrogen_ion', label: 'Hydrogen ion (acidosis)' },
    { id: 'hypo_hyperkalemia', label: 'Hypo/hyperkalemia' },
    { id: 'hypothermia', label: 'Hypothermia' },
    { id: 'tension_pneumothorax', label: 'Tension pneumothorax' },
    { id: 'tamponade', label: 'Tamponade (cardiac)' },
    { id: 'toxins', label: 'Toxins' },
    { id: 'thrombosis_pulmonary', label: 'Thrombosis (pulmonary)' },
    { id: 'thrombosis_coronary', label: 'Thrombosis (coronary)' },
  ],
} as const;

export type Protocol = typeof protocol;
