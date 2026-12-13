import { CELL, type Crop, type Detection, type Farm, type Problem, type Scan, type Severity, type Zone, type ZoneType } from '@/types';
import { makeGrid, M2_PER_ACRE } from '@/lib/geo';
import { rng, uid } from '@/lib/random';
import droneImages from '@/data/droneImages.json';
import { CROP_PROBLEMS, PROBLEM_TYPE } from './catalog';
import { healthScore, summarize } from './health';

export interface ScanProfile {
  diseasePct: number; waterPct: number; pestPct: number;
  diseaseProblem?: Problem; pestProblem?: Problem;
  /** force zone quadrants (A=NW, B=NE, C=SW, D=SE) */
  diseaseQuadrant?: 'A' | 'B' | 'C' | 'D'; waterQuadrant?: 'A' | 'B' | 'C' | 'D'; pestQuadrant?: 'A' | 'B' | 'C' | 'D';
  /** share of the disease cells that sit inside the water-stress patch */
  overlapPct?: number;
  confidence?: number;
}

/** The demo farm's canonical result (pitch deck): healthy 78%, disease 7.4% (Early Blight, Zone B), water stress 18% (Zone D) → score 82. */
export const DEMO_PROFILE: ScanProfile = { diseasePct: 7.4, waterPct: 18, pestPct: 0, diseaseProblem: 'early_blight', diseaseQuadrant: 'B', waterQuadrant: 'D', overlapPct: 3.4, confidence: 0.94 };
export const DEMO_FOLLOWUP_PROFILE: ScanProfile = { diseasePct: 2.1, waterPct: 8.4, pestPct: 0, diseaseProblem: 'early_blight', diseaseQuadrant: 'B', waterQuadrant: 'D', overlapPct: 0, confidence: 0.9 };

const QUAD_CENTER = { A: [0.25, 0.25], B: [0.75, 0.25], C: [0.25, 0.75], D: [0.75, 0.75] } as const;

function quadrantOf(cols: number, rows: number, idx: number) {
  const r = Math.floor(idx / cols), c = idx % cols;
  return (r < rows / 2 ? (c < cols / 2 ? 'A' : 'B') : c < cols / 2 ? 'C' : 'D') as 'A' | 'B' | 'C' | 'D';
}

/** Grow a connected blob of exactly `target` cells (when that many eligible cells exist) from a seed, using seeded
 *  random frontier picks so patches look organic. Deterministic: no engine-dependent sort, and if the frontier is
 *  boxed in, growth restarts from the eligible cell nearest to the blob so the count is always reached. */
function grow(cols: number, rows: number, ok: (i: number) => boolean, start: number, target: number, r: ReturnType<typeof rng>, taken: Set<number>) {
  const blob = new Set<number>();
  const eligible = (i: number) => i >= 0 && !blob.has(i) && !taken.has(i) && ok(i);
  const nbrs = (i: number) => {
    const rr = Math.floor(i / cols), cc = i % cols;
    const out: number[] = [];
    if (rr > 0) out.push(i - cols);
    if (rr < rows - 1) out.push(i + cols);
    if (cc > 0) out.push(i - 1);
    if (cc < cols - 1) out.push(i + 1);
    for (let k = out.length - 1; k > 0; k--) { const j = Math.floor(r.next() * (k + 1)); [out[k], out[j]] = [out[j], out[k]]; } // Fisher–Yates
    return out;
  };
  let frontier = eligible(start) ? [start] : [];
  while (blob.size < target) {
    if (!frontier.length) {
      // boxed in (or bad start): continue from the eligible cell closest to the blob / start
      const anchor = blob.size ? [...blob] : [start];
      let best = -1, bd = Infinity;
      for (let i = 0; i < cols * rows; i++) {
        if (!eligible(i)) continue;
        const d = Math.min(...anchor.map((a) => (a % cols - i % cols) ** 2 + (Math.floor(a / cols) - Math.floor(i / cols)) ** 2));
        if (d < bd) { bd = d; best = i; }
      }
      if (best < 0) break; // no eligible cells left
      frontier = [best];
    }
    const window = Math.min(frontier.length, 6);
    const k = frontier.length - window + Math.floor(r.next() * window);
    const i = frontier.splice(k, 1)[0];
    if (!eligible(i)) continue;
    blob.add(i);
    for (const n of nbrs(i)) if (eligible(n)) frontier.push(n);
  }
  return blob;
}

