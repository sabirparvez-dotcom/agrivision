import { CELL, type Grid, type Scan } from '@/types';

/** Spec §8: score = round(100 − disease×1.5 − pest×1.2 − water×0.4), clamped to 0–100. */
export function healthScore(diseasePct: number, pestPct: number, waterStressPct: number) {
  return Math.max(0, Math.min(100, Math.round(100 - diseasePct * 1.5 - pestPct * 1.2 - waterStressPct * 0.4)));
}
export type HealthLabel = 'healthy' | 'attention' | 'critical';
export const healthLabel = (score: number): HealthLabel => (score >= 80 ? 'healthy' : score >= 60 ? 'attention' : 'critical');

/** Percentages from the scan's own cells (never hard-coded). A cell can be both diseased and water-stressed. */
export function summarize(grid: Grid, cells: number[]): Scan['summary'] {
  let total = 0, healthy = 0, disease = 0, water = 0, pest = 0;
  cells.forEach((c, i) => {
    if (!grid.inside[i]) return;
    total++;
    if (c === 0) healthy++;
    if (c & CELL.DISEASE) disease++;
    if (c & CELL.WATER) water++;
    if (c & CELL.PEST) pest++;
  });
  const p = (n: number) => Math.round((n / Math.max(1, total)) * 1000) / 10;
  return { healthyPct: p(healthy), diseasePct: p(disease), waterStressPct: p(water), pestPct: p(pest) };
}

/** Area that needs spraying = cells with disease or pest. Savings vs blanket spraying = (field − treated) / field. */
export function treatedShare(grid: Grid, cells: number[]) {
  let total = 0, treat = 0;
  cells.forEach((c, i) => {
    if (!grid.inside[i]) return;
    total++;
    if (c & (CELL.DISEASE | CELL.PEST)) treat++;
  });
  return total ? treat / total : 0;
}
export const savingsPct = (fieldAcres: number, treatedAcres: number) => (fieldAcres > 0 ? ((fieldAcres - treatedAcres) / fieldAcres) * 100 : 0);
