import { protocol } from '../clinical/protocol';
import type { AdrenalineReminder } from '../domain/reminders';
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
