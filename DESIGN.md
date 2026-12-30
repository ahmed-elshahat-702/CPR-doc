# Design

Arabic RTL interface; medical terms stay in English. Numbers and timers are LTR with tabular figures. Font: IBM Plex Sans Arabic (bundled, offline).

## Tokens
bg #0E1A24, surface #182836, button #263B4D, text #F4F7FA, muted #A9BBCB,
danger #C62F3B, due #F2B233 (text #17120A), success #1F7A52.
Radius 14–16. Gap 10–14. Screen padding 20. Base size 390×844.

## Screens
1. **Start**: title "إنعاش جديد", large round "ابدأ CPR", patient (adult), protocol, metronome rate, link to history and settings.
2. **Live**: total time; cycle countdown (largest element); adrenaline card with time since last dose, count and log button; grid: Shock, Rhythm, Amiodarone, Airway, Hs و Ts, ROSC; last event; تراجع and إنهاء.
3. **Report**: duration, outcome, timeline, تصدير PDF, إنعاش جديد.

## Sheets and states (mockups in `design/`)
Bottom sheets keep total time and adrenaline time visible and never stop timers.

| File | Covers |
|---|---|
| Disclaimer | first launch |
| Resume | running session found after restart |
| Rhythm | VF/pVT, Asystole/PEA, ROSC at cycle end (non-blocking) |
| Shock | energy choice (optional); shock number. Values shown are examples: follow CLINICAL_RULES |
| Drugs | amiodarone / lidocaine dose |
| Airway | ETT / supraglottic, optional ETCO2 |
| Causes | Hs and Ts checklist |
| End | confirm and choose outcome |
| States | adrenaline card: hidden, due now, neutral, window open, overdue |
| History, Empty | past sessions, empty state |
| Settings | metronome, sounds, vibration, compression mode, protocol |

## Not drawn (follow the same style, show the owner first)
Delete confirmation, custom shock energy input, compression mode picker, opening a past report, PDF layout.

## Rules
No animation on the live screen except alert emphasis. Destructive actions need confirmation. Every tap gives haptic and visual feedback.

## Mockup source
`design/*.dc.html` hold the mockup markup (Main = Start; Live; Report; other names as in the table). Use them for layout and spacing only; they are not app code and their values are examples.
