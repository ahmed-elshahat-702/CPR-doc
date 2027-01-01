/// <reference types="node" />
/** @jest-environment node */
import { DatabaseSync } from 'node:sqlite';

import type { SQLiteBindParams, SQLiteRunResult } from 'expo-sqlite';

import { loadSettings } from '../data/settingsRepository';
import { initializeDatabase, type Database } from '../data/migrations';
import { DEFAULT_SETTINGS } from '../domain/settings';
import { useSettingsStore } from './settingsStore';

type BindValue = string | number | null | Uint8Array;

function positionalParams(params: SQLiteBindParams): BindValue[] {
  if (!Array.isArray(params)) {
    throw new Error('Test adapter only supports positional parameters.');
  }
  return params as BindValue[];
}

function wrapNodeDatabase(raw: DatabaseSync): Database {
  return {
    async execAsync(source) {
      raw.exec(source);
    },
    async runAsync(source, params) {
      const result = raw.prepare(source).run(...positionalParams(params));
      return {
        changes: Number(result.changes),
        lastInsertRowId: Number(result.lastInsertRowid),
      } satisfies SQLiteRunResult;
    },
    async getFirstAsync<T>(source: string, params: SQLiteBindParams): Promise<T | null> {
      const row = raw.prepare(source).get(...positionalParams(params));
      return (row as T | undefined) ?? null;
    },
    async getAllAsync<T>(source: string, params: SQLiteBindParams): Promise<T[]> {
      return raw.prepare(source).all(...positionalParams(params)) as unknown as T[];
    },
    async withTransactionAsync(task) {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

function resetSettingsStore() {
  useSettingsStore.setState({
    ...DEFAULT_SETTINGS,
    db: null,
    isLoaded: false,
    isSaving: false,
    error: null,
  });
}

describe('settingsStore', () => {
  let raw: DatabaseSync;
  let db: Database;

  beforeEach(async () => {
    raw = new DatabaseSync(':memory:');
    db = wrapNodeDatabase(raw);
    await initializeDatabase(db);
    resetSettingsStore();
  });

  afterEach(() => {
    raw.close();
  });

  it('loads defaults from an empty settings table', async () => {
    await useSettingsStore.getState().load(db);

    expect(useSettingsStore.getState()).toMatchObject({
      ...DEFAULT_SETTINGS,
      isLoaded: true,
      error: null,
    });
    expect(useSettingsStore.getState().db).toBe(db);
  });

  it('saves the metronome mute toggle and reloads it', async () => {
    await useSettingsStore.getState().load(db);

    expect(await useSettingsStore.getState().setMetronomeSound(false)).toBe(true);
    expect(useSettingsStore.getState().metronomeSound).toBe(false);
    expect(useSettingsStore.getState().isSaving).toBe(false);

    const saved = await loadSettings(db);
    expect(saved.metronomeSound).toBe(false);

    resetSettingsStore();
    await useSettingsStore.getState().load(db);
    expect(useSettingsStore.getState().metronomeSound).toBe(false);
  });

  it('clamps the metronome rate before saving', async () => {
    await useSettingsStore.getState().load(db);

    expect(await useSettingsStore.getState().setMetronomeRate(999)).toBe(true);
    expect(useSettingsStore.getState().metronomeRate).toBe(120);

    const saved = await loadSettings(db);
    expect(saved.metronomeRate).toBe(120);
  });

  it('saves disclaimer acceptance and reloads it', async () => {
    await useSettingsStore.getState().load(db);
    expect(useSettingsStore.getState().disclaimerAccepted).toBe(false);

    expect(await useSettingsStore.getState().acceptDisclaimer()).toBe(true);
    expect(useSettingsStore.getState().disclaimerAccepted).toBe(true);

    const saved = await loadSettings(db);
    expect(saved.disclaimerAccepted).toBe(true);

    resetSettingsStore();
    await useSettingsStore.getState().load(db);
    expect(useSettingsStore.getState().disclaimerAccepted).toBe(true);
  });

  it('rejects writes before the database is loaded', async () => {
    expect(await useSettingsStore.getState().setAlertSound(false)).toBe(false);
    expect(useSettingsStore.getState().alertSound).toBe(true);
  });
});
