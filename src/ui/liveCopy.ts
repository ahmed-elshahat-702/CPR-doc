import { protocol } from '../clinical/protocol';
import type { AntiarrhythmicDrug, DoseNumber, ReversibleCauseId } from '../domain/events';
import type { AdrenalineReminder } from '../domain/reminders';
import type { CompressionMode } from '../domain/selectors';
import { formatDuration } from './format';
import { strings } from './strings.ar';

/** Returns a positive integer joule value, or null for empty/invalid input. */
export function parseCustomEnergy(input: string): number | null {
  const trimmed = input.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const value = Number.parseInt(trimmed, 10);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

export const quickShockEnergies: readonly number[] = Array.from(
  new Set([
    protocol.defibrillation.biphasic.exampleEnergyJ.min,
    protocol.defibrillation.biphasic.exampleEnergyJ.max,
  ])
);

/** Returns a non-negative integer ETCO2 value, or null for empty/invalid input. */
export function parseEtco2(input: string): number | null {
  const trimmed = input.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const value = Number.parseInt(trimmed, 10);
  return Number.isSafeInteger(value) ? value : null;
}

export type AntiarrhythmicOption = {
  drug: AntiarrhythmicDrug;
  doseNumber: DoseNumber;
  label: string;
};

function formatNumberRange(min: number, max: number): string {
  return `${min}\u2013${max}`;
}

export function buildAntiarrhythmicOptions(): readonly AntiarrhythmicOption[] {
  const { amiodarone, lidocaine } = protocol.antiarrhythmics;
  return [
    {
      drug: 'AMIODARONE',
      doseNumber: 1,
      label: `Amiodarone ${amiodarone.firstDoseMg} mg`,
    },
    {
      drug: 'AMIODARONE',
      doseNumber: 2,
      label: `Amiodarone ${amiodarone.secondDoseMg} mg`,
    },
    {
      drug: 'LIDOCAINE',
      doseNumber: 1,
      label: `Lidocaine ${formatNumberRange(
        lidocaine.firstDoseMgPerKg.min,
        lidocaine.firstDoseMgPerKg.max
      )} mg/kg`,
    },
    {
      drug: 'LIDOCAINE',
      doseNumber: 2,
      label: `Lidocaine ${formatNumberRange(
        lidocaine.secondDoseMgPerKg.min,
        lidocaine.secondDoseMgPerKg.max
      )} mg/kg`,
    },
  ];
}

export function toggleCauseId(
  selected: readonly ReversibleCauseId[],
  causeId: ReversibleCauseId
): ReversibleCauseId[] {
  const next = new Set(selected);
  if (next.has(causeId)) {
    next.delete(causeId);
  } else {
    next.add(causeId);
  }
  return protocol.reversibleCauses.map((cause) => cause.id).filter((id) => next.has(id));
}

export type AdrenalineTone = 'neutral' | 'due' | 'danger';

export type AdrenalineView = {
  tone: AdrenalineTone;
  title: string;
  detail: string;
  timer: string;
};

const NO_TIMER = '--:--';

export function buildAdrenalineView(reminder: AdrenalineReminder): AdrenalineView {
  const { count } = reminder;
  const elapsed =
    reminder.elapsedSeconds === null ? NO_TIMER : formatDuration(reminder.elapsedSeconds);
  const { min, max } = protocol.epinephrine.intervalMinutes;

  switch (reminder.status) {
    case 'hidden':
      return {
        tone: 'neutral',
        title: strings.adrenaline.hiddenTitle,
        detail:
          count === 0 || reminder.lastDoseAt === null
            ? strings.adrenaline.hiddenNoDoses
            : strings.adrenaline.hiddenWithDoses(count),
        timer: reminder.lastDoseAt === null ? NO_TIMER : elapsed,
      };
    case 'due_now':
      return {
        tone: 'due',
        title: strings.adrenaline.dueTitle,
        detail: strings.adrenaline.dueDetail(count),
        timer: NO_TIMER,
      };
    case 'neutral':
      return {
        tone: 'neutral',
        title: strings.adrenaline.neutralTitle,
        detail: strings.adrenaline.neutralDetail(count),
        timer: elapsed,
      };
    case 'window_open':
      return {
        tone: 'due',
        title: strings.adrenaline.windowTitle,
        detail: strings.adrenaline.windowDetail(min, max, count),
        timer: elapsed,
      };
    case 'overdue':
      return {
        tone: 'danger',
        title: strings.adrenaline.overdueTitle,
        detail: strings.adrenaline.overdueDetail(min, max, count),
        timer: elapsed,
      };
  }
}

export function buildAdrenalineLogLabel(): string {
  return `${strings.adrenaline.logButtonPrefix} ${protocol.epinephrine.doseMg} ${strings.adrenaline.logUnit}`;
}

export function getCompressionModeLabel(mode: CompressionMode): string {
  return mode === 'CONTINUOUS'
    ? strings.settings.compressionContinuous
    : strings.settings.compression30_2;
}
