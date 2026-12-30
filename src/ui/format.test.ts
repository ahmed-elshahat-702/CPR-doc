import { formatClockTime, formatDateTime, formatDuration, formatShortDate } from './format';

describe('format', () => {
  it('formats local clock time as 24-hour HH:MM', () => {
    expect(formatClockTime(new Date(2026, 0, 1, 12, 40).getTime())).toBe('12:40');
    expect(formatClockTime(new Date(2026, 0, 1, 0, 5).getTime())).toBe('00:05');
    expect(formatClockTime(new Date(2026, 0, 1, 23, 59).getTime())).toBe('23:59');
  });

  it('formats short dates and full date-time labels', () => {
    const timestamp = new Date(2026, 11, 30, 9, 5).getTime();
    expect(formatShortDate(timestamp)).toBe('30/12');
    expect(formatDateTime(timestamp)).toBe('30/12/2026 09:05');
  });

  it('formats elapsed durations as MM:SS and switches to HH:MM:SS', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(38)).toBe('00:38');
    expect(formatDuration(160)).toBe('02:40');
    expect(formatDuration(3599)).toBe('59:59');
    expect(formatDuration(3600)).toBe('01:00:00');
    expect(formatDuration(3661.9)).toBe('01:01:01');
    expect(formatDuration(-5)).toBe('00:00');
  });
});
