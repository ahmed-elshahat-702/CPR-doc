import Constants from 'expo-constants';
import { create } from 'zustand';

import { protocol } from '../clinical/protocol';
import { openAppDatabase } from '../data/database';
import type { Database } from '../data/migrations';
import {
  appendEvents as saveEvents,
  flagSessionClockBackwards,
  restoreActiveSession,
  startSession as saveNewSession,
  type LoadedSession,
} from '../data/sessionRepository';
import type {
  AirwayType,
  AntiarrhythmicDrug,
  AppEvent,
  DoseNumber,
  Outcome,
  ReversibleCauseId,
  Rhythm,
} from '../domain/events';
import { applyEvent, createUndoEvent } from '../domain/reducer';
import { createId } from './ids';
import { useSettingsStore } from './settingsStore';

export type AppStatus = 'idle' | 'loading' | 'ready' | 'error';

type SessionStore = {
  status: AppStatus;
  initError: string | null;
  db: Database | null;
  activeSession: LoadedSession | null;
  lastEndedSessionId: string | null;
  isStarting: boolean;
  startError: string | null;
  isSavingEvent: boolean;
  actionError: string | null;
  initialize: () => Promise<void>;
  startNewSession: () => Promise<boolean>;
  logAdrenaline: () => Promise<boolean>;
  logRhythm: (rhythm: Rhythm) => Promise<boolean>;
  logShock: (energyJ?: number) => Promise<boolean>;
  logRosc: () => Promise<boolean>;
  logAntiarrhythmic: (drug: AntiarrhythmicDrug, doseNumber: DoseNumber) => Promise<boolean>;
  logAirway: (airway: AirwayType, etco2MmHg?: number) => Promise<boolean>;
  logCauseCheck: (checkedCauseIds: ReversibleCauseId[]) => Promise<boolean>;
  undoLastEvent: () => Promise<boolean>;
  endSession: (outcome: Outcome) => Promise<boolean>;
  flagClockBackwards: (at: number) => Promise<boolean>;
  clearLastEndedSessionId: () => void;
  clearStartError: () => void;
  clearActionError: () => void;
};

