import { buildSeed, DEMO_FARM_ID } from '@/data/seed';
import { healthScore, healthLabel, savingsPct, treatedShare } from '@/services/ai/health';
import { DEMO_PROFILE, DEMO_FOLLOWUP_PROFILE, generateScan } from '@/services/ai/scanGenerator';
import { analyzeOne, sampleInputs } from '@/services/ai/analyzer';
import { evaluateSpray, bestWindow } from '@/services/weather/safety';
import { mockWeather } from '@/services/weather';
import { parseIntent, SUGGESTED } from '@/services/voice/intent';
import { priceFor, DEFAULT_RATES } from '@/services/pricing';
import { polygonAcres, lawnmowerPath } from '@/lib/geo';

const seed = buildSeed(new Date('2026-12-13T09:00:00+05:30'));
const demoFarm = seed.farms.find((f) => f.id === DEMO_FARM_ID)!;

describe('health score (spec §8)', () => {
  it('matches the formula and labels', () => {
    expect(healthScore(7.4, 0, 18)).toBe(82);
    expect(healthLabel(82)).toBe('healthy');
    expect(healthLabel(70)).toBe('attention');
    expect(healthLabel(59)).toBe('critical');
    expect(healthScore(80, 0, 0)).toBe(0);
  });
});

describe('demo farm scan', () => {
  const scan = generateScan(demoFarm, DEMO_PROFILE, { seed: 14 });
  it('gives the pitch-deck numbers from its own cells', () => {
    expect(scan.summary).toEqual({ healthyPct: 78, diseasePct: 7.4, waterStressPct: 18, pestPct: 0 });
    expect(scan.healthScore).toBe(82);
  });
  it('puts Early Blight in Zone B (94%) and water stress in Zone D', () => {
    const d = scan.zones.find((z) => z.type === 'disease')!;
    const w = scan.zones.find((z) => z.type === 'water')!;
    expect(d.label).toBe('B');
    expect(d.problem).toBe('early_blight');
    expect(d.confidence).toBe(0.94);
    expect(w.label).toBe('D');
    expect(d.detectionIds.length).toBeGreaterThan(0);
  });
  it('treats only ~0.15 acre → ~92% less pesticide than blanket spraying', () => {
    const treated = treatedShare(scan.grid, scan.cells) * demoFarm.areaAcres;
    expect(treated).toBeCloseTo(0.148, 2);
    expect(Math.round(savingsPct(demoFarm.areaAcres, treated))).toBe(93);
  });
  it('follow-up after treatment shows disease down to 2.1%', () => {
    const f = generateScan(demoFarm, DEMO_FOLLOWUP_PROFILE, { seed: 3 });
    expect(f.summary.diseasePct).toBe(2.1);
    expect(f.healthScore).toBeGreaterThan(82);
  });
});

describe('seed data (spec §6)', () => {
  it('has the required counts', () => {
    expect(seed.farmers).toHaveLength(12);
    expect(seed.farms).toHaveLength(20);
    expect(seed.scans).toHaveLength(40);
    expect(seed.drones).toHaveLength(3);
    expect(seed.operators).toHaveLength(2);
    expect(new Set(seed.farmers.map((f) => f.district)).size).toBe(6);
  });
  it('demo farm is 2.0 acre tomato in Rahui, Nalanda with latest score 82', () => {
    expect(demoFarm.crop).toBe('tomato');
    expect(polygonAcres(demoFarm.boundary)).toBeCloseTo(2.0, 1);
    const last = seed.scans.find((s) => s.id === demoFarm.lastScanId)!;
    expect(last.healthScore).toBe(82);
  });
  it('every farm is 0.5–5 acres', () => {
    seed.farms.forEach((f) => expect(f.areaAcres >= 0.5 && f.areaAcres <= 5).toBe(true));
  });
});

