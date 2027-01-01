# Store assets — CPR Doc

- `listing-ar.md` — Arabic Play Store listing copy and Play Console answers.
- `privacy-policy.html` — standalone Arabic privacy policy page, ready to host
  on any static HTTPS host (the public URL goes into Play Console).
- `graphics/play-icon-512.png` — 512×512 opaque RGB store icon.
- `graphics/feature-graphic-1024x500.png` — 1024×500 opaque RGB feature graphic.
- `graphics/screenshots/` — 1080×1920 opaque RGB phone screenshots:
  `01-start.png`, `02-live.png`, `03-shock.png`, `04-report.png`,
  `05-history.png`, `06-settings.png`.

## App icons (generated into `assets/images/`)

- `icon.png` — 1024×1024 opaque icon (iOS and legacy Android).
- `android-icon-foreground.png` / `android-icon-background.png` — 1024×1024
  adaptive icon layers (foreground transparent).
- `android-icon-monochrome.png` — 1024×1024 Android 13+ themed icon.
- `notification-icon.png` — 96×96 all-white notification icon.
- `splash-icon.png` — 1024×1024 transparent splash mark.
- `favicon.png` — 48×48 favicon.

## Regenerating graphics

`scripts/generate-store-assets.mjs` uses local Chrome to render the icons,
feature graphic and screenshots from the same colors, Arabic copy and IBM Plex
Sans Arabic font as the app. Re-run it after UI/copy changes:

```sh
node scripts/generate-store-assets.mjs
```

Set `CHROME_PATH` if Chrome is installed somewhere other than the default
Windows locations. App assets are written to `assets/images/`, store assets to
`store/graphics/`. The script uses the PNGs in `design/` as the phone-screen
content, so refresh those mockups first if the UI changes.
