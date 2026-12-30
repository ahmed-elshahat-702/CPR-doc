import { protocol } from '../clinical/protocol';
import type { SessionState } from './reducer';
import {
  countEpinephrine,
  countShocks,
  getLastEpinephrine,
  getLastRhythm,
  getSecondsSinceLastEpinephrine,
  hasRosc,
  isSessionActive,
} from './selectors';

export type AdrenalineReminderStatus = 'hidden' | 'due_now' | 'neutral' | 'window_open' | 'overdue';
export type AdrenalineAlert = 'none' | 'single' | 'repeated';

export type AdrenalineReminder = {
  status: AdrenalineReminderStatus;
  alert: AdrenalineAlert;
  count: number;
  lastDoseAt: number | null;
  elapsedSeconds: number | null;
};

export function getAdrenalineReminder(state: SessionState, now: number): AdrenalineReminder {
  const count = countEpinephrine(state);
  const lastDose = getLastEpinephrine(state);
  const elapsedSeconds = getSecondsSinceLastEpinephrine(state, now);
  const base = {
    count,
    lastDoseAt: lastDose?.at ?? null,
    elapsedSeconds,
  };

  if (!isSessionActive(state) || hasRosc(state)) {
    return { ...base, status: 'hidden', alert: 'none' };
  }

  if (lastDose) {
    const elapsed = elapsedSeconds ?? 0;
    if (elapsed < protocol.reminders.adrenaline.windowOpenAtSeconds) {
      return { ...base, status: 'neutral', alert: 'none' };
    }
    if (elapsed <= protocol.reminders.adrenaline.overdueAfterSeconds) {
      return { ...base, status: 'window_open', alert: 'single' };
    }
    return { ...base, status: 'overdue', alert: 'repeated' };
  }

  const lastRhythm = getLastRhythm(state);
  if (!lastRhythm) {
    return { ...base, status: 'hidden', alert: 'none' };
  }

  if (lastRhythm.payload.rhythm === 'ASYSTOLE_PEA') {
    return { ...base, status: 'due_now', alert: 'none' };
  }

  const shockable = protocol.reminders.adrenaline.shockable;
  const shockCount = countShocks(state);
  if (shockCount < shockable.noAdrenalineReminderBeforeShocks) {
    return { ...base, status: 'hidden', alert: 'none' };
  }
  if (shockCount >= shockable.adrenalineDueAtShocks) {
    return { ...base, status: 'due_now', alert: 'none' };
  }
  return { ...base, status: 'hidden', alert: 'none' };
}

export type AntiarrhythmicReminderStatus = 'hidden' | 'consider';

export type AntiarrhythmicReminder = {
  status: AntiarrhythmicReminderStatus;
  shockCount: number;
};

export function getAntiarrhythmicReminder(state: SessionState): AntiarrhythmicReminder {
  const shockCount = countShocks(state);
  const base = { shockCount };

  if (!isSessionActive(state) || hasRosc(state)) {
    return { ...base, status: 'hidden' };
  }

  const lastRhythm = getLastRhythm(state);
  const threshold = protocol.reminders.adrenaline.shockable.considerAntiarrhythmicAtShocks;
  if (lastRhythm?.payload.rhythm === 'VF_PVT' && shockCount >= threshold) {
    return { ...base, status: 'consider' };
  }

  return { ...base, status: 'hidden' };
}