describe('spray safety (spec §8)', () => {
  it('applies the thresholds', () => {
    expect(evaluateSpray({ windKmh: 6, rainProb6h: 10, tempC: 26, humidity: 60 }).level).toBe('safe');
    expect(evaluateSpray({ windKmh: 12, rainProb6h: 10, tempC: 26, humidity: 60 }).level).toBe('caution');
    expect(evaluateSpray({ windKmh: 6, rainProb6h: 35, tempC: 26, humidity: 60 }).level).toBe('caution');
    expect(evaluateSpray({ windKmh: 6, rainProb6h: 10, tempC: 26, humidity: 35 }).level).toBe('caution');
    expect(evaluateSpray({ windKmh: 16, rainProb6h: 10, tempC: 26, humidity: 60 }).level).toBe('unsafe');
    expect(evaluateSpray({ windKmh: 6, rainProb6h: 50, tempC: 26, humidity: 60 }).level).toBe('unsafe');
    expect(evaluateSpray({ windKmh: 6, rainProb6h: 10, tempC: 36, humidity: 60 }).level).toBe('unsafe');
  });
  it('finds a morning/evening window', () => {
    const w = mockWeather('safe', new Date('2026-12-13T12:00:00'));
    const win = bestWindow(w.hours, undefined, new Date('2026-12-13T12:00:00'))!;
    const h = new Date(win.start).getHours();
    expect((h >= 5 && h <= 9) || (h >= 16 && h <= 19)).toBe(true);
  });
});

describe('voice intent (en / hi / bho)', () => {
  const farms = seed.farms.filter((f) => f.farmerId === 'FR-01');
  it('understands the spec phrases', () => {
    const hi = parseIntent('Kal subah mere tamatar ke khet ka scan karna hai', 'hi', farms);
    expect(hi).toMatchObject({ intent: 'book', service: 'scan', crop: 'tomato', farmId: DEMO_FARM_ID, when: 'tomorrow', slot: 'morning' });
    const bho = parseIntent('Kalh bihane hamar khet ke jaanch karawe ke ba', 'bho', farms);
    expect(bho).toMatchObject({ intent: 'book', service: 'scan', when: 'tomorrow', slot: 'morning' });
  });
  it('understands every suggested phrase', () => {
    (['en', 'hi', 'bho'] as const).forEach((l) => {
      const [scan, spray, health] = SUGGESTED[l].map((p) => parseIntent(p, l, farms));
      expect(scan).toMatchObject({ intent: 'book', service: 'scan', crop: 'tomato', when: 'tomorrow', slot: 'morning' });
      expect(spray).toMatchObject({ intent: 'book', service: 'spray', crop: 'potato', when: 'today', slot: 'evening' });
      expect(health.intent).toBe('health');
    });
  });
  it('returns unknown for unrelated speech', () => {
    expect(parseIntent('namaste bhai', 'hi', farms).intent).toBe('unknown');
  });
});

describe('pricing, analyser, flight path', () => {
  it('prices per acre with FPO discount', () => {
    expect(priceFor(2, 'scan', DEFAULT_RATES).total).toBe(800);
    expect(priceFor(2, 'scan', DEFAULT_RATES, 5)).toEqual({ base: 800, discount: 120, total: 680 });
  });
  it('analyser returns labelled detections for samples, 0–3 for uploads', () => {
    const res = sampleInputs('tomato').map(analyzeOne);
    expect(res.some((r) => r.detections.some((d) => d.problem === 'early_blight'))).toBe(true);
    res.flatMap((r) => r.detections).forEach((d) => expect(d.confidence >= 0.78 && d.confidence <= 0.97).toBe(true));
    const up = analyzeOne({ id: 'x', url: 'blob:x', name: 'IMG_0042.JPG', crop: 'okra' });
    expect(up.detections.length).toBeLessThanOrEqual(3);
  });
  it('plans a lawn-mower path', () => {
    const p = lawnmowerPath(demoFarm.boundary, 30, 70);
    expect(p.tracks).toBeGreaterThan(5);
    expect(p.minutes).toBeGreaterThan(2);
  });
});

describe('scan generator is exact for any seed', () => {
  it('always hits the requested percentages (no silent shortfall)', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const s = generateScan(demoFarm, DEMO_PROFILE, { seed });
      expect(s.summary).toEqual({ healthyPct: 78, diseasePct: 7.4, waterStressPct: 18, pestPct: 0 });
      expect(s.healthScore).toBe(82);
      expect(s.zones.find((z) => z.type === 'disease')!.label).toBe('B');
      expect(s.zones.find((z) => z.type === 'water')!.label).toBe('D');
    }
  });
});

describe('FPO outbreak detection', () => {
  it('finds the Late Blight cluster of 5 farms near Bihar Sharif', async () => {
    const { outbreaks } = await import('@/features/admin/analytics');
    const o = outbreaks(seed.farmers, seed.farms, seed.scans, new Date('2026-12-13T09:00:00+05:30'));
    const lb = o.find((x) => x.problem === 'late_blight')!;
    expect(lb.farms).toHaveLength(5);
    expect(lb.near).toBe('Bihar Sharif');
  });
});
