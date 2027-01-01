# Google Play store listing — CPR Doc

Copy for the Play Console listing. Replace bracketed placeholders before
publishing. Values in the app come from `docs/CLINICAL_RULES.md` and
`src/clinical/protocol.ts`; until the clinical review is signed, do not describe
the app as approved for clinical use.

## App name (max 30 characters)

CPR Doc

## Short description (max 80 characters)

توقيت وتسجيل الإنعاش للبالغين: عدادات، تذكيرات، وتقرير PDF.

## Full description (max 4000 characters)

CPR Doc أداة عربية بسيطة تساعد فريق الإنعاش على توقيت وتسجيل خطوات إنعاش القلب للبالغين، من غير إنترنت ومن غير حسابات.

الفكرة إن المسؤول عن التسجيل مش محتاج يفضل يبص على الساعة أو يفتكر الأرقام. التطبيق بيعرض العدادات المهمة في شاشة واحدة، وكل ضغطة بتتسجل بوقتها فورًا على الجهاز.

أهم المميزات:

• بدء جلسة بضغطة واحدة: العداد الكلي بيبدأ فورًا، والجلسة بتفضل موجودة لو التطبيق اتقفل أو الجهاز اتعمل له إعادة تشغيل.

• عداد دورة 2 دقيقة: تنبيه صوتي واهتزاز وشاشة عند موعد فحص الـ rhythm وتبديل الـ compressor، مع إمكانية تسجيل Rhythm أو ROSC.

• تذكير الأدرينالين: وقت آخر جرعة، نافذة 3–5 دقايق، وتنبيه متكرر بعد انتهاء النافذة حسب إعداداتك.

• تسجيل Shock مع الطاقة (اختياري)، Antiarrhythmic (Amiodarone أو Lidocaine)، Airway (ETT أو Supraglottic) مع ETCO2 اختياري، ومراجعة الأسباب القابلة للعلاج Hs و Ts.

• Metronome داخلي بمعدل 100–120 في الدقيقة، مع إمكانية كتم الصوت.

• تراجع عن آخر إجراء (الحدث القديم بيفضل محفوظ للتتبع، لكنه مستبعد من التقرير).

• تقرير كامل للجلسة: المدة، النتيجة، العدد، والخط الزمني، مع تصدير PDF ومشاركته.

• سجل بالجلسات السابقة، وإعدادات للصوت والاهتزاز ونمط الـ compressions.

• واجهة عربية RTL، تصميم داكن مناسب للإضاءة المنخفضة، وأزرار كبيرة سهلة الاستخدام بيد واحدة.

الخصوصية:

• التطبيق يعمل أوفلاين بالكامل ولا يرسل أي بيانات لأي سيرفر.
• لا توجد حسابات، إعلانات، تحليلات، أو تتبع.
• لا يتم تسجيل أي بيانات تعريفية للمريض؛ فقط أحداث الجلسة وأوقاتها على جهازك.

تنبيه مهم:

• CPR Doc أداة توقيت وتسجيل مساعدة فقط، للتذكير والتوثيق، وليس جهازًا طبيًا ولا بديلًا عن قرار الـ team leader أو بروتوكول المستشفى.
• مخصص للبالغين فقط.
• التطبيق لا يقرأ تخطيط القلب ولا يحلل الـ rhythm ولا يحسب جرعات الأدوية.
• المحتوى الطبي يحتاج مراجعة طبية وموافقة المستشفى قبل الاستخدام السريري.

## Suggested search terms (for description wording, not a Play field)

CPR, ACLS, إنعاش قلبي, توقيت الإنعاش, تذكير الأدرينالين, عدّاد ضغطات, تقرير إنعاش, تجميع أطقم الإنعاش (use only terms that accurately describe the app).

## Release notes (version 1.0.0)

أول إصدار من CPR Doc: عدادات الإنعاش، تسجيل الأحداث، التذكيرات، تقرير PDF، السجل، والإعدادات.

## Assets ready to upload

| Play Console slot | File |
|---|---|
| App icon (512×512) | `store/graphics/play-icon-512.png` |
| Feature graphic (1024×500) | `store/graphics/feature-graphic-1024x500.png` |
| Phone screenshots | `store/graphics/screenshots/01-start.png`, `02-live.png`, `03-shock.png`, `04-report.png`, `05-history.png`, `06-settings.png` |
| Privacy policy HTML | `store/privacy-policy.html` (host it on a public URL and put the URL in Play Console) |

Screenshots are 1080×1920 PNG (9:16), no transparency. They are store
mockups built from the app's actual copy and color tokens; re-check them after
any visual change. The screens inside them come from the `design/` mockups, so
regenerate after UI changes with `node scripts/generate-store-assets.mjs`.

## EAS profiles (for the owner)

- `development` — dev client APK for testing on a phone (`npx eas-cli build -p android --profile development`).
- `preview` — standalone APK for the mannequin drills (`--profile preview`).
- `production` — Play Store AAB, remote auto-incremented version code (`--profile production`).
- `submit` — uploads the production AAB to the Play Console closed-testing
  (`alpha`) track as a draft (`npx eas-cli submit -p android --profile production`).
  Change the track/release status in `eas.json` if the Play Console uses a
  different closed-testing track.

## Play Console forms (suggested answers)

- **Data safety:** No data collected, no data shared. The app stores session
  events locally on the device only and has no network requests, accounts or
  analytics. Users can delete finished sessions in the app or clear app data.
- **Ads:** No ads.
- **In-app purchases:** No.
- **Content rating:** Medical/health app, adult audience (18+); no violence,
  gambling, or user-generated content. Complete the questionnaire and follow
  Play Console's current medical-app guidance.
- **Target audience:** Adults (18+), healthcare professionals and trainees.
- **Permissions to explain:** Notifications (local session alerts), vibration,
  audio playback for alert/metronome sounds, keep screen awake during a
  session. No camera, microphone, location or contacts.
- **Privacy policy URL:** [paste the public URL where `store/privacy-policy.html` is hosted]
- **Developer contact email / website:** [fill in Play Console before release]

## Remaining owner actions before publishing

1. Have a qualified clinical reviewer sign `docs/CLINICAL_REVIEW.md` and
   `docs/CLINICAL_RULES.md`; update `protocol.ts` review status only after sign-off.
2. Run the mannequin drills and fix/retest problems in `docs/DRILLS.md`.
3. Host `store/privacy-policy.html` on a public HTTPS URL.
4. Fill in the Play Console contact email, upload the assets above, run a closed
   test, then roll out to production.
