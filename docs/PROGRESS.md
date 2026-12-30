# Progress
Current phase: 1 (complete — awaiting review)
## Done
- [x] T0.1 Expo project, TypeScript strict, lint, Jest — `typecheck`, `lint`, `test` scripts working; sanity test passes.
- [x] T0.2 RTL, theme, font, Arabic strings — forced RTL via `expo-localization` + `LocaleProvider`, dark theme tokens from DESIGN, offline IBM Plex Sans Arabic (400/600/700), `src/ui/strings.ar.ts`; starter screens replaced by a temporary setup screen.
- [x] T1.1 protocol.ts from CLINICAL_RULES — all clinical values, reminder thresholds, shock guidance, reversible causes and protocol version copied; 7 tests added.
- [x] T1.2 Event types, reducer, undo — typed append-only events, pure `applyEvent`/`reduceEvents`, `VOID` undo of the last active event (never START/END), 8 reducer tests added.
- [x] T1.3 Timer and reminder selectors with tests — pure elapsed/cycle/adrenaline timers, counts, compression mode, adrenaline and antiarrhythmic reminders; all 7 reminder table rows, boundaries 2:59/3:00/5:00/5:01, rhythm switching and undo covered (18 new tests).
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
## Open questions
- Who is the clinical reviewer?
- Does the hospital protocol differ from AHA 2025?
