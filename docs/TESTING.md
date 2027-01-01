# Testing

## Automated checks

Run after every task and report real results, including failures:

```sh
npm run typecheck
npm run lint
npm test -- --runInBand
npx expo export --platform android
```

`expo export` verifies the Android JS bundle. Native config changes (for example `expo-localization` RTL or notification plugins) require rebuilding the development/preview client; Expo Go does not apply project config plugins. On an Android device, the full drill plan and logs are in `docs/DRILLS.md`.

## Unit (required)

- Boundaries 2:59, 3:00, 5:00, 5:01 after adrenaline.
- Each reminder table row; rhythm switching between shockable and non-shockable.
- Undo of shock and of adrenaline restores counts and timers.
- Protocol values match `docs/CLINICAL_RULES.md`; report/PDF content includes all active events and excludes voided events.
- Storage migrations (v1–v3), append-only events, atomic writes, restore after reopen, session deletion and settings persistence.
- Alert plans, notification channels, metronome timing, backwards-clock detection, copy/format helpers and store state (save before UI update, duplicate-tap protection).

## Device

Kill app mid-session; lock screen; background 10 minutes; silent mode; incoming call; low battery; reboot. Also verify:

- Arabic RTL layout on every screen and sheet: headings, labels and sheet content align right; centered states stay centered; no Arabic text appears left-aligned or clipped.
- Mixed Arabic/English/number strings keep Arabic reading order and punctuation (for example `ROSC مسجل`, `Shock رقم 1`, `Airway: ETT`, `ETCO2 32 mmHg`, the privacy intro starting with `CPR Doc`).
- Timers, dates, protocol version and English-only values stay LTR with tabular figures, without swapping positions or punctuation.
- PDF export is Arabic RTL, readable, not cut off and matches the report; Android back closes sheets.

## Usability (mannequin)

Recorder logs a scripted arrest. Compare the report with a video or observer sheet: missed events, wrong taps, time to find each button.

## Release gates

No known data loss or timer error. `CLINICAL_RULES` reviewed and signed. Disclaimer present and privacy policy hosted at a public HTTPS URL for Play Console. Store metadata and assets ready. Drill problems fixed. Device RTL/bidi checks pass on a rebuilt Android build.
