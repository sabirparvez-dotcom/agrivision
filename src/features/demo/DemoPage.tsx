import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { Crosshair, Pause, Play, PlayCircle, RotateCcw, ScanLine } from 'lucide-react';
import clsx from 'clsx';
import { Button, Card, Segmented } from '@/components/ui';
import { BoxedImage, HealthRing, SafetyGauge, ZoneChip } from '@/components/viz';
import { cellType } from '@/components/maps';
import { useStore } from '@/store';
import { DEMO_FARM_ID } from '@/data/seed';
import { DEMO_PROFILE, generateScan } from '@/services/ai/scanGenerator';
import { analyzeOne, allSamples } from '@/services/ai/analyzer';
import { CROPS } from '@/services/ai/catalog';
import { evaluateSpray } from '@/services/weather/safety';
import { healthScore } from '@/services/ai/health';
import { rng, hashStr } from '@/lib/random';
import type { Crop, Detection } from '@/types';
import { useGuided } from './guided';

export default function DemoPage() {
  const { t } = useTranslation();
  const start = useGuided((s) => s.start);
  const [tab, setTab] = useState<'map' | 'detect' | 'sim'>('map');
  return (
    <div className="safe-x mx-auto max-w-7xl space-y-6 py-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-accent">{t('demo.kicker')}</p>
          <h1 className="text-3xl font-bold">{t('demo.title')}</h1>
          <p className="max-w-2xl text-muted">{t('demo.sub')}</p>
        </div>
        <Button size="lg" icon={PlayCircle} onClick={start}>{t('demo.guided')}</Button>
      </div>
      <p className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface px-4 py-3 text-sm font-semibold">
        <span className="text-muted">{t('demo.flow')}</span> 🚁 {t('landing.tag.scan')} → 🧠 {t('demo.aiDetect')} → 🗺️ {t('demo.healthMap')} → 🎯 {t('demo.targeted')}
      </p>
      <div className="grid gap-3 md:grid-cols-3" role="tablist" aria-label={t('demo.cards')}>
        {(['map', 'detect', 'sim'] as const).map((k, i) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={clsx('rounded-card border p-4 text-left transition-colors', tab === k ? 'border-primary bg-surface ring-2 ring-primary/40' : 'border-border bg-surface hover:border-primary/50')}>
            <p className={clsx('text-xs font-semibold', tab === k ? 'text-primary' : 'text-muted')}>0{i + 1}</p>
            <p className="font-semibold">{t(`demo.card.${k}`)}</p>
            <p className="text-sm text-muted">{t(`demo.card.${k}Desc`)}</p>
          </button>
        ))}
      </div>
      {tab === 'map' && <HealthMapDemo />}
      {tab === 'detect' && <DetectionDemo />}
      {tab === 'sim' && <Simulator />}
    </div>
  );
}

