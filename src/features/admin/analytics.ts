import type { Booking, Farm, Farmer, Problem, Scan } from '@/types';
import { centroid, distanceKm } from '@/lib/geo';
import { treatedShare } from '@/services/ai/health';
import type { LngLat } from '@/types';

export const TOWNS: { name: string; at: LngLat }[] = [
  { name: 'Bihar Sharif', at: [85.523, 25.197] }, { name: 'Patna', at: [85.137, 25.594] }, { name: 'Hajipur', at: [85.217, 25.686] },
  { name: 'Muzaffarpur', at: [85.39, 26.12] }, { name: 'Arrah', at: [84.663, 25.556] }, { name: 'Samastipur', at: [85.781, 25.863] },
];
const latest = (scans: Scan[], farmId: string) => scans.filter((s) => s.farmId === farmId).sort((a, b) => b.completedAt.localeCompare(a.completedAt))[0];

export function kpis(farmers: Farmer[], farms: Farm[], scans: Scan[], bookings: Booking[], now = new Date()) {
  const covered = new Set(scans.map((s) => farms.find((f) => f.id === s.farmId)?.farmerId)).size;
  const acresScanned = scans.reduce((a, s) => a + (farms.find((f) => f.id === s.farmId)?.areaAcres ?? 0), 0);
  const lat = farms.map((f) => latest(scans, f.id)).filter(Boolean) as Scan[];
  const avg = lat.reduce((a, s) => a + s.healthScore, 0) / Math.max(1, lat.length);
  const diseaseAcres = lat.reduce((a, s) => a + ((s.summary.diseasePct + s.summary.pestPct) / 100) * (farms.find((f) => f.id === s.farmId)?.areaAcres ?? 0), 0);
  // pesticide saved: every scan with problems is assumed treated precisely (10 L/acre blanket vs treated area only)
  const saved = scans.reduce((a, s) => {
    const f = farms.find((x) => x.id === s.farmId);
    const share = treatedShare(s.grid, s.cells);
    return share > 0 && f ? a + (1 - share) * f.areaAcres * 10 : a;
  }, 0);
  const month = now.toISOString().slice(0, 7);
  const revenue = bookings.filter((b) => b.date.startsWith(month) && b.status !== 'cancelled').reduce((a, b) => a + b.price, 0);
  return { farmers: farmers.length, covered, acresScanned, avg, diseaseAcres, saved, revenue };
}

export function weeklyScans(scans: Scan[], now = new Date(), weeks = 12) {
  return Array.from({ length: weeks }, (_, i) => {
    const end = new Date(now.getTime() - (weeks - 1 - i) * 7 * 86400000);
    const start = new Date(end.getTime() - 7 * 86400000);
    return { week: end.toISOString().slice(5, 10), scans: scans.filter((s) => new Date(s.completedAt) > start && new Date(s.completedAt) <= end).length };
  });
}
export function topDiseases(scans: Scan[]) {
  const m = new Map<string, number>();
  scans.forEach((s) => s.zones.filter((z) => z.type === 'disease' || z.type === 'pest').forEach((z) => {
    const k = `${z.problem}|${s.detections[0]?.crop ?? ''}`;
    m.set(k, (m.get(k) ?? 0) + 1);
  }));
  return [...m.entries()].map(([k, n]) => { const [problem, crop] = k.split('|'); return { problem: problem as Problem, crop, n }; }).sort((a, b) => b.n - a.n).slice(0, 6);
}
export function scoreDistribution(farms: Farm[], scans: Scan[]) {
  const bands = [{ band: '<60', min: 0, max: 59 }, { band: '60–69', min: 60, max: 69 }, { band: '70–79', min: 70, max: 79 }, { band: '80–89', min: 80, max: 89 }, { band: '90+', min: 90, max: 100 }];
  const lat = farms.map((f) => latest(scans, f.id)).filter(Boolean) as Scan[];
  return bands.map((b) => ({ band: b.band, farms: lat.filter((s) => s.healthScore >= b.min && s.healthScore <= b.max).length }));
}
export function revenueByPlan(bookings: Booking[]) {
  const by = { scan: 0, scan_treat: 0, spray: 0, fpo: 0 };
  bookings.filter((b) => b.status !== 'cancelled').forEach((b) => { if (b.createdVia === 'fpo') by.fpo += b.price; else by[b.service] += b.price; });
  return by;
}

