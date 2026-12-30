# Progress
Current phase: 1
## Done
- [x] T0.1 Expo project, TypeScript strict, lint, Jest — `typecheck`, `lint`, `test` scripts working; sanity test passes.
- [x] T0.2 RTL, theme, font, Arabic strings — forced RTL via `expo-localization` + `LocaleProvider`, dark theme tokens from DESIGN, offline IBM Plex Sans Arabic (400/600/700), `src/ui/strings.ar.ts`; starter screens replaced by a temporary setup screen.
- [x] T1.1 protocol.ts from CLINICAL_RULES — all clinical values, reminder thresholds, shock guidance, reversible causes and protocol version copied; 7 tests added.
## Decisions
- Adult only, offline, no patient data, Android first.
- ESLint Flat config via `eslint-config-expo`, Jest via `jest-expo` preset (per current Expo docs).
- UI tokens live in `src/ui/theme.ts`; font files come from `@expo-google-fonts/ibm-plex-sans-arabic` so they are bundled offline and work in Expo Go.
- Arabic-only app: force RTL via `expo-localization` config plugin, and use `LocaleProvider direction="rtl"` in the root layout.
- Protocol version string is `AHA 2025`; review status stays `NOT REVIEWED` until T4.1.
## Open questions
- Who is the clinical reviewer?
- Does the hospital protocol differ from AHA 2025?
- What is the repeat interval and format (sound/vibration) of the overdue adrenaline alert after 5:00?
- Does logging ROSC end the session automatically, or is ROSC chosen as the outcome in the End sheet?
- Should logging an advanced airway switch compression mode to continuous automatically, or is the Settings choice authoritative?