function HealthMapDemo() {
  const { t } = useTranslation();
  const farm = useStore((s) => s.farms.find((f) => f.id === DEMO_FARM_ID))!;
  const scan = useMemo(() => generateScan(farm, DEMO_PROFILE, { seed: 14 }), [farm]);
  const [progress, setProgress] = useState(-1);
  const run = () => {
    setProgress(0);
    const s = performance.now();
    const step = (n: number) => { const p = Math.min(1, (n - s) / 3500); setProgress(p); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  const cols = scan.grid.cols, rows = scan.grid.rows;
  const color = { healthy: 'rgb(var(--healthy))', disease: 'rgb(var(--disease))', water: 'rgb(var(--water))', pest: 'rgb(var(--warning))' };
  const done = progress >= 1;
  return (
    <Card className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
      <div className="relative overflow-hidden rounded-2xl" style={{ aspectRatio: '16 / 10' }}>
        <img src="/img/deck/aerial-fields.jpg" alt={t('landing.heroAlt')} className="absolute inset-0 h-full w-full object-cover" />
        <svg viewBox={`0 0 ${cols} ${rows}`} preserveAspectRatio="none" className="absolute inset-[8%] h-[84%] w-[84%]" aria-label={t('demo.gridAria')}>
          {scan.cells.map((v, i) => {
            const c = i % cols;
            const shown = progress >= 0 && c / cols <= progress;
            return <rect key={i} x={c} y={Math.floor(i / cols)} width="1.02" height="1.02" fill={color[cellType(v)]} opacity={shown ? (v ? 0.82 : 0.35) : 0} style={{ transition: 'opacity .25s' }} />;
          })}
          <rect x="0" y="0" width={cols} height={rows} fill="none" stroke="white" strokeWidth="0.15" strokeDasharray="0.6 0.4" />
        </svg>
        {progress >= 0 && progress < 1 && <div className="absolute inset-y-[6%] w-1 rounded-full bg-accent shadow-[0_0_24px_6px_rgba(163,230,53,.6)]" style={{ left: `${8 + progress * 84}%` }} />}
        {progress < 0 && <div className="absolute inset-0 grid place-items-center bg-black/30"><Button size="xl" icon={ScanLine} onClick={run}>{t('demo.runScan')}</Button></div>}
      </div>
      <div className="flex flex-col items-center justify-center gap-4 text-center">
        {done ? <HealthRing score={scan.healthScore} size={170} /> : <div className="grid h-[170px] w-[170px] place-items-center rounded-full border-4 border-dashed border-border text-sm text-muted">{progress >= 0 ? `${Math.round(progress * 100)}%` : t('demo.waiting')}</div>}
        <div className="flex flex-wrap justify-center gap-2">
          <ZoneChip type="healthy" pct={done ? scan.summary.healthyPct : 0} />
          <ZoneChip type="disease" pct={done ? scan.summary.diseasePct : 0} />
          <ZoneChip type="water" pct={done ? scan.summary.waterStressPct : 0} />
        </div>
        <p className="text-sm text-muted">{done ? t('demo.mapDone') : t('demo.mapHint')}</p>
        {progress >= 0 && <Button variant="secondary" icon={RotateCcw} onClick={run}>{t('demo.again')}</Button>}
      </div>
    </Card>
  );
}

function DetectionDemo() {
  const { t } = useTranslation();
  const samples = allSamples.filter((s) => s.problem);
  const [sel, setSel] = useState(samples[0].id);
  const [busy, setBusy] = useState(false);
  const [dets, setDets] = useState<Detection[]>([]);
  const sample = samples.find((s) => s.id === sel)!;
  const detect = async () => {
    setBusy(true); setDets([]);
    await new Promise((r) => setTimeout(r, 1100));
    setDets(analyzeOne({ id: sample.id, url: sample.url, name: sample.id, crop: sample.crop as Crop, sampleId: sample.id }).detections);
    setBusy(false);
  };
  return (
    <Card className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
      <div className="space-y-3">
        <div className="relative">
          <BoxedImage url={sample.url} detections={dets} alt={t('det.photoAlt', { problem: t(`problem.${sample.problem}`) })} />
          {busy && <motion.div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-accent shadow-[0_0_20px_6px_rgba(163,230,53,.6)]" animate={{ top: ['0%', '100%'] }} transition={{ duration: 1.1, ease: 'linear' }} />}
        </div>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {samples.map((s) => (
            <button key={s.id} onClick={() => { setSel(s.id); setDets([]); }} aria-pressed={sel === s.id} aria-label={t(`problem.${s.problem}`)} className={clsx('h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2', sel === s.id ? 'border-primary' : 'border-transparent')}>
              <img src={s.url} alt="" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-3">
        <p className="text-sm text-muted">{t('demo.detectHint')}</p>
        <Button size="lg" icon={Crosshair} loading={busy} onClick={detect} className="w-full">{t('demo.detect')}</Button>
        {dets.length > 0 && (
          <ul className="space-y-2">
            {dets.map((d) => (
              <li key={d.id} className="flex items-center justify-between rounded-xl bg-surface-2 p-3 text-sm">
                <span className="font-semibold">{t(`problem.${d.problem}`)} · {t(`crop.${d.crop}`)}</span>
                <span className="tnum font-bold text-disease">{Math.round(d.confidence * 100)}%</span>
              </li>
            ))}
          </ul>
        )}
        {dets.length > 0 && <p className="text-sm">{t(`problemDesc.${dets[0].problem}`)}</p>}
      </div>
    </Card>
  );
}

/** Top-down simulator on a canvas: lawn-mower flight reveals cells; sensitivity sets how many are flagged. */
function Simulator() {
  const { t } = useTranslation();
  const [crop, setCrop] = useState<Crop>('tomato');
  const [acres, setAcres] = useState(2);
  const [spread, setSpread] = useState<'low' | 'medium' | 'high'>('medium');
  const [sens, setSens] = useState(60);
  const [wind, setWind] = useState(8);
  const [playing, setPlaying] = useState(true);
  const [p, setP] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const C = 30, R = 18;
  const field = useMemo(() => {
    const r = rng(hashStr(crop + spread));
    const m = spread === 'low' ? 0.6 : spread === 'high' ? 1.35 : 1;
    const blobs = Array.from({ length: spread === 'high' ? 4 : 3 }, () => ({ x: r.float(3, C - 3), y: r.float(3, R - 3), s: r.float(1.8, 3.6) * m, a: r.float(0.6, 1) }));
    const wblob = { x: r.float(4, C - 4), y: r.float(4, R - 4), s: 5 };
    return Array.from({ length: C * R }, (_, i) => {
      const x = i % C, y = Math.floor(i / C);
      const risk = Math.min(1, blobs.reduce((a, b) => a + b.a * Math.exp(-((x - b.x) ** 2 + (y - b.y) ** 2) / (2 * b.s * b.s)), 0) * m + r.float(0, 0.08));
      const water = Math.exp(-((x - wblob.x) ** 2 + (y - wblob.y) ** 2) / (2 * wblob.s ** 2));
      return { risk, water };
    });
  }, [crop, spread]);
  const threshold = 0.9 - sens * 0.007;
  useEffect(() => {
    if (!playing) return;
    let raf = 0, last = performance.now();
    const step = (n: number) => { const dt = n - last; last = n; setP((x) => (x >= 1 ? 1 : Math.min(1, x + dt / (6000 + acres * 1500)))); raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, acres]);
  const revealedCols = Math.floor(p * C);
  const dronePos = useMemo(() => {
    const colF = p * C, col = Math.min(C - 1, Math.floor(colF)), frac = colF - col;
    return { x: col + 0.5, y: col % 2 === 0 ? frac * R : (1 - frac) * R };
  }, [p]);
  useEffect(() => {
    const cv = canvas.current; if (!cv) return;
    const ctx = cv.getContext('2d')!;
    const W = cv.width, H = cv.height, cw = W / C, ch = H / R;
    ctx.fillStyle = '#3b2c1c'; ctx.fillRect(0, 0, W, H);
    for (let x = 0; x < C; x++) for (let y = 0; y < R; y++) {
      const g = 90 + ((x * 7 + y * 13) % 20);
      ctx.fillStyle = `rgb(${40 + (y % 2) * 6},${g},${44})`;
      ctx.fillRect(x * cw + 1, y * ch + 1, cw - 2, ch - 2);
    }
    const css = (v: string) => `rgb(${getComputedStyle(document.documentElement).getPropertyValue(`--${v}`).trim().replace(/ /g, ',')})`;
    const colD = css('disease'), colW = css('water'), colH = css('healthy');
    field.forEach((c, i) => {
      const x = i % C, y = Math.floor(i / C);
      const shown = x < revealedCols || (x === revealedCols && (x % 2 === 0 ? y <= dronePos.y : y >= dronePos.y));
      if (!shown) return;
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = c.risk > threshold ? colD : c.water > 0.55 ? colW : colH;
      if (!(c.risk > threshold) && !(c.water > 0.55)) ctx.globalAlpha = 0.25;
      ctx.fillRect(x * cw, y * ch, cw, ch);
    });
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(163,230,53,.55)'; ctx.setLineDash([4, 6]); ctx.beginPath();
    for (let x = 0; x < C; x++) { const top = 0, bot = H; if (x % 2 === 0) { ctx.moveTo((x + 0.5) * cw, top); ctx.lineTo((x + 0.5) * cw, bot); } else { ctx.moveTo((x + 0.5) * cw, bot); ctx.lineTo((x + 0.5) * cw, top); } }
    ctx.stroke(); ctx.setLineDash([]);
    if (p < 1) {
      const dx = dronePos.x * cw, dy = dronePos.y * ch;
      ctx.fillStyle = 'rgba(163,230,53,.25)'; ctx.beginPath(); ctx.arc(dx, dy, 22, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#A3E635'; ctx.lineWidth = 2;
      [[-8, -8], [8, -8], [-8, 8], [8, 8]].forEach(([ox, oy]) => { ctx.beginPath(); ctx.arc(dx + ox, dy + oy, 5, 0, Math.PI * 2); ctx.stroke(); });
      ctx.fillStyle = '#A3E635'; ctx.fillRect(dx - 4, dy - 4, 8, 8);
    }
  }, [field, threshold, revealedCols, dronePos, p]);
  const scanned = field.filter((_, i) => i % C < revealedCols);
  const issues = scanned.filter((c) => c.risk > threshold).length;
  const waterN = scanned.filter((c) => c.water > 0.55 && !(c.risk > threshold)).length;
  const cellAcres = acres / (C * R);
  const sprayAcres = issues * cellAcres;
  const savedPct = scanned.length ? 100 - (issues / scanned.length) * 100 : 0;
  const dPct = scanned.length ? (issues / scanned.length) * 100 : 0, wPct = scanned.length ? (waterN / scanned.length) * 100 : 0;
  const safety = evaluateSpray({ windKmh: wind, rainProb6h: 10, tempC: 28, humidity: 60 });
  return (
    <Card className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
      <div className="space-y-3">
        <canvas ref={canvas} width={900} height={540} className="w-full rounded-2xl border border-border" role="img" aria-label={t('demo.simAria', { p: Math.round(p * 100) })} />
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={playing ? Pause : Play} onClick={() => setPlaying(!playing)}>{playing ? t('guided.pause') : t('guided.resume')}</Button>
          <Button variant="ghost" icon={RotateCcw} onClick={() => { setP(0); setPlaying(true); }}>{t('demo.restart')}</Button>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label={t('demo.sim.scanned')} value={`${(p * acres).toFixed(2)} ${t('unit.acre')}`} />
          <Stat label={t('demo.sim.issues')} value={String(issues)} tone="disease" />
          <Stat label={t('demo.sim.spray')} value={`${sprayAcres.toFixed(2)} ${t('unit.acre')}`} tone="warning" />
          <Stat label={t('demo.sim.saved')} value={`${Math.round(savedPct)}%`} tone="accent" />
        </div>
        <p className="tnum text-sm text-muted">{t('demo.sim.score', { score: healthScore(dPct, 0, wPct) })}</p>
      </div>
      <div className="space-y-4">
        <label className="block text-sm"><span className="text-muted">{t('farms.crop')}</span>
          <select value={crop} onChange={(e) => { setCrop(e.target.value as Crop); setP(0); setPlaying(true); }} className="mt-1 min-h-[44px] w-full rounded-xl border border-border bg-surface-2 px-3">{CROPS.map((c) => <option key={c} value={c}>{t(`crop.${c}`)}</option>)}</select>
        </label>
        <Slider label={t('demo.sim.size')} value={acres} min={0.5} max={5} step={0.5} unit={` ${t('unit.acres')}`} onChange={setAcres} />
        <div className="space-y-1.5"><p className="text-sm text-muted">{t('demo.sim.spread')}</p>
          <Segmented label={t('demo.sim.spread')} value={spread} onChange={(v) => { setSpread(v); setP(0); setPlaying(true); }} options={[{ value: 'low', label: t('sev.low') }, { value: 'medium', label: t('sev.medium') }, { value: 'high', label: t('sev.high') }]} />
        </div>
        <Slider label={t('demo.sim.sensitivity')} value={sens} min={0} max={100} step={5} unit="%" onChange={setSens} hint={t('demo.sim.sensHint')} />
        <Slider label={t('demo.sim.wind')} value={wind} min={0} max={30} step={1} unit=" km/h" onChange={setWind} />
        <SafetyGauge level={safety.level} size={170} />
      </div>
    </Card>
  );
}
function Slider({ label, value, min, max, step, unit, onChange, hint }: { label: string; value: number; min: number; max: number; step: number; unit: string; onChange: (v: number) => void; hint?: string }) {
  return (
    <label className="block text-sm">
      <span className="flex justify-between text-muted"><span>{label}</span><span className="tnum font-semibold text-text">{value}{unit}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-10 w-full accent-[rgb(var(--primary))]" aria-label={label} />
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}
function Stat({ label, value, tone = 'primary' }: { label: string; value: string; tone?: string }) {
  return <div className="rounded-xl bg-surface-2 p-3"><p className="text-xs text-muted">{label}</p><p className="tnum text-lg font-bold" style={{ color: `rgb(var(--${tone}-ink))` }}>{value}</p></div>;
}
