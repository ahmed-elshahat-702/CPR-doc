# Progress
Current phase: 0 (awaiting real Android phone review)
## Done
- [x] T0.1 Expo project, TypeScript strict, lint, Jest — `typecheck`, `lint`, `test` scripts working; sanity test passes.
- [x] T0.2 RTL, theme, font, Arabic strings — forced RTL via `expo-localization` + `LocaleProvider`, dark theme tokens from DESIGN, offline IBM Plex Sans Arabic (400/600/700), `src/ui/strings.ar.ts`; starter screens replaced by a temporary setup screen.
## Decisions
- Adult only, offline, no patient data, Android first.
- ESLint Flat config via `eslint-config-expo`, Jest via `jest-expo` preset (per current Expo docs).
- UI tokens live in `src/ui/theme.ts`; font files come from `@expo-google-fonts/ibm-plex-sans-arabic` so they are bundled offline and work in Expo Go.
- Arabic-only app: force RTL via `expo-localization` config plugin, and use `LocaleProvider direction="rtl"` in the root layout.
## Open questions
- Who is the clinical reviewer?
- Does the hospital protocol differ from AHA 2025?
