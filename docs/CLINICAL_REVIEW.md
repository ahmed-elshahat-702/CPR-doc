# Clinical review — T4.1

**Status: NOT SIGNED.** T4.1 is complete only when a qualified clinical reviewer
signs this file and `docs/CLINICAL_RULES.md`. Until then the app must not be used
for patient care.

Source reviewed: American Heart Association, 2025 Adult Cardiac Arrest Algorithm
(URL in `docs/CLINICAL_RULES.md`).

The clinical values live in `src/clinical/protocol.ts` and were copied from
`docs/CLINICAL_RULES.md`. No medical value is written in the UI strings.
The app reminds and records only; it never decides treatment and never blocks
logging an action.

## How to review (about 30–45 minutes)

1. Read `docs/CLINICAL_RULES.md` against the official AHA 2025 algorithm.
2. Check each row below in this checklist and in the app on a real Android phone.
3. Try to break the reminders using the values in the table (for example, wait
   past 3:00 and 5:00 after a logged adrenaline dose).
4. Write any disagreement, missing value or hospital-protocol difference in
   `docs/CLINICAL_RULES.md` and in the Findings section below.
5. Sign at the bottom of this file and in `docs/CLINICAL_RULES.md`.

Do not edit `protocol.ts` directly during review. The owner updates the docs and
protocol in a separate commit after the review.

## A. Clinical values

Tick each row only after checking the source, the code value and the app screen.

| ID  | Rule in `CLINICAL_RULES.md`                                                                                    | Code / screen                                                                                                                                                                                           | Reviewer check        |
| --- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| C1  | Compressions 100–120/min                                                                                       | `protocol.compressions.ratePerMinute`; Settings stepper is clamped 100–120; metronome default 110/min                                                                                                   | [ ] agrees [ ] change |
| C2  | Depth at least 5 cm, full recoil                                                                               | `protocol.compressions.depthCm` and `fullRecoil`                                                                                                                                                        | [ ] agrees [ ] change |
| C3  | Change compressor every 2 min or sooner if tired                                                               | `protocol.compressions.changeCompressorEverySeconds = 120`; `changeSoonerIfTired = true`; the cycle label/notification says `بدّل الـ compressor وسجّل الـ rhythm` (no separate "sooner if tired" text) | [ ] agrees [ ] change |
| C4  | Rhythm check every 2 min                                                                                       | `protocol.rhythm.checkEverySeconds = 120`; Live countdown from START or latest `RHYTHM`                                                                                                                 | [ ] agrees [ ] change |
| C5  | No advanced airway: 30:2                                                                                       | `protocol.ventilation.noAdvancedAirway`; default compression mode is `30:2`                                                                                                                             | [ ] agrees [ ] change |
| C6  | Advanced airway: continuous compressions, 1 breath every 6 s                                                   | `protocol.ventilation.advancedAirway`; Airway sheet subtitle; Live mode switches to `Continuous` after `AIRWAY`                                                                                         | [ ] agrees [ ] change |
| C7  | Epinephrine (adrenaline) 1 mg IV/IO every 3–5 min                                                              | `protocol.epinephrine`; Live log button shows `1 mg`; reminder window is 3:00–5:00, overdue after 5:00                                                                                                  | [ ] agrees [ ] change |
| C8  | Amiodarone IV/IO 300 mg, then 150 mg                                                                           | `protocol.antiarrhythmics.amiodarone`; Antiarrhythmic sheet options                                                                                                                                     | [ ] agrees [ ] change |
| C9  | Lidocaine IV/IO 1–1.5 mg/kg, then 0.5–0.75 mg/kg                                                               | `protocol.antiarrhythmics.lidocaine`; Antiarrhythmic sheet options                                                                                                                                      | [ ] agrees [ ] change |
| C10 | Shock, biphasic: manufacturer recommendation (e.g. 120–200 J), maximum if unknown; later doses equal or higher | `protocol.defibrillation.biphasic`; Shock sheet quick buttons 120 J and 200 J, hint "maximum if unknown", custom positive integer, optional no-energy log                                               | [ ] agrees [ ] change |
| C11 | Shock, monophasic: 360 J                                                                                       | `protocol.defibrillation.monophasic`; value stored for reference; the shock sheet has quick buttons 120 J and 200 J only, and a custom field can accept 360 J (no monophasic preset)                    | [ ] agrees [ ] change |
| C12 | Capnography: if ETCO2 is low or falling, reassess CPR quality                                                  | `protocol.capnography`; Airway sheet records optional non-negative integer ETCO2                                                                                                                        | [ ] agrees [ ] change |
| C13 | Reversible causes (10 items, exact labels and order)                                                           | `protocol.reversibleCauses`; Hs and Ts checklist                                                                                                                                                        | [ ] agrees [ ] change |
| C14 | Protocol version `AHA 2025`                                                                                    | `protocol.version`; shown on Start, Settings, Report and PDF                                                                                                                                            | [ ] agrees [ ] change |

## B. Reminder logic (one row per line of the table)