export const useSessionStore = create<SessionStore>((set, get) => {
  const persistActiveEvents = async (
    buildEvents: (active: LoadedSession, nextSeq: number, now: number) => AppEvent[] | null,
    options: { clearActiveAfter?: boolean } = {}
  ): Promise<boolean> => {
    const { db, activeSession, status, isSavingEvent } = get();
    if (status !== 'ready' || !db || !activeSession || isSavingEvent) {
      return false;
    }
    if (activeSession.session.endedAt !== null) {
      return false;
    }

    const lastStored = activeSession.storedEvents[activeSession.storedEvents.length - 1];
    const events = buildEvents(activeSession, (lastStored?.seq ?? 0) + 1, Date.now());
    if (!events || events.length === 0) {
      return false;
    }

    set({ isSavingEvent: true, actionError: null });
    try {
      await saveEvents(db, events);

      if (options.clearActiveAfter) {
        set({ activeSession: null, lastEndedSessionId: activeSession.session.id });
      } else {
        const latest = get().activeSession;
        if (latest && latest.session.id === activeSession.session.id) {
          const storedEvents = [...latest.storedEvents, ...events];
          const state = events.reduce(applyEvent, latest.state);
          set({
            activeSession: {
              ...latest,
              storedEvents,
              state,
            },
          });
        }
      }
      return true;
    } catch (error) {
      set({
        actionError: error instanceof Error ? error.message : String(error),
      });
      return false;
    } finally {
      set({ isSavingEvent: false });
    }
  };

  const persistActiveEvent = (
    buildEvent: (active: LoadedSession, seq: number, now: number) => AppEvent | null,
    options: { clearActiveAfter?: boolean } = {}
  ): Promise<boolean> =>
    persistActiveEvents((active, seq, now) => {
      const event = buildEvent(active, seq, now);
      return event ? [event] : null;
    }, options);

  return {
    status: 'idle',
    initError: null,
    db: null,
    activeSession: null,
    lastEndedSessionId: null,
    isStarting: false,
    startError: null,
    isSavingEvent: false,
    actionError: null,

    initialize: async () => {
      const currentStatus = get().status;
      if (currentStatus === 'loading' || currentStatus === 'ready') {
        return;
      }

      set({ status: 'loading', initError: null });
      try {
        const db = await openAppDatabase();
        await useSettingsStore.getState().load(db);
        const activeSession = await restoreActiveSession(db);
        set({ db, activeSession, lastEndedSessionId: null, status: 'ready' });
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
        set({ activeSession: created, lastEndedSessionId: null });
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

    logAdrenaline: () =>
      persistActiveEvent((active, seq, now) => ({
        id: createId(),
        sessionId: active.session.id,
        type: 'EPINEPHRINE',
        at: now,
        payload: { doseMg: protocol.epinephrine.doseMg },
        seq,
      })),

    logRhythm: (rhythm) =>
      persistActiveEvent((active, seq, now) => ({
        id: createId(),
        sessionId: active.session.id,
        type: 'RHYTHM',
        at: now,
        payload: { rhythm },
        seq,
      })),

    logShock: (energyJ) =>
      persistActiveEvent((active, seq, now) => ({
        id: createId(),
        sessionId: active.session.id,
        type: 'SHOCK',
        at: now,
        payload: energyJ === undefined ? {} : { energyJ },
        seq,
      })),

    logRosc: () =>
      persistActiveEvent((active, seq, now) => ({
        id: createId(),
        sessionId: active.session.id,
        type: 'ROSC',
        at: now,
        payload: {},
        seq,
      })),

    logAntiarrhythmic: (drug, doseNumber) =>
      persistActiveEvent((active, seq, now) => ({
        id: createId(),
        sessionId: active.session.id,
        type: 'ANTIARRHYTHMIC',
        at: now,
        payload: { drug, doseNumber },
        seq,
      })),

    logAirway: (airway, etco2MmHg) =>
      persistActiveEvents((active, seq, now) => {
        const events: AppEvent[] = [
          {
            id: createId(),
            sessionId: active.session.id,
            type: 'AIRWAY',
            at: now,
            payload: { airway },
            seq,
          },
        ];
        if (etco2MmHg !== undefined) {
          events.push({
            id: createId(),
            sessionId: active.session.id,
            type: 'ETCO2',
            at: now,
            payload: { etco2MmHg },
            seq: seq + 1,
          });
        }
        return events;
      }),

    logCauseCheck: (checkedCauseIds) =>
      persistActiveEvent((active, seq, now) => ({
        id: createId(),
        sessionId: active.session.id,
        type: 'CAUSE_CHECK',
        at: now,
        payload: { checkedCauseIds },
        seq,
      })),

    undoLastEvent: () =>
      persistActiveEvent((active, seq, now) =>
        createUndoEvent(active.state, { id: createId(), at: now, seq })
      ),

    endSession: (outcome) =>
      persistActiveEvent(
        (active, seq, now) => ({
          id: createId(),
          sessionId: active.session.id,
          type: 'END',
          at: now,
          payload: { outcome },
          seq,
        }),
        { clearActiveAfter: true }
      ),

    flagClockBackwards: async (at) => {
      const { db, activeSession, status } = get();
      if (
        status !== 'ready' ||
        !db ||
        !activeSession ||
        activeSession.session.clockBackwardsAt !== null
      ) {
        return false;
      }

      try {
        await flagSessionClockBackwards(db, activeSession.session.id, at);
        const latest = get().activeSession;
        if (latest && latest.session.id === activeSession.session.id) {
          set({
            activeSession: {
              ...latest,
              session: { ...latest.session, clockBackwardsAt: at },
            },
          });
        }
        return true;
      } catch {
        // The on-screen warning still shows even if this flag cannot be stored.
        return false;
      }
    },

    clearLastEndedSessionId: () => set({ lastEndedSessionId: null }),
    clearStartError: () => set({ startError: null }),
    clearActionError: () => set({ actionError: null }),
  };
});
