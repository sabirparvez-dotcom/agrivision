# AgriVision – AI-Powered Agricultural Drone Platform

**Scan · Detect · Decide · Treat · Monitor.** A drone scans the farm, AI finds disease, pests and water stress, a Farm
Health Map shows exactly where the problem is, and the farmer gets targeted treatment, booked by voice in
**Hindi, Bhojpuri or English**. Built for Bihar and rural India.

> *Not just a drone – a decision-support platform.*

This is a **clickable, working prototype** for a hackathon demo. Everything runs in the browser with realistic sample
data, so no real drone is needed. The live demo works **fully offline**.

---

## Run it

```bash
npm install
npm run dev            # http://localhost:5173
```

Production build (installable PWA, offline-capable):

```bash
npm run build && npm run preview   # http://localhost:4173
```

Requirements: Node 18+ (tested on Node 22).

### Tests

```bash
npm test               # 22 unit tests: health score, scan generator, spray rules, voice intent, pricing, outbreaks, i18n completeness
npx playwright install chromium   # once
npm run e2e            # 7 browser tests (builds must exist: run `npm run build` first)
```

The end-to-end tests cover:
1. The **exact demo script below**, run in Bhojpuri across all three roles.
2. The **Guided Demo** played start to finish with the network blocked.
3. A **crawl of every screen at 360 px** in English, Hindi and Bhojpuri (light and dark). It fails on JS errors,
   sideways scrolling or untranslated keys.
4. An **axe-core WCAG 2.1 AA** scan of 13 screens in both themes.

### Optional backend (FastAPI)

```bash
cd backend
python -m venv .venv && . .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --port 8000                       # API docs: http://localhost:8000/docs
pytest                                             # 4 tests
```

Then in the app: **Profile / Settings → Advanced → "Use real AI API"**, base URL `http://localhost:8000/api`. The frontend
works without the backend: mock mode is on by default.

---

## 3–5 minute demo script

Start on `http://localhost:5173`. Use **Settings → Reset demo data** before a run for a clean slate.

| # | Do | What the audience sees |
|---|---|---|
| 1 | Landing → **Watch Live Demo** → card **03 Drone + AI Simulator** | Drone flies a lawn-mower path; move **Disease sensitivity** and **Wind** and the stats and spray-safety gauge update live (show ~20 s) |
| 2 | Top bar → **Farmer** (phone frame) → choose **भोजपुरी** (tap 🔊 to hear it) → any phone, any 4-digit OTP → **Start** → 🎤 → speak *"Kalh bihane hamar khet ke jaanch karawe ke ba"* or tap the first suggested phrase → **पक्का करीं** | Live transcript → understood: scan, tomato farm, tomorrow, morning → spoken confirmation → booking ID |
| 3 | Top bar → **Drone Operator** → **Accept** the voice booking → **Plan mission** → **Start Mission** | Flight path, altitude/overlap, time and battery estimates; drone scans 0→100 %, then AI analysis (≈18 s) |
| 4 | Top bar → **Farmer** → 🔔 **Report ready** → Farm Health Map | Score **82**, healthy **78 %**, disease **7.4 %**, water stress **18 %**. Tap **Zone B** → **Early Blight, 94 %** with drone photo → **Treatment plan**: spray only **0.15 acre**, **93 % less pesticide** |
| 5 | **Check spray safety** | Wind, rain (6 h), temperature, humidity → **Safe/Caution/Unsafe** gauge with reasons and best window → **Book precision spray** |
| 6 | Top bar → **FPO / Admin** | KPIs, Bihar district map, **"Late Blight cases rising in 5 farms near Bihar Sharif"** → **Send SMS alert** → **Export report (PDF)** |
| 7 | **Farmer → History** → **Run follow-up scan** | "Treatment worked: disease area down from 7.4 % to 2.1 %"; health score trend goes up |

**Short on time?** Press **Guided Demo** (Live Demo page or landing page). It plays steps 2–7 automatically with
captions in the chosen language, offline, in about 75 seconds. Pause, skip or exit from the caption bar.

