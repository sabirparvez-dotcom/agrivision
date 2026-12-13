import type { Crop, Detection, Problem, Severity } from '@/types';
import droneImages from '@/data/droneImages.json';
import { rng, hashStr, uid } from '@/lib/random';
import { CROP_PROBLEMS } from './catalog';

/** A drone image handed to the analyser: either one of the bundled sample captures or a file the operator uploaded. */
export interface DroneImageInput { id: string; url: string; name: string; crop: Crop; sampleId?: string }
export interface DetectionResult { imageId: string; detections: Detection[]; healthy: boolean; ms: number }

/** The contract a real model must implement. Swap MockAnalyzer for an HTTP client calling your FastAPI /analyze endpoint. */
export interface ImageAnalyzer {
  analyzeImages(images: DroneImageInput[], onProgress?: (done: number, total: number) => void): Promise<DetectionResult[]>;
}

interface Sample { id: string; crop: string; problem: string | null; url: string; boxes: number[][] }
const SAMPLES = droneImages as Sample[];
const sevFromArea = (a: number): Severity => (a > 0.06 ? 'high' : a > 0.025 ? 'medium' : 'low');

/** Prototype analyser: bundled samples return their labelled symptoms; uploaded photos get 0–3 crop-appropriate
 *  detections chosen deterministically from the file name. Confidence 0.78–0.97, severity from box area. 2–4 s delay. */
export class MockAnalyzer implements ImageAnalyzer {
  constructor(private delayMs = () => 2000 + Math.random() * 2000) {}
  async analyzeImages(images: DroneImageInput[], onProgress?: (done: number, total: number) => void) {
    const total = this.delayMs();
    const out: DetectionResult[] = [];
    for (let k = 0; k < images.length; k++) {
      await new Promise((res) => setTimeout(res, total / images.length));
      out.push(analyzeOne(images[k]));
      onProgress?.(k + 1, images.length);
    }
    return out;
  }
}

export function analyzeOne(img: DroneImageInput): DetectionResult {
  const r = rng(hashStr(img.id + img.name));
  const sample = img.sampleId ? SAMPLES.find((s) => s.id === img.sampleId) : undefined;
  const make = (problem: Problem, bbox: number[]): Detection => {
    const area = bbox[2] * bbox[3];
    return { id: uid('D'), imageId: img.id, imageUrl: img.url, bbox: bbox as Detection['bbox'], crop: img.crop, problem, confidence: Math.round(r.float(0.78, 0.97) * 100) / 100, severity: sevFromArea(area), zoneLabel: '—', areaM2: 0 };
  };
  if (sample) {
    const dets = sample.problem ? sample.boxes.map((b) => make(sample.problem as Problem, b)) : [];
    return { imageId: img.id, detections: dets, healthy: !dets.length, ms: 0 };
  }
  const count = r.pick([0, 1, 1, 2, 3]);
  const dets: Detection[] = [];
  for (let i = 0; i < count; i++) {
    const w = r.float(0.12, 0.3), h = r.float(0.12, 0.3);
    dets.push(make(r.pick(CROP_PROBLEMS[img.crop]), [r.float(0.05, 0.95 - w), r.float(0.05, 0.95 - h), w, h]));
  }
  return { imageId: img.id, detections: dets, healthy: !dets.length, ms: 0 };
}

export const sampleInputs = (crop: Crop): DroneImageInput[] =>
  SAMPLES.filter((s) => s.crop === crop).map((s) => ({ id: uid('I'), url: s.url, name: s.id, crop, sampleId: s.id }));
export const allSamples = SAMPLES;

/** Factory: mock by default; set Settings → "Use real AI API" to call the backend (see README). */
export function getAnalyzer(mode: 'mock' | 'api', apiBase = '/api'): ImageAnalyzer {
  if (mode === 'mock') return new MockAnalyzer();
  return {
    async analyzeImages(images, onProgress) {
      const res = await fetch(`${apiBase}/analyze`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ images: images.map(({ id, name, crop }) => ({ id, name, crop })) }) });
      if (!res.ok) throw new Error(`Analyzer API returned ${res.status}`);
      onProgress?.(images.length, images.length);
      const out = (await res.json()) as DetectionResult[];
      // the backend never sees blob: previews, so attach each detection to its input image here
      return out.map((r) => ({ ...r, detections: r.detections.map((d) => ({ ...d, imageUrl: images.find((i) => i.id === r.imageId)?.url ?? '' })) }));
    },
  };
}
