#!/usr/bin/env node
/**
 * Generates app icons, notification icon, splash mark, Play Store icon,
 * feature graphic and phone screenshots from local HTML/SVG using headless
 * Chrome and the project's IBM Plex Sans Arabic font.
 *
 * Usage: node scripts/generate-store-assets.mjs
 * Set CHROME_PATH if Chrome is installed outside the default locations.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { PNG } = require('pngjs');

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const assetsDir = join(root, 'assets', 'images');
const storeDir = join(root, 'store', 'graphics');
const screensDir = join(storeDir, 'screenshots');
const designDir = join(root, 'design');

const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const chromePath = chromeCandidates.find((candidate) => existsSync(candidate));
if (!chromePath) {
  console.error('Chrome not found. Set CHROME_PATH to the Chrome executable.');
  process.exit(1);
}

const tmpDir = mkdtempSync(join(tmpdir(), 'cprdoc-store-'));
const profileDir = join(tmpDir, 'chrome-profile');

function fontData(weight, dir) {
  const file = join(
    root,
    'node_modules',
    '@expo-google-fonts',
    'ibm-plex-sans-arabic',
    dir,
    `IBMPlexSansArabic_${weight}.ttf`
  );
  return readFileSync(file).toString('base64');
}

const fontCss = `
  @font-face { font-family: 'PlexAr'; font-weight: 400; font-style: normal; src: url(data:font/ttf;base64,${fontData('400Regular', '400Regular')}) format('truetype'); }
  @font-face { font-family: 'PlexAr'; font-weight: 600; font-style: normal; src: url(data:font/ttf;base64,${fontData('600SemiBold', '600SemiBold')}) format('truetype'); }
  @font-face { font-family: 'PlexAr'; font-weight: 700; font-style: normal; src: url(data:font/ttf;base64,${fontData('700Bold', '700Bold')}) format('truetype'); }
`;

let renderCount = 0;

function page(body, width, height, background = 'transparent', direction = 'rtl') {
  return `<!doctype html>
<html lang="ar" dir="${direction}">
<head>
<meta charset="utf-8">
<style>
  ${fontCss}
  html, body { margin: 0; padding: 0; width: ${width}px; height: ${height}px; overflow: hidden; background: ${background}; }
  svg { display: block; }
</style>
</head>
<body>${body}</body>
</html>`;
}

function stripAlpha(png) {
  const out = new PNG({ width: png.width, height: png.height });
  for (let index = 0; index < png.width * png.height; index += 1) {
    out.data[index * 4] = png.data[index * 4];
    out.data[index * 4 + 1] = png.data[index * 4 + 1];
    out.data[index * 4 + 2] = png.data[index * 4 + 2];
    out.data[index * 4 + 3] = 255;
  }
  return out;
}

function downsample(png, targetWidth, targetHeight) {
  const factorX = png.width / targetWidth;
  const factorY = png.height / targetHeight;
  if (!Number.isInteger(factorX) || !Number.isInteger(factorY)) {
    throw new Error('Downsample factor must be an integer.');
  }
  const out = new PNG({ width: targetWidth, height: targetHeight });
  for (let y = 0; y < targetHeight; y += 1) {
    for (let x = 0; x < targetWidth; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let alphaSum = 0;
      for (let sy = 0; sy < factorY; sy += 1) {
        for (let sx = 0; sx < factorX; sx += 1) {
          const index = ((y * factorY + sy) * png.width + (x * factorX + sx)) * 4;
          const alpha = png.data[index + 3];
          alphaSum += alpha;
          r += png.data[index] * alpha;
          g += png.data[index + 1] * alpha;
          b += png.data[index + 2] * alpha;
        }
      }
      const index = (y * targetWidth + x) * 4;
      if (alphaSum > 0) {
        out.data[index] = Math.round(r / alphaSum);
        out.data[index + 1] = Math.round(g / alphaSum);
        out.data[index + 2] = Math.round(b / alphaSum);
      }
      out.data[index + 3] = Math.round(alphaSum / (factorX * factorY));
    }
  }
  return out;
}

function renderHtml(
  html,
  width,
  height,
  outFile,
  { transparent = false, targetWidth = width, targetHeight = height } = {}
) {
  renderCount += 1;
  const htmlFile = join(tmpDir, `page-${renderCount}.html`);
  const rawPng = join(tmpDir, `shot-${renderCount}.png`);
  writeFileSync(htmlFile, html, 'utf8');

  const args = [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--force-device-scale-factor=1',
    `--user-data-dir=${profileDir}`,
    `--window-size=${width},${height}`,
    '--virtual-time-budget=4000',
    `--default-background-color=${transparent ? '00000000' : 'ff000000'}`,
    `--screenshot=${rawPng}`,
    pathToFileURL(htmlFile).href,
  ];

  const result = spawnSync(chromePath, args, { encoding: 'utf8', timeout: 90000 });
  if (!existsSync(rawPng)) {
    throw new Error(`Chrome did not write ${rawPng}\n${result.stderr ?? ''}`);
  }

  const shot = PNG.sync.read(readFileSync(rawPng));
  if (shot.width !== width || shot.height !== height) {
    throw new Error(`${outFile}: expected ${width}x${height}, got ${shot.width}x${shot.height}`);
  }

  const resized =
    targetWidth === width && targetHeight === height
      ? shot
      : downsample(shot, targetWidth, targetHeight);
  const output = transparent ? resized : stripAlpha(resized);
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, PNG.sync.write(output, transparent ? {} : { colorType: 2 }));
  console.log(
    `wrote ${outFile.replace(root + '\\', '').replace(root + '/', '')} (${targetWidth}x${targetHeight})`
  );
}

// Brand mark: a red heart crossed by a white ECG line.
const HEART_PATH =
  'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';
const PULSE_PATH =
  'M4.7 12.1H8.2L9.6 8.8L11.4 15.1L12.9 10.8L14 13L15 12.1H19.3';

function markDefs(prefix = 'mark') {
  return `
    <defs>
      <linearGradient id="${prefix}-heart" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#E4525C"/>
        <stop offset="1" stop-color="#B32431"/>
      </linearGradient>
    </defs>
  `;
}

function markSvg(scale = 34, prefix = 'mark') {
  const tx = 512 - 12 * scale;
  const ty = 512 - 12.18 * scale;
  return `
    <g transform="translate(${tx} ${ty}) scale(${scale})">
      <path d="${HEART_PATH}" fill="url(#${prefix}-heart)"/>
      <path d="${PULSE_PATH}" fill="none" stroke="#FFFFFF" stroke-width="1.05"
        stroke-linecap="round" stroke-linejoin="round"/>
    </g>
  `;
}

function backgroundDefs(prefix = 'bg') {
  return `
    <defs>
      <linearGradient id="${prefix}-linear" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#162E41"/>
        <stop offset="0.55" stop-color="#0E1A24"/>
        <stop offset="1" stop-color="#07101A"/>
      </linearGradient>
      <radialGradient id="${prefix}-glow" cx="50%" cy="46%" r="55%">
        <stop offset="0" stop-color="#C62F3B" stop-opacity="0.26"/>
        <stop offset="0.65" stop-color="#C62F3B" stop-opacity="0.04"/>
        <stop offset="1" stop-color="#C62F3B" stop-opacity="0"/>
      </radialGradient>
    </defs>
  `;
}

function backgroundRect(prefix = 'bg') {
  return `
    <rect width="1024" height="1024" fill="url(#${prefix}-linear)"/>
    <rect width="1024" height="1024" fill="url(#${prefix}-glow)"/>
  `;
}

// Render a square icon using the 1024 viewBox.
function renderIcon(outFile, size, mode) {
  // Chrome's headless window has a minimum size, so small icons are rendered
  // at 384px and downsampled; this also gives smoother anti-aliasing.
  const scale = size < 100 ? 384 / size : 1;
  const renderSize = Math.round(size * scale);
  let body;
  if (mode === 'standalone') {
    body = `<svg width="${renderSize}" height="${renderSize}" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
      ${backgroundDefs()}${markDefs()}
      ${backgroundRect()}${markSvg(34)}
    </svg>`;
  } else if (mode === 'foreground') {
    body = `<svg width="${renderSize}" height="${renderSize}" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
      ${markDefs()}${markSvg(27)}
    </svg>`;
  } else if (mode === 'background') {
    body = `<svg width="${renderSize}" height="${renderSize}" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
      ${backgroundDefs()}${backgroundRect()}
    </svg>`;
  } else if (mode === 'monochrome') {
    const tx = 512 - 12 * 27;
    const ty = 512 - 12.18 * 27;
    body = `<svg width="${renderSize}" height="${renderSize}" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <mask id="mono-mask">
          <path d="${HEART_PATH}" transform="translate(${tx} ${ty}) scale(27)" fill="#FFFFFF"/>
          <path d="${PULSE_PATH}" transform="translate(${tx} ${ty}) scale(27)" fill="none"
            stroke="#000000" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round"/>
        </mask>
      </defs>
      <rect width="1024" height="1024" fill="#FFFFFF" mask="url(#mono-mask)"/>
    </svg>`;
  } else if (mode === 'notification') {
    const tx = 512 - 12 * 36;
    const ty = 512 - 12.18 * 36;
    body = `<svg width="${renderSize}" height="${renderSize}" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <mask id="notification-mask">
          <path d="${HEART_PATH}" transform="translate(${tx} ${ty}) scale(36)" fill="#FFFFFF"/>
          <path d="${PULSE_PATH}" transform="translate(${tx} ${ty}) scale(36)" fill="none"
            stroke="#000000" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round"/>
        </mask>
      </defs>
      <rect width="1024" height="1024" fill="#FFFFFF" mask="url(#notification-mask)"/>
    </svg>`;
  } else if (mode === 'splash') {
    body = `<svg width="${renderSize}" height="${renderSize}" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
      ${markDefs()}${markSvg(34)}
    </svg>`;
  } else {
    throw new Error(`Unknown icon mode: ${mode}`);
  }

  const html = page(body, renderSize, renderSize, 'transparent', 'ltr');

  const keepAlpha =
    mode === 'foreground' || mode === 'monochrome' || mode === 'notification' || mode === 'splash';
  renderHtml(html, renderSize, renderSize, outFile, {
    transparent: keepAlpha,
    targetWidth: size,
    targetHeight: size,
  });
}

function imageData(file) {
  const png = readFileSync(file);
  return `data:image/png;base64,${png.toString('base64')}`;
}

renderIcon(join(assetsDir, 'icon.png'), 1024, 'standalone');
renderIcon(join(assetsDir, 'android-icon-foreground.png'), 1024, 'foreground');
renderIcon(join(assetsDir, 'android-icon-background.png'), 1024, 'background');
renderIcon(join(assetsDir, 'android-icon-monochrome.png'), 1024, 'monochrome');
renderIcon(join(assetsDir, 'notification-icon.png'), 96, 'notification');
renderIcon(join(assetsDir, 'splash-icon.png'), 1024, 'splash');
renderIcon(join(assetsDir, 'favicon.png'), 48, 'standalone');
renderIcon(join(storeDir, 'play-icon-512.png'), 512, 'standalone');

// Feature graphic: branded banner with app copy and a cropped live-screen phone.
function buildFeatureGraphic() {
  const liveImage = imageData(join(designDir, '2. أثناء الإنعاش.png'));
  const html = page(
    `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<style>
  ${fontCss}
  * { box-sizing: border-box; }
  html, body { margin: 0; width: 1024px; height: 500px; overflow: hidden; }
  .fg {
    position: relative; width: 1024px; height: 500px; overflow: hidden;
    font-family: 'PlexAr', sans-serif; color: #F4F7FA;
    background:
      radial-gradient(circle at 18% 48%, rgba(198,47,59,0.22), transparent 42%),
      radial-gradient(circle at 82% 110%, rgba(31,122,82,0.20), transparent 46%),
      linear-gradient(135deg, #0A131D 0%, #0E1A24 48%, #162C3E 100%);
  }
  .grid {
    position: absolute; inset: 0; opacity: 0.55;
    background-image:
      linear-gradient(rgba(169,187,203,0.045) 1px, transparent 1px),
      linear-gradient(90deg, rgba(169,187,203,0.045) 1px, transparent 1px);
    background-size: 44px 44px;
  }
  .pulse-line { position: absolute; left: 0; bottom: 44px; width: 1024px; height: 120px; opacity: 0.35; }
  .phone {
    position: absolute; left: 70px; top: 22px; width: 206px; height: 462px;
    border-radius: 30px; border: 8px solid #29445A; overflow: hidden;
    background: #0E1A24;
    box-shadow: 0 28px 60px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.05);
    transform: rotate(-6deg);
    transform-origin: 50% 50%;
  }
  .phone img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: top; }
  .copy {
    position: absolute; right: 58px; top: 66px; width: 628px; text-align: right;
  }
  .brand { display: flex; align-items: center; justify-content: flex-start; gap: 14px; direction: ltr; }
  .brand svg { width: 72px; height: 72px; filter: drop-shadow(0 8px 18px rgba(0,0,0,0.35)); }
  .brand .name { font-size: 76px; font-weight: 700; line-height: 1; letter-spacing: -1.5px; }
  .tagline { margin-top: 10px; font-size: 37px; font-weight: 600; line-height: 1.4; color: #F4F7FA; }
  .chips { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 28px; justify-content: flex-start; }
  .chip {
    display: flex; align-items: center; gap: 10px;
    padding: 10px 18px; border-radius: 12px;
    background: rgba(38,59,77,0.88); border: 1px solid rgba(156,201,255,0.18);
    color: #DCE7F1; font-size: 24px; font-weight: 600; line-height: 1.4;
  }
  .dot { width: 10px; height: 10px; border-radius: 50%; flex: none; }
  .dot.red { background: #E4525C; }
  .dot.green { background: #3BB07C; }
  .dot.amber { background: #F2B233; }
</style>
</head>
<body>
  <div class="fg">
    <div class="grid"></div>
    <svg class="pulse-line" viewBox="0 0 1024 120" xmlns="http://www.w3.org/2000/svg" fill="none">
      <path d="M0 72H150L190 40L235 100L280 24L330 86L372 60H520L560 44L600 96L645 30L692 78L730 60H1024"
        stroke="#C62F3B" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
    <div class="phone"><img src="${liveImage}" alt=""></div>
    <div class="copy">
      <div class="brand">
        <svg viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
          ${markDefs('fg')}${markSvg(34, 'fg')}
        </svg>
        <div class="name">CPR Doc</div>
      </div>
      <div class="tagline">توقيت وتسجيل الإنعاش للبالغين</div>
      <div class="chips">
        <div class="chip"><span class="dot red"></span>عدادات وتذكيرات</div>
        <div class="chip"><span class="dot amber"></span>تقرير PDF</div>
        <div class="chip"><span class="dot green"></span>بدون إنترنت</div>
      </div>
    </div>
  </div>
</body>
</html>`,
    1024,
    500,
    '#0E1A24'
  );
  renderHtml(html, 1024, 500, join(storeDir, 'feature-graphic-1024x500.png'));
}
buildFeatureGraphic();

// Store screenshots: 1080x1920 marketing canvases around the real design screens.
const screenshots = [
  {
    file: '01-start.png',
    source: '1. البداية.png',
    headline: 'ابدأ الإنعاش بضغطة',
    subtitle: 'العداد يبدأ فورًا، وباقي التفاصيل تتسجل بعدين.',
  },
  {
    file: '02-live.png',
    source: '2. أثناء الإنعاش.png',
    headline: 'كل حاجة في شاشة واحدة',
    subtitle: 'الدورة، الأدرينالين، والأحداث المهمة قدامك.',
  },
  {
    file: '03-shock.png',
    source: '7. تسجيل shock.png',
    headline: 'تسجيل Shock بسهولة',
    subtitle: 'اختار الطاقة أو سجّل من غير طاقة.',
  },
  {
    file: '04-report.png',
    source: '3. التقرير.png',
    headline: 'تقرير كامل للجلسة',
    subtitle: 'ملخص، عدد الأحداث، وخط زمني يتصدّر PDF.',
  },
  {
    file: '05-history.png',
    source: '13. السجلات.png',
    headline: 'سجل الجلسات السابقة',
    subtitle: 'ارجع لأي جلسة منتهية في أي وقت.',
  },
  {
    file: '06-settings.png',
    source: '15. الإعدادات.png',
    headline: 'إعدادات حسب احتياجك',
    subtitle: 'الصوت، الاهتزاز، وسرعة الـ metronome.',
  },
];

function buildScreenshot({ file, source, headline, subtitle }) {
  const sourceImage = imageData(join(designDir, source));
  const html = page(
    `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<style>
  ${fontCss}
  * { box-sizing: border-box; }
  html, body { margin: 0; width: 1080px; height: 1920px; overflow: hidden; }
  .shot {
    position: relative; width: 1080px; height: 1920px;
    padding: 64px 56px 70px; overflow: hidden;
    display: flex; flex-direction: column;
    font-family: 'PlexAr', sans-serif; color: #F4F7FA;
    background:
      radial-gradient(circle at 84% 7%, rgba(48,95,130,0.55), transparent 44%),
      radial-gradient(circle at 12% 96%, rgba(198,47,59,0.16), transparent 40%),
      linear-gradient(155deg, #0E1A24 0%, #0B1620 55%, #08111A 100%);
  }
  .dots {
    position: absolute; top: 70px; left: 56px; width: 130px; height: 90px; opacity: 0.35;
    background-image: radial-gradient(rgba(169,187,203,0.55) 2px, transparent 2.5px);
    background-size: 26px 26px;
  }
  .brand { display: flex; align-items: center; gap: 14px; direction: ltr; width: fit-content; }
  .brand svg { width: 48px; height: 48px; }
  .brand .name { font-size: 34px; font-weight: 700; letter-spacing: -0.5px; line-height: 1; }
  h1 { margin: 34px 0 0; font-size: 66px; line-height: 1.25; font-weight: 700; letter-spacing: -1px; }
  p { margin: 12px 0 0; font-size: 34px; line-height: 1.5; font-weight: 400; color: #A9BBCB; }
  .phone-wrap {
    flex: 1; min-height: 0; padding-top: 26px;
    display: flex; align-items: center; justify-content: center;
  }
  .phone {
    width: 688px; height: 1489px; flex: none;
    border-radius: 64px; border: 11px solid #273F54; overflow: hidden;
    background: #0E1A24;
    box-shadow: 0 38px 90px rgba(0,0,0,0.58), 0 0 0 1px rgba(255,255,255,0.05);
  }
  .phone img { display: block; width: 100%; height: 100%; object-fit: cover; }
</style>
</head>
<body>
  <div class="shot">
    <div class="dots"></div>
    <div class="brand">
      <svg viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
        ${markDefs('shot')}${markSvg(34, 'shot')}
      </svg>
      <div class="name">CPR Doc</div>
    </div>
    <h1>${headline}</h1>
    <p>${subtitle}</p>
    <div class="phone-wrap">
      <div class="phone"><img src="${sourceImage}" alt=""></div>
    </div>
  </div>
</body>
</html>`,
    1080,
    1920,
    '#0E1A24'
  );
  renderHtml(html, 1080, 1920, join(screensDir, file));
}

for (const screenshot of screenshots) {
  buildScreenshot(screenshot);
}

rmSync(tmpDir, { recursive: true, force: true });
console.log(`done: ${renderCount} assets generated`);
