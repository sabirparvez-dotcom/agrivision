import { useEffect, useState, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Bug, Check, CircleAlert, Droplets, Leaf, ShieldAlert, ShieldCheck, ShieldX, type LucideIcon } from 'lucide-react';
import clsx from 'clsx';
import type { Detection, Severity, ZoneType } from '@/types';
import { healthLabel } from '@/services/ai/health';
import { Badge } from './ui';
import type { SafetyLevel } from '@/services/weather/safety';

export const ZONE_ICON: Record<ZoneType, LucideIcon> = { healthy: Leaf, disease: CircleAlert, water: Droplets, pest: Bug };
export const ZONE_TONE = { healthy: 'healthy', disease: 'disease', water: 'water', pest: 'warning' } as const;
export const zoneColor = (t: ZoneType) => `rgb(var(--${t === 'pest' ? 'warning' : t}))`;

/** Animated 0→score ring. Colour follows the health label; glow is subtle. */
export function HealthRing({ score, size = 148, onClick, label }: { score: number; size?: number; onClick?: () => void; label?: string }) {
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  const [v, setV] = useState(reduce ? score : 0);
  useEffect(() => {
    if (reduce) return setV(score);
    let raf = 0; const start = performance.now(); const from = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / 1100);
      setV(Math.round(from + (score - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [score, reduce]);
  const lab = healthLabel(score);
  const color = lab === 'healthy' ? 'rgb(var(--accent))' : lab === 'attention' ? 'rgb(var(--warning))' : 'rgb(var(--disease))';
  const ink = lab === 'healthy' ? 'rgb(var(--accent-ink))' : lab === 'attention' ? 'rgb(var(--warning-ink))' : 'rgb(var(--disease-ink))';
  const r = 44, c = 2 * Math.PI * r;
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp onClick={onClick} aria-label={label ?? t('health.ringLabel', { score, label: t(`health.label.${lab}`) })} className="relative grid shrink-0 place-items-center rounded-full" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size} className="-rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgb(var(--border))" strokeWidth="8" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} style={{ filter: `drop-shadow(0 0 6px ${color})` }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="tnum font-bold leading-none" style={{ fontSize: size * 0.27 }}>{v}</span>
        <span className="text-xs text-muted">/100</span>
        <span className="mt-0.5 text-xs font-semibold" style={{ color: ink }}>{t(`health.label.${lab}`)}</span>
      </div>
    </Comp>
  );
}

export function ZoneChip({ type, pct, active, onClick }: { type: ZoneType; pct?: number; active?: boolean; onClick?: () => void }) {
  const { t } = useTranslation();
  const I = ZONE_ICON[type];
  const Comp = onClick ? 'button' : 'span';
  return (
    <Comp onClick={onClick} aria-pressed={onClick ? !!active : undefined} className={clsx('inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-sm font-medium', active === false ? 'border-border text-muted' : 'border-transparent')} style={active !== false ? { background: `color-mix(in srgb, ${zoneColor(type)} 16%, transparent)`, color: `rgb(var(--${type === 'pest' ? 'warning' : type}-ink))` } : undefined}>
      <I size={15} aria-hidden />
      <span className="text-text">{t(`zone.${type}`)}</span>
      {pct !== undefined && <span className="tnum font-semibold">{pct.toFixed(1)}%</span>}
    </Comp>
  );
}

export function Sparkline({ data, color = 'rgb(var(--primary))', h = 32 }: { data: number[]; color?: string; h?: number }) {
  if (data.length < 2) return null;
  const min = Math.min(...data), max = Math.max(...data), w = 100;
  const pts = data.map((d, i) => [(i / (data.length - 1)) * w, h - 3 - ((d - min) / Math.max(1e-9, max - min)) * (h - 6)]);
  const line = pts.map((p) => p.join(',')).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-8 w-full" aria-hidden>
      <polygon points={`0,${h} ${line} ${w},${h}`} fill={color} opacity="0.15" />
      <polyline points={line} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="2.5" fill={color} />
    </svg>
  );
}
export function StatCard({ label, value, sub, spark, icon: Icon, tone = 'primary' }: { label: string; value: ReactNode; sub?: ReactNode; spark?: number[]; icon?: LucideIcon; tone?: 'primary' | 'healthy' | 'disease' | 'water' | 'warning' | 'accent' }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-card border border-border bg-surface p-4">
      <div className="flex items-center gap-2 text-sm text-muted">
        {Icon && <Icon size={16} style={{ color: `rgb(var(--${tone}))` }} aria-hidden />}
        <span className="line-clamp-2 leading-tight">{label}</span>
      </div>
      <div className="tnum text-xl font-bold">{value}</div>
      {sub && <div className="text-xs text-muted">{sub}</div>}
      {spark && <Sparkline data={spark} color={`rgb(var(--${tone}))`} />}
    </div>
  );
}

export function ConfidenceBar({ value }: { value: number }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-2" aria-label={t('det.confidence', { v: Math.round(value * 100) })}>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
        <motion.div className="h-full rounded-full bg-primary" initial={{ width: 0 }} animate={{ width: `${value * 100}%` }} transition={{ duration: 0.6 }} />
      </div>
      <span className="tnum w-10 text-right text-sm font-semibold">{Math.round(value * 100)}%</span>
    </div>
  );
}
export function SeverityBadge({ s }: { s: Severity }) {
  const { t } = useTranslation();
  return <Badge tone={s === 'high' ? 'disease' : s === 'medium' ? 'warning' : 'healthy'}>{t(`sev.${s}`)}</Badge>;
}

