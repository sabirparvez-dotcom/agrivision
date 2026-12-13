import type { Grid, LngLat, Polygon } from '@/types';

export const M2_PER_ACRE = 4046.86;
const R = 6378137;

/** Geodesic area of a lng/lat ring in m² (spherical excess approximation, good for farm-sized polygons). */
export function ringAreaM2(ring: LngLat[]): number {
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    area += ((x2 - x1) * Math.PI) / 180 * (2 + Math.sin((y1 * Math.PI) / 180) + Math.sin((y2 * Math.PI) / 180));
  }
  return Math.abs((area * R * R) / 2);
}
export const polygonAcres = (p: Polygon) => ringAreaM2(p.coordinates[0]) / M2_PER_ACRE;

/** A rectangle of the given acreage centred on a point (used for "drop a pin + enter acres"). */
export function rectangleAround(center: LngLat, acres: number, aspect = 1.6): Polygon {
  const m2 = acres * M2_PER_ACRE;
  const h = Math.sqrt(m2 / aspect), w = h * aspect;
  const dLat = (h / 2 / R) * (180 / Math.PI);
  const dLng = (w / 2 / (R * Math.cos((center[1] * Math.PI) / 180))) * (180 / Math.PI);
  const [x, y] = center;
  return { type: 'Polygon', coordinates: [[[x - dLng, y - dLat], [x + dLng, y - dLat], [x + dLng, y + dLat], [x - dLng, y + dLat], [x - dLng, y - dLat]]] };
}

export function pointInRing([x, y]: LngLat, ring: LngLat[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function bboxOf(p: Polygon): [number, number, number, number] {
  const xs = p.coordinates[0].map((c) => c[0]), ys = p.coordinates[0].map((c) => c[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
export const centroid = (p: Polygon): LngLat => {
  const [a, b, c, d] = bboxOf(p);
  return [(a + c) / 2, (b + d) / 2];
};

/** Analysis grid over the farm: 40×25 cells for the bounding box; cells whose centre lies inside the boundary count. */
export function makeGrid(p: Polygon, cols = 40, rows = 25): Grid {
  const bbox = bboxOf(p);
  const ring = p.coordinates[0];
  const inside: boolean[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) inside.push(pointInRing(cellCenter(bbox, cols, rows, r * cols + c), ring));
  return { cols, rows, bbox, inside };
}
export function cellCenter(bbox: Grid['bbox'], cols: number, rows: number, idx: number): LngLat {
  const r = Math.floor(idx / cols), c = idx % cols;
  const [minX, minY, maxX, maxY] = bbox;
  return [minX + ((c + 0.5) * (maxX - minX)) / cols, maxY - ((r + 0.5) * (maxY - minY)) / rows];
}
/** Cell polygon as [lat,lng] corners for Leaflet. Row 0 is the north edge. */
export function cellLatLngs(g: Grid, idx: number): [number, number][] {
  const r = Math.floor(idx / g.cols), c = idx % g.cols;
  const [minX, minY, maxX, maxY] = g.bbox;
  const x0 = minX + (c * (maxX - minX)) / g.cols, x1 = minX + ((c + 1) * (maxX - minX)) / g.cols;
  const y1 = maxY - (r * (maxY - minY)) / g.rows, y0 = maxY - ((r + 1) * (maxY - minY)) / g.rows;
  return [[y1, x0], [y1, x1], [y0, x1], [y0, x0]];
}
export const toLatLngs = (p: Polygon): [number, number][] => p.coordinates[0].map(([x, y]) => [y, x]);

/** Haversine distance in km. */
export function distanceKm(a: LngLat, b: LngLat) {
  const dLat = ((b[1] - a[1]) * Math.PI) / 180, dLng = ((b[0] - a[0]) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a[1] * Math.PI) / 180) * Math.cos((b[1] * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(s));
}

/** Lawn-mower (boustrophedon) flight path over the farm bbox, track spacing from camera footprint and side overlap. */
export function lawnmowerPath(p: Polygon, altitudeM: number, overlapPct: number) {
  const [minX, minY, maxX, maxY] = bboxOf(p);
  const footprintM = altitudeM * 1.1; // ~84° FOV camera: footprint ≈ 1.1 × altitude
  const spacingM = Math.max(4, footprintM * (1 - overlapPct / 100));
  const widthM = ((maxX - minX) * Math.PI / 180) * R * Math.cos((minY * Math.PI) / 180);
  const heightM = ((maxY - minY) * Math.PI / 180) * R;
  const tracks = Math.max(2, Math.ceil(widthM / spacingM) + 1);
  const pts: [number, number][] = [];
  for (let i = 0; i < tracks; i++) {
    const x = minX + ((maxX - minX) * i) / (tracks - 1);
    if (i % 2 === 0) pts.push([minY, x], [maxY, x]);
    else pts.push([maxY, x], [minY, x]);
  }
  const lengthM = tracks * heightM + widthM;
  const speed = 5; // m/s survey speed
  const minutes = lengthM / speed / 60 + 2; // + take-off / landing
  const batteryPct = Math.min(95, Math.round(minutes * 3.2 + 6));
  return { pts, tracks, spacingM, lengthM, minutes, batteryPct };
}
