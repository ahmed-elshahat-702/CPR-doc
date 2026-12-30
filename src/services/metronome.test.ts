import { protocol } from '../clinical/protocol';
import { metronomeIntervalMs } from './metronome';

describe('metronome timing', () => {
  it('converts the protocol rate range to milliseconds per beat', () => {
    const { min, max } = protocol.compressions.ratePerMinute;
    expect(metronomeIntervalMs(min)).toBe(60_000 / min);
    expect(metronomeIntervalMs(max)).toBe(60_000 / max);
    expect(metronomeIntervalMs(protocol.metronome.defaultRatePerMinute)).toBeCloseTo(
      545.4545,
      4
    );
  });

  it('gives exactly the requested beats per minute when accumulated', () => {
    const rate = protocol.metronome.defaultRatePerMinute;
    expect(metronomeIntervalMs(rate) * rate).toBeCloseTo(60_000, 6);
  });
});
