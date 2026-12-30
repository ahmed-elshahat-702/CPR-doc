import { protocol } from '../clinical/protocol';
import type { SessionState } from '../domain/reducer';
import { getAdrenalineReminder } from '../domain/reminders';
import {
  getCycleTimer,
  getLastEpinephrine,
  hasRosc,
  isSessionActive,
} from '../domain/selectors';

/** Product decision (pending owner review): overdue alert repeats every 30 seconds. */
export const OVERDUE_ALERT_REPEAT_MS = 30_000;

/**
 * How many future overdue repeats are scheduled as local notifications.
 * Background JS cannot run a repeating timer, so we pre-schedule a 10 minute
 * window (20 alerts). Foreground repeats continue every 30 seconds without limit.
 * This is a delivery limit, not a clinical rule.
 */
export const OVERDUE_BACKGROUND_REPEAT_COUNT = 20;

export type AlertCueKind = 'cycle_due' | 'adrenaline_window' | 'adrenaline_overdue';

export type AlertCue = {
  kind: AlertCueKind;
  key: string;
  severity: 'warning' | 'error';
};

function overdueStartsAtMs(lastDoseAt: number): number {
  return (
    lastDoseAt +
    (protocol.reminders.adrenaline.overdueAfterSeconds + 1) * 1000
  );
}

export function getDueAlertCues(state: SessionState, now: number): AlertCue[] {
  if (!isSessionActive(state) || hasRosc(state)) {
    return [];
  }

  const cues: AlertCue[] = [];
  const cycle = getCycleTimer(state, now);
  if (cycle?.isDue) {
    cues.push({
      kind: 'cycle_due',
      key: `cycle:${cycle.dueAt}`,
      severity: 'warning',
    });
  }

  const reminder = getAdrenalineReminder(state, now);
  if (reminder.status === 'window_open' && reminder.lastDoseAt !== null) {
    cues.push({
      kind: 'adrenaline_window',
      key: `window:${reminder.lastDoseAt}`,
      severity: 'warning',
    });
  } else if (reminder.status === 'overdue' && reminder.lastDoseAt !== null) {
    const elapsedMs = Math.max(0, now - reminder.lastDoseAt);
    const repeatIndex = Math.floor(
      Math.max(0, elapsedMs - (overdueStartsAtMs(reminder.lastDoseAt) - reminder.lastDoseAt)) /
        OVERDUE_ALERT_REPEAT_MS
    );
    cues.push({
      kind: 'adrenaline_overdue',
      key: `overdue:${reminder.lastDoseAt}:${repeatIndex}`,
      severity: 'error',
    });
  }

  return cues;
}

export type PlannedNotificationKind = AlertCueKind;

export type PlannedNotification = {
  id: string;
  kind: PlannedNotificationKind;
  at: number;
};

export function buildNotificationPlan(
  state: SessionState,
  now: number
): PlannedNotification[] {
  if (!isSessionActive(state) || hasRosc(state)) {
    return [];
  }

  const plan: PlannedNotification[] = [];

  const cycle = getCycleTimer(state, now);
  if (cycle && !cycle.isDue && cycle.dueAt > now) {
    plan.push({ id: 'cycle', kind: 'cycle_due', at: cycle.dueAt });
  }

  const lastDose = getLastEpinephrine(state);
  if (lastDose) {
    const windowAt =
      lastDose.at + protocol.reminders.adrenaline.windowOpenAtSeconds * 1000;
    const overdueAt = overdueStartsAtMs(lastDose.at);

    if (windowAt > now) {
      plan.push({ id: 'adrenaline-window', kind: 'adrenaline_window', at: windowAt });
    }
    for (let index = 0; index < OVERDUE_BACKGROUND_REPEAT_COUNT; index += 1) {
      const at = overdueAt + index * OVERDUE_ALERT_REPEAT_MS;
      if (at <= now) {
        continue;
      }
      plan.push({
        id: index === 0 ? 'adrenaline-overdue' : `adrenaline-overdue-${index}`,
        kind: 'adrenaline_overdue',
        at,
      });
    }
  }

  return plan.sort((left, right) => left.at - right.at);
}
