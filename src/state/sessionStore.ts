import Constants from 'expo-constants';
import { create } from 'zustand';

import { protocol } from '../clinical/protocol';
import { openAppDatabase } from '../data/database';
import type { Database } from '../data/migrations';
import {
  restoreActiveSession,
  startSession as saveNewSession,
  type LoadedSession,
} from '../data/sessionRepository';
import { createId } from './ids';

export type AppStatus = 'idle' | 'loading' | 'ready' | 'error';

type SessionStore = {
  status: AppStatus;
  initError: string | null;
  db: Database | null;
  activeSession: LoadedSession | null;
  isStarting: boolean;
  startError: string | null;
  initialize: () => Promise<void>;
  startNewSession: () => Promise<boolean>;
  clearStartError: () => void;
};

export const useSessionStore = create<SessionStore>((set, get) => ({
  status: 'idle',
  initError: null,
  db: null,
  activeSession: null,
  isStarting: false,
  startError: null,

  initialize: async () => {
    const currentStatus = get().status;
    if (currentStatus === 'loading' || currentStatus === 'ready') {
      return;
    }

    set({ status: 'loading', initError: null });
    try {
      const db = await openAppDatabase();
      const activeSession = await restoreActiveSession(db);
      set({ db, activeSession, status: 'ready' });
    } catch (error) {
      set({
        status: 'error',
        initError: error instanceof Error ? error.message : String(error),
      });
    }
  },

  startNewSession: async () => {
    const { db, activeSession, status, isStarting } = get();
    if (status !== 'ready' || !db || isStarting) {
      return false;
    }
    if (activeSession) {
      return true;
    }

    set({ isStarting: true, startError: null });
    try {
      const created = await saveNewSession(db, {
        id: createId(),
        startEventId: createId(),
        startedAt: Date.now(),
        protocolVersion: protocol.version,
        appVersion: Constants.expoConfig?.version ?? 'unknown',
      });
      set({ activeSession: created });
      return true;
    } catch (error) {
      set({
        startError: error instanceof Error ? error.message : String(error),
      });
      return false;
    } finally {
      set({ isStarting: false });
    }
  },

  clearStartError: () => set({ startError: null }),
}));
