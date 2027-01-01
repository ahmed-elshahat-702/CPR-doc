# Mannequin drills — T4.2 and T4.3

**Status: NOT STARTED.** T4.2 is complete only after at least 5 staff members
run the drills on a real Android phone and every problem is written in the log
below. T4.3 is fixing and retesting those problems.

The script times below are drill instructions for testing the app, not clinical
guidance. The clinical reviewer should approve the scripts before the drills.
Only values already in `docs/CLINICAL_RULES.md` are used.

## Materials

- Android phone with a development or preview build installed (record phone
  model, Android version and app build/commit). Use a native build, not Expo Go,
  because project config plugins (including forced RTL) do not run in Expo Go.
- Adult mannequin; team leader; recorder; observer with a stopwatch or video
  camera; printed observer sheets (section 3) and problem log (section 4).
- At least 5 distinct staff members as recorders across the drills (ER/ICU
  nurses and doctors).

## 1. Device checks before the drills

Tick each and write the result. These are the `docs/TESTING.md` device checks
plus the T3.2/T3.3 verification items.

| ID  | Check                                                                                                                                                                                            | Result / notes |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------- |
| D1  | Kill the app mid-session, reopen; Resume shows start time and last event; continue keeps the same times                                                                                          |                |
| D2  | Lock screen for 2 minutes; timer is correct after unlocking                                                                                                                                      |                |
| D3  | Background the app for 10 minutes during a session; return; timers and elapsed times are correct                                                                                                 |                |
| D4  | Silent mode / vibrate-only: visual alerts still appear; behaviour matches Settings                                                                                                               |                |
| D5  | Incoming call during a session; timers and alerts continue correctly after the call                                                                                                              |                |
| D6  | Low battery / battery saver; notification delay and keep-awake behaviour noted                                                                                                                   |                |
| D7  | Reboot the phone during a session; reopen; session restored with all events                                                                                                                      |                |
| D8  | Cycle alert at 2:00: sound, vibration and visual state fire once                                                                                                                                 |                |
| D9  | Adrenaline window alert at 3:00 and overdue alert after 5:00 (including the 30 s in-app repeat)                                                                                                  |                |
| D10 | Local notification permission flow and Android channels (sound+vibrate, sound, vibrate, silent)                                                                                                  |                |
| D11 | Back from the phone closes a Live sheet without losing data; back closes Settings/History sheets                                                                                                 |                |
| D12 | PDF export opens the share sheet; PDF is Arabic RTL, readable, not cut off, and matches the report                                                                                               |                |
| D13 | Report opened from History shows `رجوع`; delete history item asks for confirmation and removes it                                                                                                |                |
| D14 | Device clock moved backwards during a session shows the warning and keeps stored event times                                                                                                     |                |
| D15 | Arabic RTL layout on every screen and sheet: headings/labels right-aligned, centered states centered, no Arabic text left-aligned or clipped                                                     |                |
| D16 | Mixed Arabic/English/number strings keep Arabic reading order (`ROSC مسجل`, `Shock رقم 1`, `Airway: ETT`, `ETCO2 32 mmHg`, privacy intro) while timers/numbers stay LTR with correct punctuation |                |

Known background limits to confirm (from `docs/PROGRESS.md`): notifications can
be delayed by Android Doze/battery rules; JS timers (metronome, keep-awake and
30 s repeats) stop when the app is not in foreground; sound can be muted by
media volume/silent mode.

## 2. Scripted scenarios

Use the recorder interface only; the observer records real time and the app
display. The team leader runs the arrest script out loud. The recorder should
not be told the expected app labels in advance.

### Scenario A — VF/pVT with shock, adrenaline, undo, antiarrhythmic, ROSC

