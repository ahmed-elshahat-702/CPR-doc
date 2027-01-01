import { create } from 'zustand';

import { loadSettings, saveSetting } from '../data/settingsRepository';
import type { Database } from '../data/migrations';
import {
  clampMetronomeRate,
  DEFAULT_SETTINGS,
  type AppSettings,
  type SettingKey,
} from '../domain/settings';
import type { CompressionMode } from '../domain/selectors';

type SettingsStore = AppSettings & {
  db: Database | null;
  isLoaded: boolean;
  isSaving: boolean;
  error: string | null;
  load: (db: Database) => Promise<void>;
  setMetronomeRate: (rate: number) => Promise<boolean>;
  setMetronomeSound: (enabled: boolean) => Promise<boolean>;
  setAlertSound: (enabled: boolean) => Promise<boolean>;
  setVibration: (enabled: boolean) => Promise<boolean>;
  setCompressionMode: (mode: CompressionMode) => Promise<boolean>;
  acceptDisclaimer: () => Promise<boolean>;
  clearError: () => void;
};

export const useSettingsStore = create<SettingsStore>((set, get) => {
  const updateSetting = async <K extends SettingKey>(
    key: K,
    value: AppSettings[K]
  ): Promise<boolean> => {
    const { db, isSaving } = get();
    if (!db || isSaving) {
      return false;
    }

    set({ isSaving: true, error: null });
    try {
      await saveSetting(db, key, value);
      set({ [key]: value } as Partial<SettingsStore>);
      return true;
    } catch (error) {
      set({ error: error instanceof Error ? error.message : String(error) });
      return false;
    } finally {
      set({ isSaving: false });
    }
  };

  return {
    ...DEFAULT_SETTINGS,
    db: null,
    isLoaded: false,
    isSaving: false,
    error: null,

    load: async (db) => {
      set({ db });
      try {
        const saved = await loadSettings(db);
        set({ ...saved, isLoaded: true, error: null });
      } catch (error) {
        set({
          ...DEFAULT_SETTINGS,
          isLoaded: true,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    },

    setMetronomeRate: (rate) => updateSetting('metronomeRate', clampMetronomeRate(rate)),
    setMetronomeSound: (enabled) => updateSetting('metronomeSound', enabled),
    setAlertSound: (enabled) => updateSetting('alertSound', enabled),
    setVibration: (enabled) => updateSetting('vibration', enabled),
    setCompressionMode: (mode) => updateSetting('compressionMode', mode),
    acceptDisclaimer: () => updateSetting('disclaimerAccepted', true),
    clearError: () => set({ error: null }),
  };
});
