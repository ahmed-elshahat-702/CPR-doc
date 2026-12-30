# Progress
Current phase: 2
## Done
- [x] T0.1 Expo project, TypeScript strict, lint, Jest — `typecheck`, `lint`, `test` scripts working; sanity test passes.
- [x] T0.2 RTL, theme, font, Arabic strings — forced RTL via `expo-localization` + `LocaleProvider`, dark theme tokens from DESIGN, offline IBM Plex Sans Arabic (400/600/700), `src/ui/strings.ar.ts`; starter screens replaced by a temporary setup screen.
- [x] T1.1 protocol.ts from CLINICAL_RULES — all clinical values, reminder thresholds, shock guidance, reversible causes and protocol version copied; 7 tests added.
- [x] T1.2 Event types, reducer, undo — typed append-only events, pure `applyEvent`/`reduceEvents`, `VOID` undo of the last active event (never START/END), 8 reducer tests added.
- [x] T1.3 Timer and reminder selectors with tests — pure elapsed/cycle/adrenaline timers, counts, compression mode, adrenaline and antiarrhythmic reminders; all 7 reminder table rows, boundaries 2:59/3:00/5:00/5:01, rhythm switching and undo covered (18 new tests).
- [x] T2.1 SQLite repository and restore — `expo-sqlite` v58, schema v1 (`sessions`, `events`) via `PRAGMA user_version`, atomic `startSession`/`appendEvent` (END stores outcome), append-only events with a blocking UPDATE trigger, restore of the latest active session with raw log and folded state; 10 tests using Node's built-in SQLite, including persistence after reopening the database file.
- [x] T2.2 Start screen — Arabic RTL start screen (`app/index.tsx`) with large `ابدأ CPR` button, patient/protocol/metronome card, loading and error states; one-tap start saves the session + `START` event through the store then opens `/live`; on launch the latest active session is restored and the Resume view shows start time, last event and `كمّل الجلسة`; Zustand store with duplicate-tap protection; 8 new tests (store, formatting, event labels).
- [x] T2.3 Live screen: total, cycle, adrenaline — RTL live screen with total elapsed time, 2-minute cycle countdown as the largest element (amber due state at zero), five visual adrenaline card states (hidden, due now, neutral, window open, overdue) and log dose button; `logAdrenaline` saves an `EPINEPHRINE` event with the protocol dose to SQLite before updating the screen, ignores double taps, and the 250 ms tick only refreshes `Date.now()`; 10 new tests (7 card state/copy, 3 store save/double-tap/failure).
## Decisions
- Adult only, offline, no patient data, Android first.
- ESLint Flat config via `eslint-config-expo`, Jest via `jest-expo` preset (per current Expo docs).
- UI tokens live in `src/ui/theme.ts`; font files come from `@expo-google-fonts/ibm-plex-sans-arabic` so they are bundled offline and work in Expo Go.
- Arabic-only app: force RTL via `expo-localization` config plugin, and use `LocaleProvider direction="rtl"` in the root layout.
- Protocol version string is `AHA 2025`; review status stays `NOT REVIEWED` until T4.1.
- Overdue adrenaline alert after 5:00 repeats every 30 seconds (sound + vibration per Settings); red visual state stays continuous. Product choice, pending owner review.
- Logging ROSC records a `ROSC` event; it does not auto-end the session. Ending is always explicit via `END` with outcome; cycle/adrenaline reminders stop after ROSC.
- Active advanced airway (ETT or supraglottic) makes compression mode continuous; without one, the Settings preference applies (default 30:2).
- `RHYTHM` events carry shockable/non-shockable rhythm only; `ROSC` is a separate event type per ARCHITECTURE. Undo adds a `VOID` targeting the last active undoable event; START/END cannot be voided and events after END are ignored.
- Timers are pure selectors computed from event timestamps and `now`: total = `min(now, endedAt) − startedAt`; 2-minute cycle restarts at the latest active `RHYTHM` or `START`; adrenaline window counts from the latest active `EPINEPHRINE`. Reminders return status plus alert kind (`none`/`single`/`repeated`); the UI layer handles sound/vibration cadence.
- Storage uses `expo-sqlite` with database file `cpr-doc.db` and migrations via `PRAGMA user_version`. Events are append-only at both API and database level (UPDATE trigger), undo writes `VOID` rows, and `END` updates the session row in the same transaction. Restore returns the latest session with `endedAt IS NULL`, all stored events, and the folded `SessionState`. Tests use real SQLite through Node's built-in `node:sqlite` with no extra test dependency.
- UI session state uses Zustand (`src/state/sessionStore.ts`); the database opens and restores the active session in the root layout while fonts load, and the splash screen stays until both are ready (or an error is shown with retry). A session is only treated as started after SQLite saves it; pressing start twice creates one session.
- Metronome default 110/min is stored in `protocol.ts` from PRD F9 (inside the 100–120 clinical range); the history link and resume-screen end button are deferred to their roadmap tasks (T3.3 and T2.4) instead of adding dead buttons.
- Live timers use a 250 ms `useNow` tick that only triggers re-renders; every displayed value is recomputed from stored event timestamps with the pure selectors/reminders. Adrenaline card states map to neutral/due/danger styling plus text so colour is never the only signal. Sound/vibration alerts stay in T3.2; action grid, undo and end stay in T2.4/T3.1.
## Open questions
- Who is the clinical reviewer?
- Does the hospital protocol differ from AHA 2025?
