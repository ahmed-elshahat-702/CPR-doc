# CPR Doc

Offline Arabic (RTL) Android app that helps ER/ICU nurses and doctors time and record adult in-hospital cardiac arrest resuscitation. It reminds and records only; it never decides treatment.

> **Safety status:** the clinical content is **NOT REVIEWED / NOT SIGNED** yet. Do not use the app for patient care until the clinical review (`docs/CLINICAL_REVIEW.md` and `docs/CLINICAL_RULES.md`) is signed and the mannequin drills (`docs/DRILLS.md`) are complete. See `docs/PROGRESS.md` for current status.

## What the app does

- **Start / resume** a session in one tap; the running session survives an app kill, restart or reboot.
- **Live timing**: total elapsed time, 2-minute cycle countdown, adrenaline card with elapsed time and window states.
- **Actions**: Shock (optional energy), Rhythm (VF/pVT, Asystole/PEA, ROSC), Adrenaline, Amiodarone/Lidocaine, Airway (ETT/supraglottic with optional ETCO2), reversible causes (Hs and Ts), undo and end.
- **Alerts**: metronome, haptics, local notifications, keep-awake and a backwards-clock warning.
- **Report**: duration, outcome, counts, timeline, protocol/app version and offline PDF export through the system share sheet.
- **History and settings**: ended sessions with confirmed delete, metronome rate, sounds, vibration and compression mode.
- **First launch**: disclaimer and privacy policy; all data stays on the device, with no accounts, ads, analytics or patient identifiers.

Medical values live in `src/clinical/protocol.ts` and are copied from `docs/CLINICAL_RULES.md`. The app never blocks logging an action.

## Tech stack

Expo SDK 58 (React Native 0.88), TypeScript strict, Expo Router, Zustand, SQLite (`expo-sqlite`), `expo-audio`, `expo-haptics`, `expo-keep-awake`, `expo-notifications`, `expo-print`, `expo-sharing` and `expo-localization`. Tests use Jest with `jest-expo`.

## Setup and run

```sh
npm install
npx expo start
```

This project uses config plugins for native behavior, including forced RTL (`expo-localization`), notifications, splash screen and audio settings. **Expo Go does not apply project config plugins**: use a development build or a preview/standalone APK to test native behavior. Rebuild the development client whenever plugins or `app.json` change.

```sh
# Build a development client APK (EAS account required)
npx eas-cli build -p android --profile development

# Build a standalone APK for the drills
npx eas-cli build -p android --profile preview
```

## Checks and useful commands

| Command                                  | What it does                                                                                                      |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `npm run typecheck`                      | TypeScript strict check (`tsc --noEmit`)                                                                          |
| `npm run lint`                           | ESLint via `expo lint`                                                                                            |
| `npm test -- --runInBand`                | Jest unit tests                                                                                                   |
| `npx expo export --platform android`     | Export the Android JS bundle to verify the build                                                                  |
| `npm start` / `npm run android`          | Start the Expo dev server / open on Android                                                                       |
| `node scripts/generate-store-assets.mjs` | Regenerate app icons and store graphics using local Chrome (`CHROME_PATH` if Chrome is in a non-default location) |

## Project structure

| Path            | Contents                                                                                           |
| --------------- | -------------------------------------------------------------------------------------------------- |
| `src/app/`      | Expo Router screens: `_layout`, start/resume, live, report, history, settings, disclaimer, privacy |
| `src/clinical/` | `protocol.ts` (medical values + version, tests)                                                    |
| `src/domain/`   | Pure event reducer, selectors, reminders, report, settings, clock logic                            |
| `src/data/`     | SQLite setup, migrations v1–v3, session and settings repositories                                  |
| `src/services/` | Alerts, notification planning, metronome, report HTML/PDF, haptics                                 |
| `src/state/`    | Zustand stores, clock tick hook, ID helper                                                         |
| `src/ui/`       | Theme, fonts, Arabic strings, formatting, copy helpers and bottom sheets                           |
| `assets/`       | App icons, splash/notification images, metronome and alert sounds                                  |
| `design/`       | PNG design mockups used as layout/spacing reference                                                |
| `scripts/`      | Store asset generator (`generate-store-assets.mjs`)                                                 |
| `store/`        | Play Store listing copy, privacy policy HTML, icons/graphics/screenshots                           |
| `docs/`         | Product, clinical, design, architecture, roadmap, testing and progress docs                        |

## Documentation

| File                      | Covers                                                          |
| ------------------------- | --------------------------------------------------------------- |
| `AGENTS.md`               | Working rules and repo map for contributors/agents              |
| `docs/PRD.md`             | Scope, users, features and release requirements                 |
| `docs/CLINICAL_RULES.md`  | Every medical number and rule (source of truth)                 |
| `docs/DESIGN.md`          | Screens, states, visual tokens, RTL rules and copy              |
| `docs/ARCHITECTURE.md`    | Stack, structure, data model, timers, reports and RTL setup     |
| `docs/ROADMAP.md`         | Phases, tasks and exit tests                                    |
| `docs/TESTING.md`         | Required tests, device checks and release gates                 |
| `docs/PROGRESS.md`        | What is done, decisions and open questions                      |
| `docs/CLINICAL_REVIEW.md` | Review checklist and sign-off for T4.1                          |
| `docs/DRILLS.md`          | Device checks, mannequin scenarios and drill logs for T4.2/T4.3 |
| `store/README.md`         | Store assets and how to regenerate them                         |
| `store/listing-ar.md`     | Arabic Play Store listing copy and Play Console answers         |

If documents conflict: `CLINICAL_RULES > PRD > ARCHITECTURE > DESIGN`.

## RTL and localization

- The UI is Arabic RTL; medical terms stay in English, and numbers/timers use LTR with tabular figures.
- Native RTL is configured in `app.json` through `expo-localization` (`supportsRTL: true`, `forcesRTL: true`, Arabic locale, plus iOS plist keys). The root layout also uses `LocaleProvider direction="rtl"` and an RTL root view.
- Screens use RTL layout (`direction: 'rtl'`); numeric, timer and English-only values use `writingDirection: 'ltr'`.
- Changing the RTL config or any other config plugin requires a native rebuild. Mixed Arabic/English/number strings and alignment must be checked on a real Android build (see `docs/DRILLS.md` device checks).

## Release

- EAS profiles in `eas.json`: `development` (dev client APK), `preview` (internal APK for drills), `production` (Play AAB with remote auto-incremented version code). `submit.production` uploads to the Play Console `alpha` track as a draft.
- Store assets are ready in `store/graphics/` and `store/privacy-policy.html`; regenerate them with `node scripts/generate-store-assets.mjs` if the design changes.
- Remaining owner actions before publishing are listed in `store/listing-ar.md`: clinical sign-off, mannequin drills and fixes, hosting the privacy policy on a public HTTPS URL, filling the Play Console contact email, then closed testing and rollout.

## Privacy

CPR Doc works fully offline. Sessions, events and settings are stored only in the local SQLite database (`cpr-doc.db`) on the device. There are no accounts, cloud sync, ads, analytics or patient identifiers. PDF export creates a local file and opens the system share sheet only when the user chooses to share it.
