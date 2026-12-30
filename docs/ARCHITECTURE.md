# Architecture

## Stack
Expo (React Native) + TypeScript strict, Expo Router, Zustand (UI state), SQLite (expo-sqlite),
keep-awake, haptics, audio, local notifications, print/sharing for PDF. Jest for tests.
Use the latest stable versions and confirm APIs in official docs.

## Structure
app/                screens (routes)
src/clinical/       protocol.ts (values + version)
src/domain/         reducer, selectors, reminders (pure, no React)
src/data/           SQLite repository, migrations
src/services/       alerts, metronome, pdf
src/ui/             components, theme, strings.ar.ts

## Data model
Session(id, startedAt, endedAt?, outcome?, protocolVersion, appVersion)
Event(id, sessionId, type, at, payload JSON, seq)
type: START | RHYTHM | SHOCK | EPINEPHRINE | ANTIARRHYTHMIC | AIRWAY | ETCO2 | CAUSE_CHECK | ROSC | END | VOID

State = fold(events). Timers = now − event.at. Counts and reminders are selectors.

## Timers and background
- A 250 ms tick only re-renders; it holds no truth.
- Schedule local notifications for the next due times; cancel and reschedule after every event.
- Background delivery differs by device and OS: verify on real phones and document limits.
- Handle device clock changes: flag the session if time moves backwards.
