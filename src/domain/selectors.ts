import { protocol } from '../clinical/protocol';
import type {
  CauseCheckEvent,
  EpinephrineEvent,
  ReversibleCauseId,
  RhythmEvent,
  ShockEvent,
} from './events';
import type { SessionState } from './reducer';

type SessionEvent = SessionState['events'][number];

function findLastEvent<T extends SessionEvent['type']>(
  state: SessionState,
  type: T
): Extract<SessionEvent, { type: T }> | null {
  for (let index = state.events.length - 1; index >= 0; index -= 1) {
    const event = state.events[index];
    if (event.type === type) {
      return event as Extract<SessionEvent, { type: T }>;
    }
  }
  return null;
}

export function isSessionActive(state: SessionState): boolean {
  return state.startedAt !== null && state.endedAt === null;
}

export function hasRosc(state: SessionState): boolean {
  return state.events.some((event) => event.type === 'ROSC');
}

export function hasAdvancedAirway(state: SessionState): boolean {
  return state.events.some((event) => event.type === 'AIRWAY');
}

export function getLastRhythm(state: SessionState): RhythmEvent | null {
  return findLastEvent(state, 'RHYTHM');
}

export function getLastShock(state: SessionState): ShockEvent | null {
  return findLastEvent(state, 'SHOCK');
}

export function getLastEpinephrine(state: SessionState): EpinephrineEvent | null {
  return findLastEvent(state, 'EPINEPHRINE');
}

export function getLastCauseCheck(state: SessionState): CauseCheckEvent | null {
  return findLastEvent(state, 'CAUSE_CHECK');
}

export function getCheckedCauseIds(state: SessionState): ReversibleCauseId[] {
  return getLastCauseCheck(state)?.payload.checkedCauseIds ?? [];
}

export function countShocks(state: SessionState): number {
  return state.events.filter((event) => event.type === 'SHOCK').length;
}

export function countEpinephrine(state: SessionState): number {
  return state.events.filter((event) => event.type === 'EPINEPHRINE').length;
}

export function getElapsedMs(state: SessionState, now: number): number {
  if (state.startedAt === null) {
    return 0;
  }
  const end = state.endedAt ?? now;
  return Math.max(0, end - state.startedAt);
}

export function getElapsedSeconds(state: SessionState, now: number): number {
  return Math.floor(getElapsedMs(state, now) / 1000);
}

export type CycleTimer = {
  startedAt: number;
  dueAt: number;
  elapsedSeconds: number;
  remainingSeconds: number;
  isDue: boolean;
};

export function getCycleTimer(state: SessionState, now: number): CycleTimer | null {
  if (!isSessionActive(state) || state.startedAt === null || hasRosc(state)) {
    return null;
  }

  const lastRhythm = getLastRhythm(state);
  const cycleStartedAt = lastRhythm ? lastRhythm.at : state.startedAt;
  const cycleDurationMs = protocol.rhythm.checkEverySeconds * 1000;
  const dueAt = cycleStartedAt + cycleDurationMs;
  const elapsedMs = Math.max(0, now - cycleStartedAt);
  const remainingMs = Math.max(0, dueAt - now);

  return {
    startedAt: cycleStartedAt,
    dueAt,
    elapsedSeconds: Math.floor(elapsedMs / 1000),
    remainingSeconds: Math.ceil(remainingMs / 1000),
    isDue: now >= dueAt,
  };
}

export function getSecondsSinceLastEpinephrine(state: SessionState, now: number): number | null {
  const lastDose = getLastEpinephrine(state);
  if (!lastDose) {
    return null;
  }
  return Math.max(0, Math.floor((now - lastDose.at) / 1000));
}

export type CompressionMode = 'RATIO_30_2' | 'CONTINUOUS';

export function getCompressionMode(
  state: SessionState,
  preferredMode: CompressionMode = 'RATIO_30_2'
): CompressionMode {
  return hasAdvancedAirway(state) ? 'CONTINUOUS' : preferredMode;
}
