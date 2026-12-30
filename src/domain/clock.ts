import type { SessionState } from './reducer';
import { isSessionActive } from './selectors';

/** Small clock adjustments (NTP, rounding) should not flag a session. */
export const CLOCK_BACKWARDS_TOLERANCE_MS = 2_000;

function latestStoredTimestamp(state: SessionState): number {
  let latest = state.startedAt ?? 0;
  for (const event of state.events) {
    latest = Math.max(latest, event.at);
  }
  if (state.endedAt !== null) {
    latest = Math.max(latest, state.endedAt);
  }
  return latest;
}

/**
 * Returns true when the device clock seems to have moved backwards within an
 * active session. Timers stay based on stored timestamps; this only flags the
 * session so the recorder knows the device time changed.
 */
export function hasClockMovedBackwards(
  state: SessionState,
  now: number,
  highestSeenNow = 0
): boolean {
  if (!isSessionActive(state) || state.startedAt === null) {
    return false;
  }

  const highWater = Math.max(
    state.startedAt,
    latestStoredTimestamp(state),
    highestSeenNow
  );

  return now < highWater - CLOCK_BACKWARDS_TOLERANCE_MS;
}
