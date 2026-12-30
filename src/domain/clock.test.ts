import type {
  AppEvent,
  EndEvent,
  RhythmEvent,
  StartEvent,
} from './events';
import { CLOCK_BACKWARDS_TOLERANCE_MS, hasClockMovedBackwards } from './clock';
import { reduceEvents, type SessionState } from './reducer';

const sessionId = 'session-1';
let seq = 0;

function base() {
  seq += 1;
  return { id: `clock-${seq}`, sessionId, seq };
}

function start(at: number): StartEvent {
  return { ...base(), type: 'START', at, payload: {} };
}

function rhythm(at: number): RhythmEvent {
  return { ...base(), type: 'RHYTHM', at, payload: { rhythm: 'VF_PVT' } };
}

function end(at: number): EndEvent {
  return { ...base(), type: 'END', at, payload: { outcome: 'STOPPED' } };
}

function fold(events: AppEvent[]): SessionState {
  return reduceEvents(events);
}

describe('clock change detection', () => {
  it('does not flag a normal running clock', () => {
    const state = fold([start(100_000), rhythm(130_000)]);
    expect(hasClockMovedBackwards(state, 130_000)).toBe(false);
    expect(hasClockMovedBackwards(state, 135_000)).toBe(false);
    expect(hasClockMovedBackwards(state, 135_000, 134_000)).toBe(false);
  });

  it('ignores small backwards adjustments within tolerance', () => {
    const state = fold([start(100_000), rhythm(130_000)]);
    expect(
      hasClockMovedBackwards(state, 130_000 - CLOCK_BACKWARDS_TOLERANCE_MS)
    ).toBe(false);
    expect(
      hasClockMovedBackwards(state, 130_000 - CLOCK_BACKWARDS_TOLERANCE_MS - 1)
    ).toBe(true);
  });

  it('flags a clock earlier than the highest time already seen', () => {
    const state = fold([start(100_000)]);
    expect(hasClockMovedBackwards(state, 107_999, 110_000)).toBe(true);
    expect(
      hasClockMovedBackwards(
        state,
        110_000 - CLOCK_BACKWARDS_TOLERANCE_MS,
        110_000
      )
    ).toBe(false);
  });

  it('flags a restored session whose clock is behind its start time', () => {
    const state = fold([start(200_000)]);
    expect(hasClockMovedBackwards(state, 197_999)).toBe(true);
    expect(hasClockMovedBackwards(state, 198_000)).toBe(false);
  });

  it('does not flag sessions that are not active', () => {
    const ended = fold([start(100_000), end(160_000)]);
    expect(hasClockMovedBackwards(ended, 50_000)).toBe(false);
    expect(hasClockMovedBackwards(reduceEvents([]), 50_000)).toBe(false);
  });
});