/** Drone image with bounding boxes drawn on top (boxes animate in when `animate`). */
export function BoxedImage({ url, detections, animate = true, alt, className }: { url: string; detections: Pick<Detection, 'id' | 'bbox' | 'problem' | 'confidence'>[]; animate?: boolean; alt: string; className?: string }) {
  const { t } = useTranslation();
  return (
    <div className={clsx('relative overflow-hidden rounded-xl bg-surface-2', className)} style={{ aspectRatio: '3 / 2' }}>
      <img src={url} alt={alt} className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
      {detections.map((d, i) => (
        <motion.div
          key={d.id}
          initial={animate ? { opacity: 0, scale: 1.3 } : false}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: animate ? 0.25 + i * 0.25 : 0, duration: 0.35 }}
          className="absolute rounded-md border-2 border-disease shadow-[0_0_12px_rgb(var(--disease)/0.6)]"
          style={{ left: `${d.bbox[0] * 100}%`, top: `${d.bbox[1] * 100}%`, width: `${d.bbox[2] * 100}%`, height: `${d.bbox[3] * 100}%` }}
        >
          <span className="absolute -top-6 left-0 whitespace-nowrap rounded bg-disease px-1.5 py-0.5 text-[11px] font-semibold text-white">
            {t(`problem.${d.problem}`)} {Math.round(d.confidence * 100)}%
          </span>
        </motion.div>
      ))}
      <span className="absolute bottom-1.5 right-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white">{t('det.simulated')}</span>
    </div>
  );
}

export function SafetyGauge({ level, size = 200 }: { level: SafetyLevel; size?: number }) {
  const { t } = useTranslation();
  const angle = level === 'safe' ? -60 : level === 'caution' ? 0 : 60;
  const Icon = level === 'safe' ? ShieldCheck : level === 'caution' ? ShieldAlert : ShieldX;
  const color = level === 'safe' ? 'rgb(var(--healthy-ink))' : level === 'caution' ? 'rgb(var(--warning-ink))' : 'rgb(var(--disease-ink))';
  const arc = (a0: number, a1: number) => {
    const p = (a: number) => [60 + 48 * Math.cos(((a - 90) * Math.PI) / 180), 64 + 48 * Math.sin(((a - 90) * Math.PI) / 180)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return `M ${x0} ${y0} A 48 48 0 0 1 ${x1} ${y1}`;
  };
  return (
    <div className="flex flex-col items-center" role="img" aria-label={t('safety.gaugeLabel', { level: t(`safety.level.${level}`) })}>
      <svg viewBox="0 0 120 76" width={size} height={size * 0.63}>
        <path d={arc(-90, -31)} stroke="rgb(var(--healthy))" strokeWidth="10" fill="none" strokeLinecap="round" />
        <path d={arc(-29, 29)} stroke="rgb(var(--warning))" strokeWidth="10" fill="none" />
        <path d={arc(31, 90)} stroke="rgb(var(--disease))" strokeWidth="10" fill="none" strokeLinecap="round" />
        <motion.g initial={{ rotate: -90 }} animate={{ rotate: angle }} transition={{ type: 'spring', stiffness: 70, damping: 12 }} style={{ originX: '60px', originY: '64px' }}>
          <line x1="60" y1="64" x2="60" y2="24" stroke="rgb(var(--text))" strokeWidth="3" strokeLinecap="round" />
        </motion.g>
        <circle cx="60" cy="64" r="5" fill="rgb(var(--text))" />
      </svg>
      <div className="mt-1 inline-flex items-center gap-2 text-xl font-bold" style={{ color }}>
        <Icon aria-hidden /> {t(`safety.level.${level}`)}
      </div>
    </div>
  );
}

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex items-center gap-1" aria-label="progress">
      {steps.map((s, i) => (
        <li key={s} className="flex flex-1 flex-col items-center gap-1" aria-current={i === current ? 'step' : undefined}>
          <span className={clsx('grid h-8 w-8 place-items-center rounded-full text-sm font-bold', i < current ? 'bg-primary text-on-primary' : i === current ? 'bg-primary/20 text-primary ring-2 ring-primary' : 'bg-surface-2 text-muted')}>
            {i < current ? <Check size={16} /> : i + 1}
          </span>
          <span className={clsx('hidden text-center text-[11px] leading-tight sm:block', i === current ? 'font-semibold text-text' : 'text-muted')}>{s}</span>
        </li>
      ))}
    </ol>
  );
}

export function Timeline({ items }: { items: { label: string; state: 'done' | 'current' | 'todo'; detail?: ReactNode }[] }) {
  return (
    <ol className="relative space-y-4 pl-8">
      <span className="absolute bottom-2 left-[13px] top-2 w-0.5 bg-border" aria-hidden />
      {items.map((it) => (
        <li key={it.label} className="relative" aria-current={it.state === 'current' ? 'step' : undefined}>
          <span className={clsx('absolute -left-8 grid h-7 w-7 place-items-center rounded-full', it.state === 'done' ? 'bg-primary text-on-primary' : it.state === 'current' ? 'pulse-ring bg-primary text-on-primary' : 'border-2 border-border bg-surface')}>
            {it.state === 'done' ? <Check size={15} className="relative" /> : it.state === 'current' ? <span className="relative h-2.5 w-2.5 rounded-full bg-on-primary" /> : null}
          </span>
          <p className={clsx('font-medium', it.state === 'todo' && 'text-muted')}>{it.label}</p>
          {it.detail && <div className="mt-1 text-sm text-muted">{it.detail}</div>}
        </li>
      ))}
    </ol>
  );
}
