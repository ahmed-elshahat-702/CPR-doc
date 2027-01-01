# Design

Arabic RTL interface; medical terms stay in English. Numbers, dates and timers are LTR with tabular figures. Font: IBM Plex Sans Arabic 400/600/700 (bundled, offline). Dark, low-light theme with large controls for one-handed use. Touch targets are at least 56 pt and text contrast at least 4.5:1. Never use colour alone to carry meaning.

## Tokens

bg #0E1A24, surface #182836, button #263B4D, text #F4F7FA, muted #A9BBCB,
danger #C62F3B, due #F2B233 (text #17120A), success #1F7A52.
Radius: buttons 14, cards 16. Gap 10–14 (code default 12). Screen padding 20. Base size 390×844.

Tokens live in `src/ui/theme.ts` (`colors`, `radius`, `layout`, `fontNames`).

## Screens

1. **Start**: title "إنعاش جديد", large round "ابدأ CPR", patient (adult), protocol, metronome rate, links to history and settings. Loading and database-error/retry states use the same centered style.
2. **Resume**: shown when an unfinished session is restored after restart; start time, last event and `كمّل الجلسة`.
3. **Live**: total time; effective compression mode (`30:2` or `Continuous`) and cycle countdown (largest element); adrenaline card with time since last dose, count and log button; grid: Shock, Rhythm, Amiodarone, Airway, Hs و Ts, ROSC; last event; تراجع and إنهاء. The middle section scrolls on short screens while the total/time row, last event and bottom buttons stay pinned inside the safe area.
4. **Report**: duration, outcome, timeline, counts, session info (protocol and app version), clock warning when present, تصدير PDF and إنعاش جديد; `رجوع` appears when opened from History.
5. **History**: ended sessions newest first with start date, duration and outcome; delete confirmation sheet; empty state with `ابدأ CPR`; back button.
6. **Settings**: metronome rate stepper (protocol 100–120 range), alert sound, vibration, metronome sound, preferred compression mode (30:2 or Continuous), protocol row and privacy policy link.
7. **Disclaimer** (first launch): reminder-only/adult/no-patient-data cards, privacy policy link and `فهمت`; acceptance is saved before continuing.
8. **Privacy policy**: Arabic policy sections matching `store/privacy-policy.html`, scrollable, with back button.

## Sheets and states (mockups in `design/`)

Bottom sheets keep total time and adrenaline time visible and never stop timers. Android hardware back closes them. Rows and controls keep the 56 pt minimum touch size even where a mockup shows 44 pt.

| File / state   | Covers                                                                                   |
| -------------- | ---------------------------------------------------------------------------------------- |
| Disclaimer     | first launch                                                                             |
| Resume         | running session found after restart                                                      |
| Rhythm         | VF/pVT, Asystole/PEA, ROSC at cycle end (non-blocking)                                   |
| Shock          | energy choice (optional); shock number. Values shown are examples: follow CLINICAL_RULES |
| Drugs          | amiodarone / lidocaine dose                                                              |
| Airway         | ETT / supraglottic, optional ETCO2                                                       |
| Causes         | Hs and Ts checklist (full-screen list, saves each toggle)                                |
| End            | confirm and choose outcome                                                               |
| States         | adrenaline card: hidden, due now, neutral, window open, overdue                          |
| History, Empty | past sessions, empty state                                                               |
| Settings       | metronome, sounds, vibration, compression mode, protocol, privacy policy                 |
| Delete / mode  | custom delete confirmation and compression-mode sheets                                   |

## RTL, text and bidi rules

- Layout direction is RTL at the root and on screens; headings, labels and sheet content align right; centered states stay centered.
- Medical terms and abbreviations stay in English inside Arabic sentences (for example Shock, Rhythm, ROSC, Airway, ETT, ETCO2, Amiodarone, Lidocaine).
- Timers, numeric values, dates, protocol version and English-only values use LTR (`writingDirection: 'ltr'`, tabular figures where possible).
- Mixed Arabic/English/number strings must keep Arabic reading order and punctuation on Android; check them on a real rebuilt build (examples: `ROSC مسجل`, `Shock رقم 1`, `Airway: ETT`, privacy intro starting with `CPR Doc`). See `docs/DRILLS.md` D15–D16.
- The PDF uses an RTL HTML document (`dir="rtl"`) with an `.ltr` helper class for timers, dates and English-only values.

## Not drawn (follow the same style, show the owner first)

Privacy policy screen, delete confirmation, custom shock energy field, compression mode picker, opening a past report, PDF layout.

## Rules

No animation on the live screen except alert emphasis. Destructive actions need confirmation. Every tap gives haptic and visual feedback. Alert states always include text, not colour alone. All user-facing copy lives in `src/ui/strings.ar.ts`.

## Mockup source

`design/*.png` are the 15 mockups used for layout, spacing and store screenshots (start, live, report, first launch, resume, rhythm, shock, drugs, airway, Hs and Ts, end confirmation, adrenaline states, history, empty history, settings). Use them for layout and spacing only; they are not app code and their values are examples. Refresh the PNGs before regenerating store screenshots with `node scripts/generate-store-assets.mjs`.