| ID  | Situation                                            | Expected app behaviour                                             | Where / tests                                           | Reviewer check        |
| --- | ---------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------- | --------------------- |
| R1  | First rhythm Asystole/PEA                            | "Adrenaline as soon as possible" immediately (`Adrenaline مستحقة`) | `getAdrenalineReminder`; `reminders.test.ts` row 1      | [ ] agrees [ ] change |
| R2  | VF/pVT, fewer than 2 shocks, no adrenaline yet       | No adrenaline reminder                                             | `getAdrenalineReminder`; `reminders.test.ts` row 2      | [ ] agrees [ ] change |
| R3  | VF/pVT, 2 shocks logged, no adrenaline yet           | "Adrenaline due" (`Adrenaline مستحقة`)                             | `getAdrenalineReminder`; `reminders.test.ts` row 3      | [ ] agrees [ ] change |
| R4  | 0:00–2:59 after a dose                               | Neutral elapsed time, no alert                                     | `reminders.test.ts` 2:59 boundary                       | [ ] agrees [ ] change |
| R5  | 3:00–5:00 after a dose                               | Amber "window open" plus one alert                                 | `reminders.test.ts` 3:00 and 5:00 boundaries            | [ ] agrees [ ] change |
| R6  | After 5:00                                           | Red "overdue", repeated alert                                      | `reminders.test.ts` 5:01 boundary; `alertLogic.test.ts` | [ ] agrees [ ] change |
| R7  | VF/pVT and 3 or more shocks                          | "Consider amiodarone or lidocaine"                                 | `getAntiarrhythmicReminder`; `reminders.test.ts`        | [ ] agrees [ ] change |
| R8  | Rhythm switching between shockable and non-shockable | Hint follows the latest rhythm check                               | `reminders.test.ts`                                     | [ ] agrees [ ] change |
| R9  | Undo of shock or adrenaline                          | Counts and reminders return to the previous state                  | `reminders.test.ts`, `selectors.test.ts`                | [ ] agrees [ ] change |
| R10 | ROSC or END                                          | All reminders stop; ROSC does not end the session                  | `reminders.test.ts`, `selectors.test.ts`                | [ ] agrees [ ] change |
| R11 | Outside the rules                                    | The app never blocks logging the action                            | All sheets; `liveCopy.test.ts`, store tests             | [ ] agrees [ ] change |

## C. Product choices that need clinical approval

These are product choices, not copied AHA values. The reviewer must accept or
change each one.

| ID  | Choice                                                                                                                                                                                   | Where                                                         | Reviewer decision      |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ---------------------- |
| P1  | 3:00 amber "window open" with one alert; after 5:00 red "overdue" with repeated alert (CLINICAL_RULES line 29)                                                                           | `protocol.reminders.adrenaline`; `src/services/alertLogic.ts` | [ ] approve [ ] change |
| P2  | Overdue alert repeats every 30 seconds in-app, with 20 pre-scheduled background repeats (10 minutes)                                                                                     | `src/services/alertLogic.ts`                                  | [ ] approve [ ] change |
| P3  | Default metronome 110/min, adjustable 100–120/min                                                                                                                                        | `protocol.metronome`; Settings                                | [ ] approve [ ] change |
| P4  | Default compression mode 30:2; an active advanced airway overrides it to Continuous                                                                                                      | `src/domain/selectors.ts`, Settings                           | [ ] approve [ ] change |
| P5  | ROSC logs an event and stops reminders, but ending the session is always explicit via END                                                                                                | `src/app/live.tsx`, `src/domain/reducer.ts`                   | [ ] approve [ ] change |
| P6  | Shock quick energies are only the example limits 120 J and 200 J; any other positive integer uses the custom field; energy stays optional; "later doses equal or higher" is not enforced | `src/ui/liveCopy.ts`, `liveSheets.tsx`                        | [ ] approve [ ] change |
| P7  | ETCO2 accepts a non-negative integer; there is no low/falling ETCO2 alert because CLINICAL_RULES gives no numeric threshold                                                              | `protocol.capnography`; Airway sheet                          | [ ] approve [ ] change |
| P8  | No weight/dose calculation and no rhythm interpretation (out of scope in v1)                                                                                                             | PRD                                                           | [ ] approve [ ] change |

## D. Known limits to acknowledge

- Depth, full recoil and "change compressor sooner if tired" are stored in the
  protocol and appear only in reminder text where listed above; the app has no
  sensor or depth coaching.
- Monophasic 360 J is stored, but the shock sheet does not ask for device type;
  it can be entered in the custom energy field.
- ETCO2 is recorded at airway insertion only (one optional value per airway log).
- The report includes all active events with times computed from stored
  timestamps; voided events are excluded from counts and timeline.
- The PDF uses the Arabic font list from the HTML; system-font rendering must be
  checked on the real Android phone.
- Review status in `src/clinical/protocol.ts` stays `NOT REVIEWED` until the
  owner updates it after this signing.

## E. Reviewer findings

Use one line per issue. Severity: blocker (wrong value, missing reminder, unsafe
wording), major (confusing flow or unclear copy), minor (typo/layout).

| #   | Location (screen / rule ID) | Finding | Severity | Decision (fix / keep / hospital note) |
| --- | --------------------------- | ------- | -------- | ------------------------------------- |
| 1   |                             |         |          |                                       |
| 2   |                             |         |          |                                       |
| 3   |                             |         |          |                                       |

Hospital protocol differences (also copy to `docs/CLINICAL_RULES.md`):

---

---

## F. Sign-off

- [ ] I reviewed every clinical value and reminder row against the AHA 2025
      Adult Cardiac Arrest Algorithm.
- [ ] I approve the product choices in section C, or listed my changes in
      section E.
- [ ] Any required changes are recorded; T4.1 is complete only after the owner
      fixes blockers and the reviewer signs the corrected version.

Reviewer name: ..............................................

Role / qualification: .......................................

Hospital / department: ......................................

Date: ......................................................

Signature: ..................................................
