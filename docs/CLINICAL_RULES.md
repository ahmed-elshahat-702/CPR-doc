# Clinical rules — adult cardiac arrest

Source: American Heart Association, 2025 Adult Cardiac Arrest Algorithm.
<https://cpr.heart.org/-/media/CPR-Files/CPR-Guidelines-Files/2025-Algorithms/Algorithm-ACLS-CA-250527.pdf>

**Review status: NOT REVIEWED.** Reviewer name: .................... Date: ............
Hospital protocol differences: ..................................................

## Values

- Compressions 100–120/min, depth at least 5 cm, full recoil.
- Change compressor every 2 minutes or sooner if tired. Rhythm check every 2 minutes.
- No advanced airway: 30:2. Advanced airway: continuous compressions, 1 breath every 6 s.
- Epinephrine 1 mg IV/IO every 3–5 min.
- Amiodarone IV/IO: 300 mg, then 150 mg. OR lidocaine: 1–1.5 mg/kg, then 0.5–0.75 mg/kg.
- Shock, biphasic: manufacturer recommendation (e.g. 120–200 J), maximum if unknown; later doses equal or higher. Monophasic: 360 J.
- Capnography: if ETCO2 is low or falling, reassess CPR quality.

## Reminder logic

| Situation                                      | App shows                                    |
| ---------------------------------------------- | -------------------------------------------- |
| First rhythm Asystole/PEA                      | "Adrenaline as soon as possible" immediately |
| VF/pVT, fewer than 2 shocks, no adrenaline yet | No adrenaline reminder                       |
| VF/pVT, 2 shocks logged, no adrenaline yet     | "Adrenaline due"                             |
| 0:00–2:59 after a dose                         | Neutral elapsed time                         |
| 3:00–5:00 after a dose                         | Amber "window open" plus one alert           |
| After 5:00                                     | Red "overdue", repeated alert                |
| VF/pVT and 3 or more shocks                    | "Consider amiodarone or lidocaine"           |

The 3:00 / 5:00 alert styling is a product choice built on the 3–5 minute interval; the reviewer must approve it.
The app never blocks logging an action, even if it falls outside these rules.

## Reversible causes

Hypovolemia, Hypoxia, Hydrogen ion (acidosis), Hypo/hyperkalemia, Hypothermia,
Tension pneumothorax, Tamponade (cardiac), Toxins, Thrombosis (pulmonary), Thrombosis (coronary).
