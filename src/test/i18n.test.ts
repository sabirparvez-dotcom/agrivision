import en from '@/i18n/en.json';
import hi from '@/i18n/hi.json';
import bho from '@/i18n/bho.json';
import { CROPS, CROP_PROBLEMS } from '@/services/ai/catalog';
import { STEPS } from '@/features/demo/guided';

type Tree = { [k: string]: string | Tree };
const flat = (o: Tree, p = ''): [string, string][] => Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [[p + k, v] as [string, string]] : flat(v, `${p}${k}.`)));
const E = new Map(flat(en as Tree)), H = new Map(flat(hi as Tree)), B = new Map(flat(bho as Tree));

describe('translations', () => {
  it('Hindi and Bhojpuri have every English key, non-empty', () => {
    for (const k of E.keys()) {
      expect(H.get(k), `hi:${k}`).toBeTruthy();
      expect(B.get(k), `bho:${k}`).toBeTruthy();
    }
    expect(H.size).toBe(E.size);
    expect(B.size).toBe(E.size);
  });

  it('every static key used in the source exists', () => {
    const files = import.meta.glob('../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    const missing: string[] = [];
    for (const [f, src] of Object.entries(files)) {
      if (f.includes('/test/')) continue;
      for (const m of src.matchAll(/\bt\(\s*'([\w.-]+)'/g)) if (!E.has(m[1])) missing.push(`${m[1]} (${f})`);
      for (const m of src.matchAll(/key: '([\w.]+)'/g)) if (!E.has(m[1])) missing.push(`${m[1]} (${f})`);
      for (const m of src.matchAll(/notify\([^,]+, '([\w.]+)'/g)) if (!E.has(m[1])) missing.push(`${m[1]} (${f})`);
    }
    expect(missing).toEqual([]);
  });

  it('every dynamic key family is complete', () => {
    const problems = new Set(Object.values(CROP_PROBLEMS).flat().concat(['water_stress', 'nitrogen_deficiency']));
    const need = [
      ...CROPS.map((c) => `crop.${c}`),
      ...[...problems].flatMap((p) => [`problem.${p}`, `problemDesc.${p}`, `treat.${p}.what`, `treatOrg.${p}`]),
      ...STEPS.map((s) => `guided.step.${s.id}`),
      ...['booked', 'assigned', 'en_route', 'scanning', 'analysing', 'report_ready', 'spraying', 'completed', 'cancelled'].map((s) => `status.${s}`),
      ...['scan', 'scan_treat', 'spray'].flatMap((s) => [`service.${s}`, `service.${s}Desc`]),
      ...['morning', 'afternoon', 'evening'].map((s) => `slot.${s}`),
      ...['today', 'tomorrow', 'day_after'].map((s) => `when.${s}`),
      ...['healthy', 'disease', 'water', 'pest'].map((s) => `zone.${s}`),
      ...['low', 'medium', 'high'].map((s) => `sev.${s}`),
      ...['safe', 'caution', 'unsafe'].map((s) => `safety.level.${s}`),
      ...['healthy', 'attention', 'critical'].map((s) => `health.label.${s}`),
      ...['available', 'in_mission', 'charging', 'maintenance'].map((s) => `drone.${s}`),
      ...['voice', 'app', 'fpo'].map((s) => `via.${s}`),
      ...['unsupported', 'not-allowed', 'network', 'generic'].map((s) => `voice.err.${s}`),
      ...['farmer', 'operator', 'admin'].map((s) => `roles.${s}`),
      ...['sms', 'whatsapp'].map((s) => `admin.${s}`),
      ...['unsafeRain', 'unsafeWind', 'unsafeTemp', 'cautionRain', 'cautionWind', 'cautionTemp', 'cautionHumidity'].map((s) => `thr.${s}`),
      ...['map', 'detect', 'sim'].flatMap((s) => [`demo.card.${s}`, `demo.card.${s}Desc`]),
      ...['scan', 'detect', 'decide', 'treat', 'monitor'].map((s) => `landing.tag.${s}`),
      ...['book', 'scan', 'analyse', 'detect', 'treat', 'track'].flatMap((s) => [`landing.how.${s}`, `landing.how.${s}Desc`]),
      ...['scan', 'ai', 'water', 'precision', 'voice', 'safety'].flatMap((s) => [`landing.features.${s}`, `landing.features.${s}Desc`]),
      ...['payPerScan', 'subscription', 'fpo', 'spray'].flatMap((s) => [`landing.plans.${s}`, `landing.plans.${s}Desc`]),
      ...['p1', 'p2', 'p3', 'p4', 'p5'].map((s) => `landing.why.${s}`),
      ...['safety.r.rainHigh', 'safety.r.rainSome', 'safety.r.windHigh', 'safety.r.windSome', 'safety.r.tempHigh', 'safety.r.tempSome', 'safety.r.humidityLow', 'safety.r.allGood'],
    ];
    expect(need.filter((k) => !E.has(k))).toEqual([]);
  });

  it('keeps the spec wording', () => {
    expect(E.get('landing.position')).toBe('Not just a drone – a decision-support platform.');
    expect(E.get('landing.vision')).toContain('A multilingual AI agriculture assistant for every farmer'.slice(2));
    expect(E.get('treat.sample')).toBe('Sample – confirm with local agri officer / KVK');
    expect(B.get('slot.morning')).toBe('बिहाने');
  });
});
