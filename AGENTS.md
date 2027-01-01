# AGENTS.md — CPR Timer & Recorder

Read this file first in every session, then `docs/PROGRESS.md`, then the doc for the current task.

## Product in one line

Offline Arabic (RTL) mobile app that times and records adult in-hospital cardiac arrest resuscitation for ER/ICU nurses and doctors. It reminds and records; it never decides.

## Current status

Tracked in `docs/PROGRESS.md`. At a glance: phases 0–3 and T5.1 are done; T4.1 clinical sign-off, T4.2/T4.3 mannequin drills and T5.2 hospital approval/closed beta are pending. Clinical content stays `NOT REVIEWED` / `NOT SIGNED` until a qualified reviewer signs `docs/CLINICAL_REVIEW.md` and `docs/CLINICAL_RULES.md`. Do not describe the app as approved for clinical use before then.

## Documents (source of truth)

| File                      | Covers                                                         |
| ------------------------- | -------------------------------------------------------------- |
| `README.md`               | project overview, setup, commands, structure and release notes |
| `docs/PRD.md`             | scope, users, features, release requirements                   |
| `docs/CLINICAL_RULES.md`  | every medical number and rule                                  |
| `docs/DESIGN.md`          | screens, states, visual tokens, RTL rules and copy             |
| `DESIGN.md`               | mirror of `docs/DESIGN.md` (keep both in sync)                 |
| `docs/ARCHITECTURE.md`    | stack, structure, data model, timers, reports and RTL setup    |
| `docs/ROADMAP.md`         | phases, tasks and exit tests                                   |
| `docs/TESTING.md`         | required tests, device checks and release gates                |
| `docs/PROGRESS.md`        | what is done, decisions and open questions                     |
| `docs/CLINICAL_REVIEW.md` | T4.1 clinical review checklist and sign-off                    |
| `docs/DRILLS.md`          | T4.2/T4.3 device checks, scenarios and drill logs              |
| `store/README.md`         | Play Store assets and regeneration instructions                |
| `store/listing-ar.md`     | Arabic Play listing copy, Play Console answers, owner actions  |

If documents conflict: `CLINICAL_RULES > PRD > ARCHITECTURE > DESIGN`. Report the conflict to the owner.

## Hard rules

1. Never invent, change or "improve" a medical value. All values live in `src/clinical/protocol.ts`, copied from `CLINICAL_RULES.md`. Missing value: stop and ask. Do not edit medical content in `docs/CLINICAL_RULES.md` or `docs/CLINICAL_REVIEW.md` without the owner/reviewer.
2. Timers are computed from stored timestamps, never by counting intervals.
3. Every user action is saved to local storage before the UI confirms it.
4. Events are append-only. Undo adds a `void` event.
5. No network, accounts, analytics or patient identifiers in v1.
6. No feature outside the current roadmap phase.
7. TypeScript strict. Domain logic is pure functions with tests, separate from UI.
8. Check current official docs before adding a library; do not rely on remembered APIs.

## Repository map

- `src/app/` — Expo Router screens (`_layout`, start/resume, live, report, history, settings, disclaimer, privacy).
- `src/clinical/` — protocol values and tests.
- `src/domain/` — pure events, reducer, selectors, reminders, report, settings, clock logic.
- `src/data/` — SQLite database, migrations v1–v3, session and settings repositories.
- `src/services/` — alerts/notifications, metronome, report HTML/PDF, haptics.
- `src/state/` — Zustand stores, clock tick hook, ID helper.
- `src/ui/` — theme, fonts, `strings.ar.ts`, formatting, copy helpers, bottom sheets.
- `assets/`, `design/`, `scripts/`, `store/` — bundled assets, PNG mockups, asset generator, store materials.
- `app.json` / `eas.json` — native config plugins and EAS build/submit profiles.

## RTL and copy rules

- Arabic RTL UI; medical terms stay in English; numbers/timers/dates use LTR with tabular figures.
- All user-facing copy lives in `src/ui/strings.ar.ts`; derived labels live in `src/ui/liveCopy.ts`, `src/ui/reportCopy.ts`, `src/ui/eventLabels.ts` and notification strings. Never copy protocol doses into UI strings.
- Keep native RTL forcing in `app.json` (`expo-localization` `supportsRTL`/`forcesRTL`, Arabic locale, iOS plist keys) and `LocaleProvider direction="rtl"` in `src/app/_layout.tsx`.
- Screens use RTL layout (`direction: 'rtl'`); English-only or numeric/timer values use `writingDirection: 'ltr'`.
- Mixed Arabic/English/number strings must be checked on a real Android build; native config plugins do not apply in Expo Go, so rebuild the dev client/preview APK after changing `app.json`.

## Verification and commands

Run after every task and report real results, including failures:

```sh
npm run typecheck
npm run lint
npm test -- --runInBand
npx expo export --platform android
```

Other useful commands: `npx eas-cli build -p android --profile development|preview|production`, `node scripts/generate-store-assets.mjs` (local Chrome; set `CHROME_PATH` if needed). Store graphics/screenshots are mockups: regenerate them after UI or copy changes and refresh the `design/` PNGs first when the layout changes.

## Work loop

1. State the task ID from `ROADMAP.md` and a short plan.
2. Implement the smallest change that satisfies it.
3. Run typecheck, lint, tests and the Android export; report real results, including failures.
4. Update `docs/PROGRESS.md` (and `ROADMAP.md` when a task/exit test changes); keep `DESIGN.md` and `docs/DESIGN.md` in sync when design rules change.
5. Commit one task per commit, with docs-only changes in their own docs commit.
6. Stop and wait for review at the end of each phase.

The owner is a nurse who is learning programming: explain decisions briefly and in simple terms, in Arabic.