---

## What's inside

| Area | Highlights |
|---|---|
| **Landing** | Hero with a drone scan line revealing the health overlay on a real aerial photo; animated problem counters (221 Mt, 4–8 %, 8.8–17.6 Mt); how it works; features; why AgriVision; pricing (sample) incl. "Coming soon: B2B insights"; vision footer |
| **Farmer app** (mobile, PWA) | Onboarding (language cards read aloud → phone + mock OTP → name/village) · Home (health ring, weather + spray chip, Book Drone / Speak, alerts) · My Farms + **Add Farm** (draw boundary with Leaflet.draw, or pin + acres; crop; sowing date) · **Booking stepper** (farm → service → date/slot → price → UPI-style or pay-at-visit) · **Voice booking** · **Live tracking** (timeline + drone on the map) · **Farm Health Map** (layers, opacity, before/after slider, zone bottom sheet with photo + action) · Detections · Treatment plan (organic first, sample doses, savings vs blanket spraying) · Spray Safety · History & Trends · Profile & Settings |
| **Operator** (tablet/desktop) | Job queue (accept, reschedule) · Mission planner (lawn-mower path, altitude, overlap, time, battery, Start Mission) · Upload & Analyse (drag-and-drop real images, per-image results) · Spray mission (only red zones, tank volume vs full field) · Fleet |
| **FPO / Admin** (desktop) | KPI cards · district map coloured by health · scans per week, top problems by crop, score distribution, revenue by plan · outbreak alerts with SMS/WhatsApp (mock) · bulk booking (CSV or multi-select → one-day drone route with FPO discount) · editable rates · PDF export |
| **Live Demo** | 01 AI Crop Health Map (Run Scan reveals the grid cell by cell) · 02 AI Drone Detection (animated boxes, labels, confidence) · 03 Drone + AI Simulator · **Guided Demo** |

**Every number is explained.** Tap any health ring or zone. A voice button sits on every farmer screen, and every
action uses an icon, colour and short text. The UI covers loading, empty, error and offline states, comes in
dark/light themes, and has a large-text option.

---

## How the logic works (spec §8)

- **Health score** = `round(100 − disease% × 1.5 − pest% × 1.2 − water% × 0.4)`, clamped 0–100;
  ≥ 80 Healthy, 60–79 Needs attention, < 60 Critical. Percentages come from the scan's own grid cells.
- **Scan generator** (`src/services/ai/scanGenerator.ts`): the farm boundary is split into a **40 × 25 grid**, and
  organic patches of disease, water stress and pests are grown from a seed. Zones are clusters labelled by farm
  quadrant (A = NW, B = NE, C = SW, D = SE). A cell can be both diseased and water-stressed, which is why the
  deck's 78 % + 7.4 % + 18 % adds up to more than 100. The demo farm's canonical scan reproduces the deck exactly
  (unit-tested over 60 seeds).
- **Mock AI** (`src/services/ai/analyzer.ts`): `analyzeImages(images) → DetectionResult[]`. It returns 0–3
  detections per image, chosen by crop (tomato → early/late blight, leaf curl, fruit borer; potato → late/early
  blight; brinjal → shoot & fruit borer; okra → yellow vein mosaic; cauliflower → black rot, diamondback moth).
  Confidence is 0.78–0.97, severity comes from the affected area, and there is a 2–4 s analysing delay with progress.
- **Spray safety** (`src/services/weather/safety.ts`): **Unsafe** if rain ≥ 50 % in 6 h, wind > 15 km/h or temp
  > 35 °C. **Caution** if wind 10–15 km/h, rain 30–49 %, temp 30–35 °C or humidity < 40 %. Otherwise **Safe**.
  The best window prefers 5–9 h and 16–19 h. All thresholds are editable in Settings.
