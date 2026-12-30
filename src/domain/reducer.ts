import type { AppEvent, Outcome, SessionEvent, VoidEvent } from './events';

/**
 * Folded view of one session.
 * `events` holds active events in order: no VOID events and no voided targets.
 * The append-only event log itself is stored in the repository.
 */
export type SessionState = {
  sessionId: string | null;
  startedAt: number | null;
  endedAt: number | null;
  outcome: Outcome | null;
  events: SessionEvent[];
  voidedEventIds: string[];
};

export const EMPTY_SESSION_STATE: SessionState = {
  sessionId: null,
  startedAt: null,
  endedAt: null,
  outcome: null,
  events: [],
  voidedEventIds: [],
};

export function applyEvent(state: SessionState, event: AppEvent): SessionState {
  if (event.type === 'START') {
    if (state.sessionId !== null) {
      return state;
    }
    return {
      ...state,
      sessionId: event.sessionId,
      startedAt: event.at,
      events: [event],
    };
  }

  if (state.sessionId === null || event.sessionId !== state.sessionId) {
    return state;
  }

  if (state.endedAt !== null) {
    return state;
  }

  if (event.type === 'VOID') {
    const target = state.events.find((candidate) => candidate.id === event.payload.targetEventId);
    if (!target || target.type === 'START' || target.type === 'END') {
      return state;
    }
    return {
      ...state,
      events: state.events.filter((candidate) => candidate.id !== target.id),
      voidedEventIds: [...state.voidedEventIds, target.id],
    };
  }

  if (event.type === 'END') {
    return {
      ...state,
      endedAt: event.at,
      outcome: event.payload.outcome,
      events: [...state.events, event],
    };
  }

  return {
    ...state,
    events: [...state.events, event],
  };
}

export function reduceEvents(events: readonly AppEvent[]): SessionState {
  return events.reduce(applyEvent, EMPTY_SESSION_STATE);
}

export function getLastUndoableEvent(state: SessionState): SessionEvent | null {
  if (state.sessionId === null || state.endedAt !== null) {
    return null;
  }

  for (let index = state.events.length - 1; index >= 0; index -= 1) {
    const event = state.events[index];
    if (event.type !== 'START' && event.type !== 'END') {
      return event;
    }
  }

  return null;
}

export function createUndoEvent(
  state: SessionState,
  params: { id: string; at: number; seq: number }
): VoidEvent | null {
  const target = getLastUndoableEvent(state);
  if (!target || state.sessionId === null) {
    return null;
  }

  return {
    id: params.id,
    sessionId: state.sessionId,
    type: 'VOID',
    at: params.at,
    payload: { targetEventId: target.id },
    seq: params.seq,
  };
}
