import { protocol } from '../clinical/protocol';
import {
  clampMetronomeRate,
  DEFAULT_SETTINGS,
  parseStoredSettings,
  serializeSetting,
} from './settings';

describe('settings', () => {
  it('uses the metronome protocol default and safe defaults', () => {
    expect(DEFAULT_SETTINGS).toEqual({
      metronomeRate: protocol.metronome.defaultRatePerMinute,
      metronomeSound: true,
      alertSound: true,
      vibration: true,
      compressionMode: 'RATIO_30_2',
      disclaimerAccepted: false,
    });
    expect(DEFAULT_SETTINGS.metronomeRate).toBeGreaterThanOrEqual(
      protocol.compressions.ratePerMinute.min
    );
    expect(DEFAULT_SETTINGS.metronomeRate).toBeLessThanOrEqual(
      protocol.compressions.ratePerMinute.max
    );
  });

  it('clamps the metronome rate to the protocol compression range', () => {
    const { min, max } = protocol.compressions.ratePerMinute;
    expect(clampMetronomeRate(min - 10)).toBe(min);
    expect(clampMetronomeRate(max + 15)).toBe(max);
    expect(clampMetronomeRate(110.4)).toBe(110);
    expect(clampMetronomeRate(110.6)).toBe(111);
    expect(clampMetronomeRate(Number.NaN)).toBe(DEFAULT_SETTINGS.metronomeRate);
    expect(clampMetronomeRate(Number.POSITIVE_INFINITY)).toBe(
      DEFAULT_SETTINGS.metronomeRate
    );
  });

  it('parses stored rows and falls back on missing or invalid values', () => {
    expect(parseStoredSettings([])).toEqual(DEFAULT_SETTINGS);

    expect(
      parseStoredSettings([
        { key: 'metronomeRate', value: '120' },
        { key: 'metronomeSound', value: 'false' },
        { key: 'alertSound', value: 'false' },
        { key: 'vibration', value: 'false' },
        { key: 'compressionMode', value: 'CONTINUOUS' },
        { key: 'disclaimerAccepted', value: 'true' },
      ])
    ).toEqual({
      metronomeRate: 120,
      metronomeSound: false,
      alertSound: false,
      vibration: false,
      compressionMode: 'CONTINUOUS',
      disclaimerAccepted: true,
    });

    expect(
      parseStoredSettings([
        { key: 'metronomeRate', value: 'not-a-number' },
        { key: 'metronomeSound', value: 'maybe' },
        { key: 'alertSound', value: '1' },
        { key: 'vibration', value: '0' },
        { key: 'compressionMode', value: 'UNKNOWN' },
      ])
    ).toEqual(DEFAULT_SETTINGS);

    expect(
      parseStoredSettings([{ key: 'metronomeRate', value: '999' }]).metronomeRate
    ).toBe(protocol.compressions.ratePerMinute.max);
    expect(
      parseStoredSettings([{ key: 'metronomeRate', value: '40' }]).metronomeRate
    ).toBe(protocol.compressions.ratePerMinute.min);
  });

  it('serializes booleans and values as text', () => {
    expect(serializeSetting('metronomeSound', true)).toBe('true');
    expect(serializeSetting('metronomeSound', false)).toBe('false');
    expect(serializeSetting('metronomeRate', 115)).toBe('115');
    expect(serializeSetting('compressionMode', 'CONTINUOUS')).toBe('CONTINUOUS');
  });
});