| Step | Drill time | Action in scenario         | Recorder action                | Expected app result                                                        |
| ---- | ---------- | -------------------------- | ------------------------------ | -------------------------------------------------------------------------- |
| A1   | 0:00       | Arrest recognised          | Tap `ابدأ CPR`                 | Session starts; total timer running; cycle countdown 2:00; mode 30:2       |
| A2   | 0:30       | First rhythm check: VF/pVT | Rhythm → VF / pVT              | `RHYTHM` saved; cycle resets to 2:00; no adrenaline reminder               |
| A3   | 0:45       | Defibrillate 120 J         | Shock → 120 J                  | Shock badge 1; still no adrenaline reminder                                |
| A4   | 2:30       | Rhythm check: VF/pVT       | Rhythm → VF / pVT              | Cycle alert at 2:30 (sound + vibration + notification); cycle resets       |
| A5   | 2:40       | Defibrillate 200 J         | Shock → 200 J                  | Shock badge 2; adrenaline card now shows due (`Adrenaline مستحقة`)         |
| A6   | 2:55       | Adrenaline 1 mg IV         | Tap adrenaline log button      | `EPINEPHRINE 1 mg` saved; count 1; neutral elapsed timer from 0:00         |
| A7   | 3:20       | Accidental tap test        | Shock → `سجّل من غير طاقة`     | Shock badge 3 (temporary)                                                  |
| A8   | 3:25       | Correct the mistake        | Tap `تراجع`                    | `VOID` saved; shock badge back to 2; shock 3 excluded from report          |
| A9   | 4:30       | Rhythm check: VF/pVT       | Rhythm → VF / pVT              | Cycle alert at 4:30; cycle resets                                          |
| A10  | 4:40       | Defibrillate 200 J         | Shock → 200 J                  | Shock badge 3; Amiodarone button shows reminder hint (`فكّر في Lidocaine`) |
| A11  | 5:10       | Amiodarone 300 mg IV       | Amiodarone → Amiodarone 300 mg | `ANTIARRHYTHMIC` saved (dose 1)                                            |
| A12  | 5:55       | Adrenaline window opens    | No tap                         | Amber window state + one alert (`النافذة مفتوحة`)                          |
| A13  | 6:30       | Rhythm check: ROSC         | Rhythm → ROSC                  | `ROSC` saved; reminders/cycle stop; ROSC shown in cycle card               |
| A14  | 6:45       | Team ends resuscitation    | End → `ROSC`                   | `END` saved; report opens automatically                                    |

Expected report for Scenario A (for observer checking):

- Duration 06:45, outcome `ROSC`.
- Counts: Shock 3, Adrenaline 1, Rhythm 4 (0:30, 2:30, 4:30, 6:30),
  Antiarrhythmic 1, Airway 0.
- Timeline: start 00:00; rhythm 00:30; shock 00:45; rhythm 02:30; shock 02:40;
  adrenaline 02:55; rhythm 04:30; shock 04:40; amiodarone 05:10; ROSC 06:30;
  end 06:45. The voided shock at 03:20 must not appear.
- Export PDF and compare it with the on-screen report.

### Scenario B — Asystole/PEA, advanced airway, ETCO2, Hs and Ts, overdue alert

| Step | Drill time | Action in scenario                    | Recorder action                                | Expected app result                                                                |
| ---- | ---------- | ------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------- |
| B1   | 0:00       | Arrest recognised                     | Tap `ابدأ CPR`                                 | Session starts; mode 30:2                                                          |
| B2   | 0:20       | First rhythm check: Asystole/PEA      | Rhythm → Asystole / PEA                        | Adrenaline due immediately (`Adrenaline مستحقة`)                                   |
| B3   | 0:35       | Adrenaline 1 mg IV                    | Tap adrenaline log button                      | Count 1; neutral timer starts                                                      |
| B4   | 1:00       | Advanced airway placed, ETCO2 32 mmHg | Airway → ETT, ETCO2 `32`, `سجّل`               | `AIRWAY` + `ETCO2` saved together; Live mode changes to Continuous; Airway count 1 |
| B5   | 2:20       | Rhythm check: Asystole/PEA            | Rhythm → Asystole / PEA                        | Cycle alert at 2:20; cycle resets                                                  |
| B6   | 2:40       | Review reversible causes              | Hs و Ts → check Hypoxia and Hypovolemia → back | Two `CAUSE_CHECK` snapshots saved; checkboxes stay checked after reopening         |
| B7   | 3:35       | Adrenaline window opens               | No tap                                         | Amber window state + one alert                                                     |
| B8   | 4:20       | Rhythm check: Asystole/PEA            | Rhythm → Asystole / PEA                        | Cycle alert at 4:20; cycle resets                                                  |
| B9   | 5:36       | Adrenaline overdue                    | No tap                                         | Red overdue state; alert repeats every 30 s while app is in foreground             |
| B10  | 6:00       | Adrenaline 1 mg IV                    | Tap adrenaline log button                      | Count 2; overdue alert stops; neutral timer restarts                               |
| B11  | 7:00       | Team stops resuscitation              | End → `إيقاف الإنعاش`                          | `END` saved; report opens automatically                                            |

