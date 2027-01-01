# Architecture

## Stack

Expo SDK 58 (React Native 0.88) + TypeScript strict, Expo Router, Zustand (app state), SQLite (`expo-sqlite`), `expo-keep-awake`, `expo-haptics`, `expo-audio`, `expo-notifications`, `expo-print`/`expo-sharing` for PDF, `expo-localization` for RTL. Jest with `jest-expo` for tests; ESLint flat config via `eslint-config-expo`.
Use the latest stable versions and confirm APIs in official docs.

## Structure

| Path            | Responsibility                                                                                                           |
| --------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `src/app/`      | Expo Router screens: `_layout`, `index` (Start/Resume), `live`, `report`, `history`, `settings`, `disclaimer`, `privacy` |
| `src/clinical/` | `protocol.ts` — clinical values and version copied from `docs/CLINICAL_RULES.md`                                         |
| `src/domain/`   | Pure functions and tests: `events`, `reducer`, `selectors`, `reminders`, `report`, `settings`, `clock`                   |
| `src/data/`     | `database`, `migrations` (schema v1–v3), `sessionRepository`, `settingsRepository`                                       |
| `src/services/` | `alerts` (notifications/scheduling), `alertLogic`, `metronome`, `reportHtml`, `reportPdf`, `feedback` (haptics)          |
| `src/state/`    | Zustand stores (`sessionStore`, `settingsStore`), `useNow` tick hook, `ids`                                              |
| `src/ui/`       | `theme`, `fonts`, `strings.ar.ts`, `format`, `eventLabels`, `liveCopy`, `reportCopy`, `liveSheets.tsx`                   |
| `scripts/`      | `generate-store-assets.mjs` (icons/graphics/screenshots)                                                                 |
| `assets/`       | App icons/splash/notification images and bundled WAV sounds                                                              |
| `design/`       | PNG mockups used for layout reference and store screenshots                                                              |
| `store/`        | Play listing copy, privacy policy HTML, store graphics                                                                   |
| `docs/`         | Product, clinical, design, architecture, roadmap, testing and progress docs                                              |

## Data model

Database file: `cpr-doc.db` (WAL, foreign keys on), migrations by `PRAGMA user_version`.

- `sessions(id, startedAt, endedAt?, outcome?, protocolVersion, appVersion, clockBackwardsAt?)`
- `events(id, sessionId, type, at, payload JSON, seq)` with `UNIQUE(sessionId, seq)`, foreign key cascade, and an UPDATE trigger that aborts any edit (append-only).
- `settings(key, value)` — JSON/text values for metronome rate/sound, alert sound, vibration, compression mode, `disclaimerAccepted` and `lastEndedSessionId`.

Types: `START | RHYTHM | SHOCK | EPINEPHRINE | ANTIARRHYTHMIC | AIRWAY | ETCO2 | CAUSE_CHECK | ROSC | END | VOID`.
State = `reduceEvents(events)`; timers = `now − event.at`. Counts and reminders are pure selectors. Undo appends a `VOID` event targeting the last active undoable event; START/END cannot be voided. SQLite writes happen before the UI confirms an action; `END` updates the session row and clears the active slot in one transaction. Restore returns the latest session with `endedAt IS NULL`, its raw events and the folded state.

Reports use folded active events only (voided events and `VOID` rows are excluded from counts/timeline). Deleting a history item deletes the session and its events in one transaction and refuses active/missing sessions.

## Timers and background

- A 250 ms tick (`useNow`) only re-renders; it holds no truth.
- Total = `min(now, endedAt) − startedAt`; cycle restarts at the latest active `RHYTHM` or `START`; adrenaline uses the latest active `EPINEPHRINE`.
- Local notifications are canceled and rescheduled after every event/settings change/foreground resync for the next cycle, 3:00 window and 20 pre-scheduled 30 s overdue repeats (10 minutes of background repeats). Android uses four channels matching sound/vibration settings; sound usage follows `expo-notifications` 58 rules (system-default channel omits `sound`).
- Background limits: delivery depends on Android Doze/battery rules and notification permission; no exact-alarm permission is requested. Background JS timers do not run, so metronome, keep-awake and in-app 30 s repeats are foreground-only; media volume/silent mode can mute sounds. Verify these on real devices in T4.2.
- Backwards device clock: `hasClockMovedBackwards` compares `now` with timestamps (2 s tolerance); the session stores the first flag time in `clockBackwardsAt` and Live/Report show an Arabic warning without rewriting stored event times.

## Reports and PDF

`src/domain/report.ts` builds the view model; `src/ui/reportCopy.ts` provides Arabic labels; `src/services/reportHtml.ts` produces an offline RTL HTML document and `reportPdf.ts` prints it with `expo-print` and opens the system share sheet with `expo-sharing`. The HTML requests IBM Plex Sans Arabic and falls back to Android system Arabic fonts because the bundled font is not embedded; PDF layout/share behavior is verified on a real device in T4.2.

## RTL and localization

- Native RTL is forced with the `expo-localization` config plugin in `app.json` (`supportsRTL: true`, `forcesRTL: true`, Arabic locale, iOS plist keys `ExpoLocalization_forcesRTL`/`CFBundleLocalizations`, plus `extra` flags).
- `src/app/_layout.tsx` wraps the stack in `LocaleProvider direction="rtl"` and an RTL root view; screen containers set `direction: 'rtl'`.
- Arabic copy lives in `src/ui/strings.ar.ts`. Medical terms stay English; numeric/timer/English-only values use `writingDirection: 'ltr'` and tabular figures. Mixed Arabic/Latin/number strings and alignment need on-device verification (see `docs/DRILLS.md` D15–D16).
- Config plugins do not run in Expo Go; rebuild the development/preview client after changing `app.json` or plugin config. The PDF HTML uses `dir="rtl"` with an `.ltr` helper class.

## Privacy and storage

Fully offline: no network requests, accounts, analytics or patient identifiers. Everything is local SQLite. PDF export is created locally and only shared when the user picks a destination in the system share sheet. First-launch disclaimer acceptance is stored as `disclaimerAccepted` in `settings` before navigation.

## Tests and verification

Jest (`jest-expo` preset) covers protocol values, events/reducer/undo, selectors/reminders/timers, storage migrations and repositories (using Node's built-in `node:sqlite`), settings/clock logic, alert plans/metronome, report copy/HTML/PDF, formatting/labels and Zustand stores. For each task run:

```sh
npm run typecheck
npm run lint
npm test -- --runInBand
npx expo export --platform android
```

Device and drill expectations are in `docs/TESTING.md` and `docs/DRILLS.md`.
