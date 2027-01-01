# Plan and roadmap

Order matters: finish and review each phase before the next. No dates; move when the exit test passes. Current status and decisions are in `docs/PROGRESS.md`.

## Phase 0 — Setup

- [x] T0.1 Expo project, TypeScript strict, lint, Jest
- [x] T0.2 RTL, theme, font, Arabic strings

Exit: app runs on a real Android phone.

## Phase 1 — Domain logic (no UI)

- [x] T1.1 protocol.ts from CLINICAL_RULES
- [x] T1.2 Event types, reducer, undo
- [x] T1.3 Timer and reminder selectors with tests

Exit: all clinical table rows tested.

## Phase 2 — Core session

- [x] T2.1 SQLite repository and restore
- [x] T2.2 Start screen
- [x] T2.3 Live screen: total, cycle, adrenaline
- [x] T2.4 Rhythm, shock, undo, end

Exit: full session survives killing the app.

## Phase 3 — Full features

- [x] T3.1 Drugs, airway, Hs and Ts
- [x] T3.2 Metronome, haptics, notifications, keep-awake
- [x] T3.3 Report, PDF, history, settings

Exit: every PRD feature passes.

## Phase 4 — Validation

- [ ] T4.1 Clinical reviewer signs off (review packet: `docs/CLINICAL_REVIEW.md`)
- [ ] T4.2 Mannequin drills with at least 5 staff; record problems (plan, device checks including RTL/bidi, and logs: `docs/DRILLS.md`)
- [ ] T4.3 Fix and retest

Exit: release gates in `docs/TESTING.md`.

## Phase 5 — Release

- [x] T5.1 Privacy policy, disclaimer, store listing (copy, icons, screenshots, feature graphic, EAS config in `store/` and `scripts/generate-store-assets.mjs`)
- [ ] T5.2 Hospital approval, closed beta

Exit: public privacy policy URL and Play Console listing ready; hospital approval; closed testing completed; production rollout approved by the owner.

## Later (not now)

Pediatric mode, iOS polish, English UI, team sharing, debrief statistics.
