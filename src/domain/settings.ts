import { protocol } from '../clinical/protocol';
import type { CompressionMode } from './selectors';

export type AppSettings = {
  metronomeRate: number;
  metronomeSound: boolean;
  alertSound: boolean;
  vibration: boolean;
  compressionMode: CompressionMode;
  disclaimerAccepted: boolean;
};

export type SettingKey = keyof AppSettings;

export const SETTING_KEYS: readonly SettingKey[] = [
  'metronomeRate',
  'metronomeSound',
  'alertSound',
  'vibration',
  'compressionMode',
  'disclaimerAccepted',
];

export const DEFAULT_SETTINGS: AppSettings = {
  metronomeRate: protocol.metronome.defaultRatePerMinute,
  metronomeSound: true,
  alertSound: true,
  vibration: true,
  compressionMode: 'RATIO_30_2',
  disclaimerAccepted: false,
};

export function clampMetronomeRate(rate: number): number {
  if (!Number.isFinite(rate)) {
    return DEFAULT_SETTINGS.metronomeRate;
  }
  const { min, max } = protocol.compressions.ratePerMinute;
  return Math.min(max, Math.max(min, Math.round(rate)));
}

export function serializeSetting(key: SettingKey, value: AppSettings[SettingKey]): string {
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  return String(value);
}

export type StoredSettingRow = {
  key: string;
  value: string;
};

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === 'true') {
    return true;
  }
  if (value === 'false') {
    return false;
  }
  return fallback;
}

export function parseStoredSettings(rows: readonly StoredSettingRow[]): AppSettings {
  const values = new Map(rows.map((row) => [row.key, row.value]));

  const rateValue = values.get('metronomeRate');
  const parsedRate = rateValue === undefined ? Number.NaN : Number(rateValue);
  const metronomeRate = Number.isFinite(parsedRate)
    ? clampMetronomeRate(parsedRate)
    : DEFAULT_SETTINGS.metronomeRate;

  const modeValue = values.get('compressionMode');
  const compressionMode: CompressionMode =
    modeValue === 'CONTINUOUS' || modeValue === 'RATIO_30_2'
      ? modeValue
      : DEFAULT_SETTINGS.compressionMode;

  return {
    metronomeRate,
    metronomeSound: parseBoolean(values.get('metronomeSound'), DEFAULT_SETTINGS.metronomeSound),
    alertSound: parseBoolean(values.get('alertSound'), DEFAULT_SETTINGS.alertSound),
    vibration: parseBoolean(values.get('vibration'), DEFAULT_SETTINGS.vibration),
    compressionMode,
    disclaimerAccepted: parseBoolean(
      values.get('disclaimerAccepted'),
      DEFAULT_SETTINGS.disclaimerAccepted
    ),
  };
}