- **Pricing**: acres × rate per service with an FPO bulk discount. Sample rates are editable in Admin → Settings & rates.
- **Savings**: `(field area − treated area) / field area × 100 %`.
- **Outbreaks**: ≥ 3 farms whose latest scan (last 14 days) shows the same disease, linked by ≤ 20 km hops, named
  after the nearest district town.

## Where to plug in real services

| Replace | File | How |
|---|---|---|
| **AI model** | `backend/main.py` → `analyze_image()` (or `getAnalyzer()` in `src/services/ai/analyzer.ts`) | Keep the `DetectionResult` contract: `{imageId, detections:[{bbox:[x,y,w,h] 0–1, problem, confidence, severity}], healthy}` |
| **Weather** | `src/services/weather/index.ts` → `fetchWeather()` | Uses Open-Meteo (free, no key); falls back to `mockWeather()` when offline |
| **Voice (ASR/TTS)** | `src/services/voice/speech.ts` → `BhashiniAdapter` | Browsers have no Bhojpuri model, so Bhojpuri uses Hindi recognition (`hi-IN`) plus the Bhojpuri/Hindi/English keyword dictionary in `src/services/voice/intent.ts`. Implement `SpeechAdapter` for Bhashini to get native Bhojpuri ASR |
| **Maps** | `src/components/maps.tsx` | Esri World Imagery tiles; the map falls back to a drawn field texture when tiles cannot load |

## Project layout

```
src/
  features/landing · farmer · operator · admin · demo     screens per role
  services/ai · weather · voice · pricing.ts               typed, swappable services
  components/ui.tsx · viz.tsx · maps.tsx · Shell.tsx       design system: buttons, sheets, toasts, health ring, gauges, maps
  data/seed.ts · droneImages.json                          12 farmers, 20 farms, 40 scans, 3 drones, 2 operators
  i18n/en.json · hi.json · bho.json                        generated – edit scripts/i18n/*.mjs, then `npm run i18n`
scripts/gen-drone-images.py                                regenerates the simulated drone captures
backend/                                                   optional FastAPI service
e2e/                                                       Playwright tests
```

Translations: all **629 UI strings** live in `scripts/i18n/*.mjs` as `[English, हिन्दी, भोजपुरी]`. The generator
refuses to write the files if any language is missing a key or a `{{placeholder}}`, and a unit test checks that every
key used in the code exists.

## Honest notes and deviations

- **Sample data only.** Names, farms and prices are illustrative. Treatment doses are **samples**, and the app tells
  farmers to confirm them with the local agri officer / KVK.
- **Drone close-ups are simulated** images generated by `scripts/gen-drone-images.py`, labelled "Simulated drone image"
  in the app. The lesion positions are recorded so the AI boxes line up. PlantVillage photos were not used (licence
  and no network access during the build). Field and drone photos on the landing page come from the team's pitch deck.
- **Components**: written in the shadcn/ui style (Tailwind + accessible primitives), but hand-built rather than
  generated with the shadcn CLI or Radix.
- **Colours**: the spec's colours are used for all fills. In light mode the primary is one step darker (`#047857`),
  and text uses darker "ink" tones, because the spec's light colours fail WCAG AA contrast (white on `#059669` is
  3.8 : 1). Dark mode uses the spec exactly. axe-core reports zero WCAG 2.1 AA violations on 13 screens in both
  themes. Map tiles and chart internals were excluded from that scan.
- **PDF export is in English.** jsPDF's built-in fonts cannot shape Devanagari correctly.
- **Not verified in the build environment:**
  - Live satellite tiles and Open-Meteo were blocked by the sandbox network. The offline fallbacks were tested;
    the live calls are standard and should work on a normal connection.
  - Speaking into a real microphone cannot be tested headlessly. Voice booking was tested through suggested phrases,
    typed input and unit tests of the intent parser in all three languages.
  - The < 2.5 s first-load target on 4G was not measured. Pages and heavy libraries (maps, charts, PDF) are
    lazy-loaded.
- **Hindi and Bhojpuri** text was written by the developer and has not been reviewed by a native speaker.

*Vision: a multilingual AI agriculture assistant for every farmer.*
