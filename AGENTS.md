# AGENTS.md — CPR Timer & Recorder

Read this file first in every session, then `docs/PROGRESS.md`, then the doc for the current task.

## Product in one line
Offline Arabic (RTL) mobile app that times and records adult in-hospital cardiac arrest resuscitation for ER/ICU nurses and doctors. It reminds and records; it never decides.

## Documents (source of truth)
| File | Covers |
|---|---|
| docs/PRD.md | scope, users, features, acceptance criteria |
| docs/CLINICAL_RULES.md | every medical number and rule |
| docs/DESIGN.md | screens, states, visual tokens, copy |
| docs/ARCHITECTURE.md | stack, structure, data model, timers |
| docs/ROADMAP.md | phases and tasks |
| docs/TESTING.md | required tests and release gates |
| docs/PROGRESS.md | what is done, decisions, open questions |

If documents conflict: CLINICAL_RULES > PRD > ARCHITECTURE > DESIGN. Report the conflict to the owner.

## Hard rules
1. Never invent, change or "improve" a medical value. All values live in `src/clinical/protocol.ts`, copied from CLINICAL_RULES.md. Missing value: stop and ask.
2. Timers are computed from stored timestamps, never by counting intervals.
3. Every user action is saved to local storage before the UI confirms it.
4. Events are append-only. Undo adds a `void` event.
5. No network, accounts, analytics or patient identifiers in v1.
6. No feature outside the current roadmap phase.
7. TypeScript strict. Domain logic is pure functions with tests, separate from UI.
8. Check current official docs before adding a library; do not rely on remembered APIs.

## Work loop
1. State the task ID from ROADMAP.md and a short plan.
2. Implement the smallest change that satisfies it.
3. Run typecheck, lint and tests. Report real results, including failures.
4. Update PROGRESS.md and commit (one task per commit).
5. Stop and wait for review at the end of each phase.

The owner is a nurse who is learning programming: explain decisions briefly and in simple terms, in Arabic.
