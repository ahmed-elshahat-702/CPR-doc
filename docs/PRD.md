# PRD — v1 (MVP)

## Problem
During an arrest, timing and documentation are often lost: when the last adrenaline was given, how many shocks, when the rhythm was checked. Records get written later from memory.

## Users
- Recorder nurse (primary): one hand, standing, noisy room, glances of 1–2 seconds.
- Team leader: reads timers from a distance.
- After the event: the same staff review and export the record.

## Goals and success measures (in simulation)
- Start a session in one tap, under 2 seconds from app launch.
- Log a common event in one tap (two for events needing a choice).
- 100% of logged events appear in the report with correct times.
- Testers can tell the adrenaline status at a glance.

## Features
| ID | Feature | Acceptance criteria |
|---|---|---|
| F1 | Start session | One big button; total timer starts; survives app kill and restart |
| F2 | 2-minute cycle | Countdown; at zero: sound, vibration, rhythm prompt |
| F3 | Rhythm | VF/pVT, Asystole/PEA, ROSC; logged; restarts the cycle |
| F4 | Shock | Logged with time and energy (optional); counter shown |
| F5 | Adrenaline | Log dose; time since last dose; window states per CLINICAL_RULES |
| F6 | Amiodarone / lidocaine | Log drug and dose number |
| F7 | Airway | ETT or supraglottic; optional ETCO2 value |
| F8 | Reversible causes | Hs and Ts checklist |
| F9 | Metronome | 100–120/min, default 110, mute toggle |
| F10 | Undo | Voids the last event; timers recalculate |
| F11 | End session | Confirmation step; outcome: ROSC, stopped, transferred |
| F12 | Report and PDF | Timeline, counts, duration, app and protocol version |
| F13 | History | List of past sessions; delete with confirmation |
| F14 | Settings | Metronome rate, sounds, compression mode (30:2 or continuous) |

## Non-functional
Fully offline. Screen stays awake during a session. Buttons at least 56 pt. Text contrast at least 4.5:1. Never colour alone to carry meaning. Android first, iOS later.

## Out of scope for v1
Pediatrics and neonates, pregnancy-specific guidance, rhythm interpretation, dose calculation, accounts, cloud sync, device integration, patient data.

## Risks
| Risk | Mitigation |
|---|---|
| Wrong clinical content | Qualified reviewer signs CLINICAL_RULES before real use |
| Missed alert (silent phone, low battery) | Visual alerts too; test on real devices; warn on low battery |
| Staff distracted by the phone | One recorder role; large controls |
| Used as a decision tool | Disclaimer; reminder wording only |
| Regulatory or hospital policy | Get approval; check medical device and app store rules before release |