Expected report for Scenario B:

- Duration 07:00, outcome `إيقاف الإنعاش`.
- Counts: Shock 0, Adrenaline 2, Rhythm 3 (0:20, 2:20, 4:20), Antiarrhythmic 0,
  Airway 1.
- Timeline includes `Airway: ETT`, `ETCO2 32 mmHg` and the two Hs and Ts entries
  with the checked causes; all event times are offsets from 00:00.
- Export PDF and compare it with the on-screen report.

### Scenario C — Resume and PDF/history path

1. Start a session, log a rhythm and a shock, then kill the app mid-session.
2. Reopen the app: Resume screen shows start time and last event. Tap `كمّل الجلسة`.
3. Confirm the timer and shock count are restored; end with `نقل المريض`.
4. Report opens; open `السجلات السابقة` from Start, open this report, export PDF,
   then delete the session and confirm it disappears; repeat the delete
   confirmation but choose cancel to verify the session stays.

## 3. Observer sheet (copy per drill)

Phone / build / staff member: ..............................................

| Step | Video time | Expected app event | Actual app event and time | Difference (s) | Result (OK / missed / extra / wrong / late) | Time to find control (s) | Notes |
| ---- | ---------- | ------------------ | ------------------------- | -------------- | ------------------------------------------- | ------------------------ | ----- |
| A1   |            |                    |                           |                |                                             |                          |       |
| A2   |            |                    |                           |                |                                             |                          |       |
| A3   |            |                    |                           |                |                                             |                          |       |
| A4   |            |                    |                           |                |                                             |                          |       |
| A5   |            |                    |                           |                |                                             |                          |       |
| A6   |            |                    |                           |                |                                             |                          |       |
| A7   |            |                    |                           |                |                                             |                          |       |
| A8   |            |                    |                           |                |                                             |                          |       |
| A9   |            |                    |                           |                |                                             |                          |       |
| A10  |            |                    |                           |                |                                             |                          |       |
| A11  |            |                    |                           |                |                                             |                          |       |
| A12  |            |                    |                           |                |                                             |                          |       |
| A13  |            |                    |                           |                |                                             |                          |       |
| A14  |            |                    |                           |                |                                             |                          |       |

Compare the final app report with the sheet: count missed events, wrong times
(more than 2 seconds), wrong labels, and extra/voided events.

## 4. Problem log

Severity guide (from `docs/TESTING.md` release gates):

- **Blocker**: data loss, timer error, wrong clinical value/wording, missing
  critical alert, crash.
- **Major**: confusion causing a missed/wrong event, broken flow, wrong
  report/history/PDF content.
- **Minor**: visual, wording or layout issue that does not change the record.

| ID  | Date | Task | Scenario / step | Phone / Android / build | Severity | Description | Expected | Actual | Evidence (video/photo) | Status (open / fixed / retest) | Retest result |
| --- | ---- | ---- | --------------- | ----------------------- | -------- | ----------- | -------- | ------ | ---------------------- | ------------------------------ | ------------- |
| 1   |      |      |                 |                         |          |             |          |        |                        |                                |               |
| 2   |      |      |                 |                         |          |             |          |        |                        |                                |               |
| 3   |      |      |                 |                         |          |             |          |        |                        |                                |               |

## 5. Staff log (minimum 5 distinct staff)

| #   | Name | Role (ER/ICU nurse/doctor) | Experience (years) | Scenario(s) | Date | Signature |
| --- | ---- | -------------------------- | ------------------ | ----------- | ---- | --------- |
| 1   |      |                            |                    |             |      |           |
| 2   |      |                            |                    |             |      |           |
| 3   |      |                            |                    |             |      |           |
| 4   |      |                            |                    |             |      |           |
| 5   |      |                            |                    |             |      |           |

## 6. T4.3 fix and retest log

After fixes, retest every blocker and major problem (and the affected scenario)
on the same phone/build or note the new build.

| Problem ID | Fix commit | Retested by | Date | Result (pass / fail) | Notes |
| ---------- | ---------- | ----------- | ---- | -------------------- | ----- |
|            |            |             |      |                      |       |

Exit check (from `docs/TESTING.md`): no known data loss or timer error;
`docs/CLINICAL_RULES.md` reviewed and signed; disclaimer present (implemented in
T5.1); drill problems fixed; device RTL/bidi checks (D15–D16) pass on a rebuilt
Android build.
