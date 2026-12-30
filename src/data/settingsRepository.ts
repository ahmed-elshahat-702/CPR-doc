import {
  parseStoredSettings,
  serializeSetting,
  type AppSettings,
  type SettingKey,
  type StoredSettingRow,
} from '../domain/settings';
import type { Database } from './migrations';

export async function loadSettings(db: Database): Promise<AppSettings> {
  const rows = await db.getAllAsync<StoredSettingRow>(
    'SELECT key, value FROM settings',
    []
  );
  return parseStoredSettings(rows);
}

export async function saveSetting<K extends SettingKey>(
  db: Database,
  key: K,
  value: AppSettings[K]
): Promise<void> {
  await db.runAsync(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, serializeSetting(key, value)]
  );
}
