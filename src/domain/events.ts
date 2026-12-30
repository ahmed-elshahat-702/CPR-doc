import { protocol } from '../clinical/protocol';

export type ReversibleCauseId = (typeof protocol.reversibleCauses)[number]['id'];

/** RHYTHM logs shockable/non-shockable rhythms; ROSC is its own event type. */
export type Rhythm = 'VF_PVT' | 'ASYSTOLE_PEA';

export type AntiarrhythmicDrug = 'AMIODARONE' | 'LIDOCAINE';
export type DoseNumber = 1 | 2;
export type AirwayType = 'ETT' | 'SUPRAGLOTTIC';
export type Outcome = 'ROSC' | 'STOPPED' | 'TRANSFERRED';

type EmptyPayload = Record<string, never>;

type EventBase<TType extends string, TPayload> = {
  id: string;
  sessionId: string;
  type: TType;
  at: number;
  payload: TPayload;
  seq: number;
};

export type StartEvent = EventBase<'START', EmptyPayload>;
export type RhythmEvent = EventBase<'RHYTHM', { rhythm: Rhythm }>;
export type ShockEvent = EventBase<'SHOCK', { energyJ?: number }>;
export type EpinephrineEvent = EventBase<'EPINEPHRINE', { doseMg: number }>;
export type AntiarrhythmicEvent = EventBase<
  'ANTIARRHYTHMIC',
  { drug: AntiarrhythmicDrug; doseNumber: DoseNumber }
>;
export type AirwayEvent = EventBase<'AIRWAY', { airway: AirwayType }>;
export type Etco2Event = EventBase<'ETCO2', { etco2MmHg: number }>;
export type CauseCheckEvent = EventBase<
  'CAUSE_CHECK',
  { checkedCauseIds: ReversibleCauseId[] }
>;
export type RoscEvent = EventBase<'ROSC', EmptyPayload>;
export type EndEvent = EventBase<'END', { outcome: Outcome }>;
export type VoidEvent = EventBase<'VOID', { targetEventId: string }>;

export type SessionEvent =
  | StartEvent
  | RhythmEvent
  | ShockEvent
  | EpinephrineEvent
  | AntiarrhythmicEvent
  | AirwayEvent
  | Etco2Event
  | CauseCheckEvent
  | RoscEvent
  | EndEvent;

export type AppEvent = SessionEvent | VoidEvent;

export type EventType = AppEvent['type'];