export interface Outbreak { key: string; problem: Problem; farms: { farm: Farm; farmer: Farmer; scan: Scan }[]; near: string; district: string; radiusKm: number }
/** Disease clusters: ≥3 farms whose latest scan (last 14 days) shows the same disease, linked by ≤20 km hops. */
export function outbreaks(farmers: Farmer[], farms: Farm[], scans: Scan[], now = new Date()): Outbreak[] {
  const recent = farms.map((f) => ({ f, s: latest(scans, f.id) })).filter((x) => x.s && now.getTime() - new Date(x.s.completedAt).getTime() < 14 * 86400000);
  const byProblem = new Map<Problem, typeof recent>();
  recent.forEach((x) => x.s!.zones.filter((z) => z.type === 'disease').forEach((z) => byProblem.set(z.problem!, [...(byProblem.get(z.problem!) ?? []), x])));
  const out: Outbreak[] = [];
  byProblem.forEach((list, problem) => {
    const used = new Set<string>();
    list.forEach((seed) => {
      if (used.has(seed.f.id)) return;
      // single-linkage: a farm joins the cluster if it is within 20 km of any farm already in it
      const group = [seed];
      for (let grew = true; grew; ) {
        grew = false;
        for (const x of list) {
          if (used.has(x.f.id) || group.includes(x)) continue;
          if (group.some((g) => distanceKm(centroid(g.f.boundary), centroid(x.f.boundary)) <= 20)) { group.push(x); grew = true; }
        }
      }
      if (group.length < 3) return;
      group.forEach((g) => used.add(g.f.id));
      const mid: LngLat = [group.reduce((a, g) => a + centroid(g.f.boundary)[0], 0) / group.length, group.reduce((a, g) => a + centroid(g.f.boundary)[1], 0) / group.length];
      const near = [...TOWNS].sort((a, b) => distanceKm(mid, a.at) - distanceKm(mid, b.at))[0].name;
      const fs = group.map((g) => ({ farm: g.f, farmer: farmers.find((x) => x.id === g.f.farmerId)!, scan: g.s! }));
      out.push({ key: `${problem}-${near}`, problem, farms: fs, near, district: fs[0].farmer.district, radiusKm: Math.max(...group.map((g) => distanceKm(mid, centroid(g.f.boundary)))) });
    });
  });
  return out.sort((a, b) => b.farms.length - a.farms.length);
}

/** Nearest-neighbour route for one drone day, starting from the first farm. */
export function planRoute(farms: Farm[]) {
  if (!farms.length) return { order: [] as Farm[], km: 0, hours: 0 };
  const left = [...farms];
  const order = [left.shift()!];
  let km = 0;
  while (left.length) {
    const cur = centroid(order[order.length - 1].boundary);
    left.sort((a, b) => distanceKm(cur, centroid(a.boundary)) - distanceKm(cur, centroid(b.boundary)));
    km += distanceKm(cur, centroid(left[0].boundary));
    order.push(left.shift()!);
  }
  const flyMin = order.reduce((a, f) => a + 6 + f.areaAcres * 5, 0); // setup + ~5 min/acre
  return { order, km, hours: (flyMin + (km / 30) * 60) / 60 };
}

/** Parse a CSV with a header containing `phone` or `farm_id`. Returns matched farms and unmatched rows. */
export function parseCsv(text: string, farmers: Farmer[], farms: Farm[]) {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return { matched: [] as Farm[], unmatched: [] as string[] };
  const head = lines[0].toLowerCase().split(',').map((h) => h.trim());
  const pi = head.indexOf('phone'), fi = head.indexOf('farm_id');
  const matched: Farm[] = [], unmatched: string[] = [];
  lines.slice(1).forEach((l) => {
    const cols = l.split(',').map((c) => c.trim());
    const byFarm = fi >= 0 ? farms.find((f) => f.id === cols[fi]) : undefined;
    const fr = pi >= 0 ? farmers.find((f) => f.phone === cols[pi].replace(/\D/g, '').slice(-10)) : undefined;
    const list = byFarm ? [byFarm] : fr ? farms.filter((f) => f.farmerId === fr.id) : [];
    if (list.length) list.forEach((f) => !matched.includes(f) && matched.push(f));
    else unmatched.push(l);
  });
  return { matched, unmatched };
}