function nearestInside(cols: number, rows: number, inside: boolean[], fx: number, fy: number) {
  let best = -1, bd = Infinity;
  inside.forEach((ok, i) => {
    if (!ok) return;
    const d = (i % cols - fx * cols) ** 2 + (Math.floor(i / cols) - fy * rows) ** 2;
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}

const sevFor = (type: ZoneType, pctOfFarm: number): Severity =>
  type === 'water' ? (pctOfFarm >= 25 ? 'high' : pctOfFarm >= 10 ? 'medium' : 'low') : pctOfFarm >= 10 ? 'high' : pctOfFarm >= 4 ? 'medium' : 'low';

/** Builds a complete Scan for a farm: cells → zones (clusters labelled by quadrant) → detections on matching drone images. */
export function generateScan(farm: Farm, profile: ScanProfile, opts: { seed: number; bookingId?: string; at?: Date; kind?: Scan['kind'] }): Scan {
  const r = rng(opts.seed);
  const grid = makeGrid(farm.boundary);
  const { cols, rows, inside } = grid;
  const total = inside.filter(Boolean).length;
  const n = (p: number) => Math.round((p / 100) * total);
  const cells = new Array(cols * rows).fill(0);
  const taken = new Set<number>();
  const quad = (q: keyof typeof QUAD_CENTER | undefined) => q ?? r.pick(['A', 'B', 'C', 'D'] as const);
  const inQuad = (q: string) => (i: number) => inside[i] && quadrantOf(cols, rows, i) === q;

  // water stress patch (part of it may spill over into the neighbouring quadrant where it overlaps disease)
  const waterQ = quad(profile.waterQuadrant);
  const overlap = Math.min(n(profile.overlapPct ?? 0), n(profile.diseasePct), n(profile.waterPct));
  const waterCore = n(profile.waterPct) - overlap;
  const [wx, wy] = QUAD_CENTER[waterQ];
  const water = waterCore > 0 ? grow(cols, rows, inQuad(waterQ), nearestInside(cols, rows, inside, wx, wy + 0.1), waterCore, r, taken) : new Set<number>();
  water.forEach((i) => { cells[i] |= CELL.WATER; taken.add(i); });

  // disease patch: starts with `overlap` cells adjacent to the water patch (both flags), then grows into its own quadrant
  const diseaseQ = quad(profile.diseaseQuadrant);
  const disease = new Set<number>();
  if (overlap > 0 && water.size) {
    const [dx] = QUAD_CENTER[diseaseQ];
    const start = nearestInside(cols, rows, inside.map((ok, i) => ok && !water.has(i) && quadrantOf(cols, rows, i) === diseaseQ), dx, 0.49);
    const both = grow(cols, rows, (i) => inside[i] && !water.has(i), start, overlap, r, new Set());
    both.forEach((i) => { cells[i] |= CELL.DISEASE | CELL.WATER; disease.add(i); taken.add(i); });
    const rest = grow(cols, rows, inQuad(diseaseQ), nearestInside(cols, rows, inside.map((ok, i) => ok && !taken.has(i) && quadrantOf(cols, rows, i) === diseaseQ), dx, 0.3), n(profile.diseasePct) - overlap, r, taken);
    rest.forEach((i) => { cells[i] |= CELL.DISEASE; disease.add(i); taken.add(i); });
  } else if (n(profile.diseasePct) > 0) {
    const [dx, dy] = QUAD_CENTER[diseaseQ];
    grow(cols, rows, inQuad(diseaseQ), nearestInside(cols, rows, inside, dx, dy), n(profile.diseasePct), r, taken).forEach((i) => { cells[i] |= CELL.DISEASE; disease.add(i); taken.add(i); });
  }
  const pest = new Set<number>();
  if (n(profile.pestPct) > 0) {
    const pq = quad(profile.pestQuadrant);
    const [px, py] = QUAD_CENTER[pq];
    grow(cols, rows, inQuad(pq), nearestInside(cols, rows, inside.map((ok, i) => ok && !taken.has(i)), px, py), n(profile.pestPct), r, taken).forEach((i) => { cells[i] |= CELL.PEST; pest.add(i); taken.add(i); });
  }

  const summary = summarize(grid, cells);
  const areaPerCell = (farm.areaAcres * M2_PER_ACRE) / total;
  const zones: Zone[] = [];
  const detections: Detection[] = [];
  const imageIds: string[] = [];
  const crop = farm.crop;
  const problems = CROP_PROBLEMS[crop];
  const pickProblem = (type: 'disease' | 'pest', fixed?: Problem) =>
    fixed ?? problems.find((p) => PROBLEM_TYPE[p] === type) ?? (type === 'pest' ? 'aphids' : 'nitrogen_deficiency');

  const addZone = (type: Exclude<ZoneType, 'healthy'>, set: Set<number>, problem: Problem) => {
    if (!set.size) return;
    const counts: Record<string, number> = {};
    set.forEach((i) => (counts[quadrantOf(cols, rows, i)] = (counts[quadrantOf(cols, rows, i)] ?? 0) + 1));
    const label = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
    const pctOfFarm = (set.size / total) * 100;
    const confidence = Math.round((profile.confidence && type !== 'water' ? profile.confidence : r.float(0.78, 0.97)) * 100) / 100;
    const z: Zone = { id: uid('Z'), label, type, problem, cellIdx: [...set], areaM2: set.size * areaPerCell, severity: sevFor(type, pctOfFarm), confidence, detectionIds: [] };
    const img = pickImage(crop, problem, r);
    if (img) {
      imageIds.push(img.id);
      img.boxes.forEach((b, k) => {
        const d: Detection = {
          id: uid('D'), imageId: img.id, imageUrl: img.url, bbox: b as Detection['bbox'], crop, problem,
          confidence: k === 0 ? confidence : Math.round(Math.max(0.78, confidence - r.float(0.02, 0.08)) * 100) / 100,
          severity: z.severity, zoneLabel: label, areaM2: z.areaM2,
        };
        detections.push(d);
        z.detectionIds.push(d.id);
      });
    }
    zones.push(z);
  };
  addZone('disease', disease, pickProblem('disease', profile.diseaseProblem));
  addZone('water', water.size ? new Set([...water, ...[...disease].filter((i) => cells[i] & CELL.WATER)]) : water, 'water_stress');
  addZone('pest', pest, pickProblem('pest', profile.pestProblem));
  // two healthy reference images so every scan has a "healthy canopy" capture too
  const healthy = (droneImages as DroneImg[]).find((d) => d.crop === crop && !d.problem) ?? (droneImages as DroneImg[]).find((d) => !d.problem)!;
  imageIds.push(healthy.id);

  const at = opts.at ?? new Date();
  return {
    id: uid('S'), farmId: farm.id, bookingId: opts.bookingId, kind: opts.kind ?? 'scan',
    startedAt: new Date(at.getTime() - 18 * 60000).toISOString(), completedAt: at.toISOString(),
    grid, cells, zones, detections, imageIds, summary,
    healthScore: healthScore(summary.diseasePct, summary.pestPct, summary.waterStressPct),
  };
}

interface DroneImg { id: string; crop: string; problem: string | null; url: string; boxes: number[][] }
function pickImage(crop: Crop, problem: Problem, r: ReturnType<typeof rng>): DroneImg | undefined {
  const all = droneImages as DroneImg[];
  const exact = all.filter((d) => d.problem === problem && d.crop === crop);
  if (exact.length) return r.pick(exact);
  const sameProblem = all.filter((d) => d.problem === problem);
  return sameProblem.length ? r.pick(sameProblem) : undefined;
}

/** Random-but-plausible profile for a farm (seed data, operator missions on non-demo farms, simulator). */
export function randomProfile(crop: Crop, seed: number, spread: 'low' | 'medium' | 'high' = 'medium'): ScanProfile {
  const r = rng(seed);
  const m = spread === 'low' ? 0.5 : spread === 'high' ? 1.8 : 1;
  const hasPest = r.next() < 0.35;
  return {
    diseasePct: Math.round(r.float(1, 9) * m * 10) / 10,
    waterPct: Math.round(r.float(3, 22) * (spread === 'high' ? 1.2 : 1) * 10) / 10,
    pestPct: hasPest ? Math.round(r.float(1, 5) * m * 10) / 10 : 0,
    diseaseProblem: r.pick(CROP_PROBLEMS[crop].filter((p) => PROBLEM_TYPE[p] === 'disease')),
    pestProblem: CROP_PROBLEMS[crop].find((p) => PROBLEM_TYPE[p] === 'pest'),
  };
}
