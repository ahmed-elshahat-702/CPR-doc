import type { AdrenalineReminder } from '../domain/reminders';
import {
  buildAdrenalineLogLabel,
  buildAdrenalineView,
  parseCustomEnergy,
  quickShockEnergies,
} from './liveCopy';

const base: AdrenalineReminder = {
  status: 'hidden',
  alert: 'none',
  count: 0,
  lastDoseAt: null,
  elapsedSeconds: null,
};

describe('buildAdrenalineView', () => {
  it('shows a quiet card with no reminder when hidden before any dose', () => {
    const view = buildAdrenalineView(base);

    expect(view).toEqual({
      tone: 'neutral',
      title: 'Adrenaline',
      detail: 'لسه مفيش جرعة مسجلة.',
      timer: '--:--',
    });
  });

  it('shows a due card for Asystole/PEA or after 2 shocks without adrenaline', () => {
    const view = buildAdrenalineView({ ...base, status: 'due_now' });

    expect(view.tone).toBe('due');
    expect(view.title).toBe('Adrenaline مستحقة');
    expect(view.timer).toBe('--:--');
    expect(view.detail).toContain('عدد الجرعات: 0');
  });

  it('shows elapsed time quietly during the first 3 minutes after a dose', () => {
    const view = buildAdrenalineView({
      status: 'neutral',
      alert: 'none',
      count: 1,
      lastDoseAt: 1_000,
      elapsedSeconds: 105,
    });

    expect(view.tone).toBe('neutral');
    expect(view.title).toBe('من آخر جرعة');
    expect(view.timer).toBe('01:45');
    expect(view.detail).toBe('عرض هادي من غير تنبيه. عدد الجرعات: 1.');
  });

  it('shows an amber card with the 3-5 minute window when it is open', () => {
    const view = buildAdrenalineView({
      status: 'window_open',
      alert: 'single',
      count: 3,
      lastDoseAt: 1_000,
      elapsedSeconds: 192,
    });

    expect(view.tone).toBe('due');
    expect(view.title).toBe('النافذة مفتوحة');
    expect(view.timer).toBe('03:12');
    expect(view.detail).toBe(
      'من آخر جرعة (النافذة 3 لـ 5 دقايق). عدد الجرعات: 3.'
    );
  });

  it('shows a red card when overdue', () => {
    const view = buildAdrenalineView({
      status: 'overdue',
      alert: 'repeated',
      count: 3,
      lastDoseAt: 1_000,
      elapsedSeconds: 320,
    });

    expect(view.tone).toBe('danger');
    expect(view.title).toBe('Adrenaline متأخرة');
    expect(view.timer).toBe('05:20');
    expect(view.detail).toBe('بعد النافذة (3 لـ 5 دقايق). عدد الجرعات: 3.');
  });

  it('keeps a quiet elapsed card after ROSC with the dose count', () => {
    const view = buildAdrenalineView({
      status: 'hidden',
      alert: 'none',
      count: 2,
      lastDoseAt: 1_000,
      elapsedSeconds: 65,
    });

    expect(view.tone).toBe('neutral');
    expect(view.timer).toBe('01:05');
    expect(view.detail).toBe('مفيش تنبيه دلوقتي. عدد الجرعات: 2.');
  });

  it('builds the log button label from the protocol dose', () => {
    expect(buildAdrenalineLogLabel()).toBe('سجّل: اتعطت 1 mg');
  });
});

describe('shock energy helpers', () => {
  it('offers only example energies from the protocol', () => {
    expect(quickShockEnergies).toEqual([120, 200]);
  });

  it('accepts only positive integer custom energy values', () => {
    expect(parseCustomEnergy('150')).toBe(150);
    expect(parseCustomEnergy(' 360 ')).toBe(360);
    expect(parseCustomEnergy('')).toBeNull();
    expect(parseCustomEnergy('0')).toBeNull();
    expect(parseCustomEnergy('-150')).toBeNull();
    expect(parseCustomEnergy('12.5')).toBeNull();
    expect(parseCustomEnergy('abc')).toBeNull();
    expect(parseCustomEnergy('99999999999999999999')).toBeNull();
  });
});
