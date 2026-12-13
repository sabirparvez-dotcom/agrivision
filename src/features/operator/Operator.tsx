import { Suspense, useCallback, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { BatteryCharging, BatteryFull, BatteryLow, Check, ClipboardList, Clock, Gauge, ImageUp, Loader2, MapPin, Plane, Play, Plus, SprayCan, Upload, Wrench, CalendarClock } from 'lucide-react';
import clsx from 'clsx';
import { useStore, scanById, MISSION } from '@/store';
import { Badge, Button, Card, Empty, Field, inputCls, PageSkeleton, Segmented, Sheet, toast } from '@/components/ui';
import { BoxedImage, ConfidenceBar, SeverityBadge, StatCard } from '@/components/viz';
import { FarmMap, along } from '@/components/maps';
import { lawnmowerPath, M2_PER_ACRE } from '@/lib/geo';
import { dateLong, inr, isoDate, addDays } from '@/lib/format';
import { getAnalyzer, sampleInputs, type DetectionResult, type DroneImageInput } from '@/services/ai/analyzer';
import { treatedShare, savingsPct } from '@/services/ai/health';
import { CROPS } from '@/services/ai/catalog';
import { uid } from '@/lib/random';
import type { Booking, Crop, Slot } from '@/types';
import { useGuided, useGuidedAction } from '@/features/demo/guided';
import { CROP_EMOJI } from '@/features/farmer/common';
import { SLOT_TIME } from '@/features/farmer/Book';

export function OperatorLayout() {
  const { t } = useTranslation();
  const items = [
    { to: '/operator', icon: ClipboardList, label: t('op.nav.jobs'), end: true },
    { to: '/operator/upload', icon: ImageUp, label: t('op.nav.upload') },
    { to: '/operator/fleet', icon: Plane, label: t('op.nav.fleet') },
  ];
  return (
    <div className="mx-auto flex max-w-[1440px] flex-col md:flex-row">
      <nav aria-label={t('op.nav.label')} className="border-b border-border md:min-h-[calc(100dvh-56px)] md:w-56 md:border-b-0 md:border-r">
        <p className="hidden px-4 pt-5 text-xs font-semibold uppercase tracking-wider text-muted md:block">{t('roles.operator')}</p>
        <ul className="flex gap-1 overflow-x-auto p-2 md:flex-col md:p-3">
          {items.map((i) => (
            <li key={i.to}>
              <NavLink to={i.to} end={i.end} className={({ isActive }) => clsx('flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm font-medium', isActive ? 'bg-primary/15 text-primary' : 'text-muted hover:bg-surface-2 hover:text-text')}>
                <i.icon size={18} aria-hidden /> {i.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <main className="min-w-0 flex-1 p-4 md:p-6">
        <Suspense fallback={<PageSkeleton />}><Outlet /></Suspense>
      </main>
    </div>
  );
}

const statusTone = (s: Booking['status']) => (s === 'booked' ? 'warning' : s === 'assigned' ? 'primary' : s === 'report_ready' || s === 'completed' ? 'healthy' : 'water');

export function Jobs() {
  const { t } = useTranslation();
  const bookings = useStore((s) => s.bookings);
  const farms = useStore((s) => s.farms);
  const farmers = useStore((s) => s.farmers);
  const accept = useStore((s) => s.acceptBooking);
  const reschedule = useStore((s) => s.rescheduleBooking);
  const nav = useNavigate();
  const [filter, setFilter] = useState<'open' | 'done'>('open');
  const [resch, setResch] = useState<Booking | null>(null);
  const [rDate, setRDate] = useState(isoDate(addDays(new Date(), 1)));
  const [rSlot, setRSlot] = useState<Slot>('morning');
  const list = bookings.filter((b) => (filter === 'open' ? !['completed', 'cancelled', 'report_ready'].includes(b.status) : ['completed', 'report_ready'].includes(b.status))).sort((a, b) => (a.date + a.slot).localeCompare(b.date + b.slot));
  const shown = filter === 'done' ? list.slice(-12).reverse() : list;
  const open = bookings.filter((b) => !['completed', 'cancelled', 'report_ready'].includes(b.status));
  useGuidedAction('accept', async ({ wait, done }) => {
    const id = useGuided.getState().bookingId;
    await wait(1800);
    if (id) { accept(id); toast(t('op.accepted'), id); }
    await wait(1600);
    done();
  });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t('op.jobs.title')}</h1>
          <p className="text-muted">{t('op.jobs.sub', { n: open.length })}</p>
        </div>
        <Segmented label={t('op.jobs.filter')} value={filter} onChange={setFilter} options={[{ value: 'open', label: t('op.jobs.open') }, { value: 'done', label: t('op.jobs.done') }]} />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label={t('op.jobs.today')} value={bookings.filter((b) => b.date === isoDate(new Date())).length} icon={CalendarClock} />
        <StatCard label={t('op.jobs.acres')} value={open.reduce((a, b) => a + (farms.find((f) => f.id === b.farmId)?.areaAcres ?? 0), 0).toFixed(1)} icon={MapPin} tone="accent" />
        <StatCard label={t('op.jobs.value')} value={inr(open.reduce((a, b) => a + b.price, 0))} icon={Gauge} tone="warning" />
      </div>
      {shown.length === 0 && <Empty icon={ClipboardList} title={t('op.jobs.none')} text={t('op.jobs.noneText')} />}
      <div className="grid gap-3 xl:grid-cols-2">
        {shown.map((b) => {
          const f = farms.find((x) => x.id === b.farmId)!;
          const fr = farmers.find((x) => x.id === f.farmerId)!;
          return (
            <Card key={b.id} as="article" className="flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold">{fr.name} <span className="text-sm font-normal text-muted">· {fr.village}, {fr.district}</span></p>
                  <p className="text-sm text-muted">{CROP_EMOJI[f.crop]} {t(`crop.${f.crop}`)} · {f.areaAcres} {t('unit.acres')} · {t(`service.${b.service}`)}</p>
                  <p className="text-sm text-muted"><Clock size={13} className="mr-1 inline" aria-hidden />{dateLong(b.date)} · {t(`slot.${b.slot}`)} ({SLOT_TIME[b.slot]})</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge tone={statusTone(b.status)}>{t(`status.${b.status}`)}</Badge>
                  <span className="text-xs text-muted">{b.id} · {t(`via.${b.createdVia}`)}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {b.status === 'booked' && <Button size="sm" icon={Check} onClick={() => { accept(b.id); toast(t('op.accepted'), b.id); }}>{t('op.accept')}</Button>}
                {['booked', 'assigned'].includes(b.status) && <Button size="sm" variant="secondary" icon={CalendarClock} onClick={() => { setResch(b); setRDate(b.date); setRSlot(b.slot); }}>{t('op.reschedule')}</Button>}
                {b.status === 'assigned' && b.service !== 'spray' && <Button size="sm" variant="accent" icon={Play} onClick={() => nav(`/operator/mission/${b.id}`)}>{t('op.plan')}</Button>}
                {b.status === 'assigned' && b.service === 'spray' && <Button size="sm" variant="accent" icon={SprayCan} onClick={() => nav(`/operator/spray/${b.id}`)}>{t('op.spray')}</Button>}
                {['en_route', 'scanning', 'analysing', 'spraying'].includes(b.status) && <Button size="sm" variant="secondary" icon={Loader2} onClick={() => nav(b.service === 'spray' ? `/operator/spray/${b.id}` : `/operator/mission/${b.id}`)}>{t('op.live', { p: b.progress })}</Button>}
                {b.status === 'report_ready' && b.service === 'scan_treat' && <Button size="sm" variant="accent" icon={SprayCan} onClick={() => nav(`/operator/spray/${b.id}`)}>{t('op.spray')}</Button>}
              </div>
            </Card>
          );
        })}
      </div>
      <Sheet open={!!resch} onClose={() => setResch(null)} title={t('op.reschedule')}>
        <div className="space-y-3">
          <Field label={t('book.date')} htmlFor="rdate"><input id="rdate" type="date" className={inputCls} value={rDate} min={isoDate(new Date())} onChange={(e) => setRDate(e.target.value)} /></Field>
          <Segmented label={t('book.slot')} value={rSlot} onChange={setRSlot} options={(['morning', 'afternoon', 'evening'] as Slot[]).map((s) => ({ value: s, label: t(`slot.${s}`) }))} />
          <Button className="w-full" onClick={() => { reschedule(resch!.id, rDate, rSlot); toast(t('op.rescheduled'), `${resch!.id} · ${dateLong(rDate)}`); setResch(null); }}>{t('common.save')}</Button>
        </div>
      </Sheet>
    </div>
  );
}

export function Mission() {
  const { t } = useTranslation();
  const { id } = useParams();
  const b = useStore((s) => s.bookings.find((x) => x.id === id));
  const farm = useStore((s) => s.farms.find((f) => f.id === b?.farmId));
  const farmer = useStore((s) => s.farmers.find((f) => f.id === farm?.farmerId));
  const drone = useStore((s) => s.drones.find((d) => d.id === (b?.droneId ?? 'DR-1')));
  const scan = useStore((s) => scanById(s.scans, b?.scanId));
  const start = useStore((s) => s.startMission);
  const nav = useNavigate();
  const [alt, setAlt] = useState(30);
  const [overlap, setOverlap] = useState(70);
  const plan = useMemo(() => (farm ? lawnmowerPath(farm.boundary, alt, overlap) : null), [farm, alt, overlap]);
  useGuidedAction('mission', async ({ wait, done, alive }) => {
    await wait(2500);
    if (b && ['assigned', 'booked'].includes(b.status)) start(b.id);
    while (alive() && useStore.getState().bookings.find((x) => x.id === id)?.status !== 'report_ready') await wait(300);
    await wait(2200);
    done();
  }, !!b);
  if (!b || !farm || !plan) return <Empty title={t('track.notFound')} action={<Link to="/operator"><Button>{t('op.nav.jobs')}</Button></Link>} />;
  const running = ['en_route', 'scanning', 'analysing'].includes(b.status);
  const canStart = ['assigned', 'booked'].includes(b.status);
  const lowBattery = (drone?.batteryPct ?? 0) < plan.batteryPct + 15;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">{t('op.mission.title')}</h1>
          <p className="text-muted">{b.id} · {farmer?.name} · {CROP_EMOJI[farm.crop]} {t(`crop.${farm.crop}`)} · {farm.areaAcres} {t('unit.acres')}</p>
        </div>
        <Badge tone={statusTone(b.status)}>{t(`status.${b.status}`)}</Badge>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="relative h-[420px] overflow-hidden rounded-card border border-border lg:h-[560px]">
          <FarmMap farm={farm} path={plan.pts} dronePos={running ? along(plan.pts, b.status === 'scanning' ? b.progress / 100 : b.status === 'analysing' ? 1 : 0) : null} scan={b.status === 'report_ready' ? scan : undefined} className="h-full" />
          {b.status === 'scanning' && (
            <div className="pointer-events-none absolute inset-x-4 top-4 z-[500]">
              <div className="glass rounded-xl p-3">
                <div className="flex justify-between text-sm font-semibold"><span>{t('status.scanning')}</span><span className="tnum">{b.progress}%</span></div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2"><div className="h-full bg-accent transition-all" style={{ width: `${b.progress}%` }} /></div>
                <p className="tnum mt-1 text-xs text-muted">{t('op.mission.images', { n: Math.round((b.progress / 100) * plan.tracks * 6) })}</p>
              </div>
            </div>
          )}
          {b.status === 'analysing' && <div className="glass absolute left-4 top-4 z-[500] flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold"><Loader2 className="animate-spin text-primary" size={16} /> {t('status.analysing')}</div>}
        </div>
        <div className="space-y-3">
          <Card title={t('op.mission.params')}>
            <div className="space-y-3">
              <label className="block text-sm"><span className="flex justify-between text-muted"><span>{t('op.mission.altitude')}</span><span className="tnum font-semibold text-text">{alt} m</span></span>
                <input type="range" min={15} max={60} step={5} value={alt} disabled={!canStart} onChange={(e) => setAlt(Number(e.target.value))} className="h-10 w-full accent-[rgb(var(--primary))]" aria-label={t('op.mission.altitude')} /></label>
              <label className="block text-sm"><span className="flex justify-between text-muted"><span>{t('op.mission.overlap')}</span><span className="tnum font-semibold text-text">{overlap}%</span></span>
                <input type="range" min={50} max={85} step={5} value={overlap} disabled={!canStart} onChange={(e) => setOverlap(Number(e.target.value))} className="h-10 w-full accent-[rgb(var(--primary))]" aria-label={t('op.mission.overlap')} /></label>
            </div>
          </Card>
          <div className="grid grid-cols-2 gap-2">
            <StatCard label={t('op.mission.tracks')} value={plan.tracks} sub={`${plan.spacingM.toFixed(1)} m`} />
            <StatCard label={t('op.mission.distance')} value={`${(plan.lengthM / 1000).toFixed(2)} km`} />
            <StatCard label={t('op.mission.time')} value={`${Math.round(plan.minutes)} min`} icon={Clock} />
            <StatCard label={t('op.mission.battery')} value={`${plan.batteryPct}%`} sub={t('op.mission.of', { v: drone?.batteryPct ?? 0 })} icon={BatteryFull} tone={lowBattery ? 'disease' : 'healthy'} />
          </div>
          <p className="text-xs text-muted">{t('op.mission.simNote', { s: Math.round((MISSION.enRoute + MISSION.scan + MISSION.analyse) / 1000) })}</p>
          {canStart && <Button size="xl" variant="accent" icon={Play} className="w-full" onClick={() => { start(b.id); toast(t('op.mission.started'), b.id); }}>{t('op.mission.start')}</Button>}
          {b.status === 'report_ready' && scan && (
            <Card className="space-y-2 border-healthy/40">
              <p className="font-semibold">{t('op.mission.done', { score: scan.healthScore })}</p>
              <p className="tnum text-sm text-muted">{t('op.mission.doneLine', { h: scan.summary.healthyPct, d: scan.summary.diseasePct, w: scan.summary.waterStressPct })}</p>
              {b.service === 'scan_treat' && <Button className="w-full" icon={SprayCan} onClick={() => nav(`/operator/spray/${b.id}`)}>{t('op.spray')}</Button>}
              <Button variant="secondary" className="w-full" onClick={() => nav('/operator')}>{t('op.nav.jobs')}</Button>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

export function Spray() {
  const { t } = useTranslation();
  const { id } = useParams();
  const b = useStore((s) => s.bookings.find((x) => x.id === id));
  const farm = useStore((s) => s.farms.find((f) => f.id === b?.farmId));
  const scan = useStore((s) => scanById(s.scans, b?.scanId ?? farm?.lastScanId));
  const start = useStore((s) => s.startMission);
  const createBooking = useStore((s) => s.createBooking);
  const nav = useNavigate();
  if (!b || !farm) return <Empty title={t('track.notFound')} />;
  if (!scan) return <Empty title={t('map.noScan')} />;
  const treatAcres = treatedShare(scan.grid, scan.cells) * farm.areaAcres;
  const L_PER_ACRE = 10;
  const running = ['en_route', 'spraying'].includes(b.status);
  const sprayBooking = b.service === 'spray' ? b : null;
  const go = () => {
    let target = sprayBooking;
    if (!target) {
      target = createBooking({ farmId: farm.id, service: 'spray', date: isoDate(new Date()), slot: 'evening', via: 'app', payment: 'pay_at_visit' });
      useStore.getState().acceptBooking(target.id);
      nav(`/operator/spray/${target.id}`, { replace: true });
    }
    start(target.id, 'spray');
    toast(t('op.sprayStarted'), target.id);
  };
  const cells = scan.zones.filter((z) => z.type === 'disease' || z.type === 'pest');
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{t('op.sprayTitle')}</h1>
        <p className="text-muted">{b.id} · {CROP_EMOJI[farm.crop]} {t(`crop.${farm.crop}`)} · {farm.areaAcres} {t('unit.acres')}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="relative h-[420px] overflow-hidden rounded-card border border-border lg:h-[520px]">
          <FarmMap farm={farm} scan={scan} layer="disease" opacity={0.9} className="h-full" dronePos={running ? along(lawnmowerPath(farm.boundary, 8, 30).pts, b.progress / 100) : null} />
          {running && <div className="glass absolute left-4 top-4 z-[500] rounded-xl px-3 py-2 text-sm font-semibold">{t(`status.${b.status}`)} · <span className="tnum">{b.progress}%</span></div>}
        </div>
        <div className="space-y-3">
          <Card title={t('op.sprayZones')}>
            <ul className="space-y-2">
              {cells.length === 0 && <li className="text-sm text-muted">{t('safety.nothingToSpray')}</li>}
              {cells.map((z) => (
                <li key={z.id} className="flex items-center justify-between gap-2 rounded-xl bg-surface-2 p-2 text-sm">
                  <span className="flex items-center gap-2"><Check size={16} className="text-primary" aria-hidden />{t('zone.short', { label: z.label })} · {t(`problem.${z.problem}`)}</span>
                  <span className="tnum">{(z.areaM2 / M2_PER_ACRE).toFixed(2)} {t('unit.acre')}</span>
                </li>
              ))}
            </ul>
          </Card>
          <div className="grid grid-cols-2 gap-2">
            <StatCard label={t('op.tankTargeted')} value={`${(treatAcres * L_PER_ACRE).toFixed(1)} L`} tone="accent" icon={SprayCan} />
            <StatCard label={t('op.tankBlanket')} value={`${(farm.areaAcres * L_PER_ACRE).toFixed(0)} L`} tone="warning" />
          </div>
          <p className="rounded-xl bg-accent/10 p-3 text-sm font-semibold text-accent">{t('op.savedPct', { pct: Math.round(savingsPct(farm.areaAcres, treatAcres)) })}</p>
          {b.status === 'completed' && sprayBooking ? (
            <p className="rounded-xl bg-healthy/10 p-3 font-semibold text-healthy">{t('op.sprayDone')}</p>
          ) : (
            <Button size="xl" variant="accent" icon={SprayCan} className="w-full" disabled={running || cells.length === 0} loading={running} onClick={go}>{t('op.sprayStart')}</Button>
          )}
        </div>
      </div>
    </div>
  );
}

interface Item extends DroneImageInput { status: 'queued' | 'analysing' | 'done'; result?: DetectionResult }
export function UploadAnalyse() {
  const { t } = useTranslation();
  const aiMode = useStore((s) => s.settings.aiMode);
  const apiBase = useStore((s) => s.settings.apiBase);
  const [crop, setCrop] = useState<Crop>('tomato');
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const addFiles = useCallback((files: FileList | File[]) => {
    const imgs = [...files].filter((f) => f.type.startsWith('image/')).slice(0, 20);
    setItems((x) => [...x, ...imgs.map((f) => ({ id: uid('I'), url: URL.createObjectURL(f), name: f.name, crop, status: 'queued' as const }))]);
  }, [crop]);
  const run = async () => {
    const todo = items.filter((i) => i.status !== 'done');
    if (!todo.length) return;
    setBusy(true); setError(null); setProgress(0);
    setItems((x) => x.map((i) => (i.status === 'queued' ? { ...i, status: 'analysing' } : i)));
    try {
      const res = await getAnalyzer(aiMode, apiBase).analyzeImages(todo, (d, n) => setProgress(d / n));
      setItems((x) => x.map((i) => { const r = res.find((y) => y.imageId === i.id); return r ? { ...i, status: 'done', result: r } : i; }));
      const n = res.reduce((a, r) => a + r.detections.length, 0);
      toast(t('op.up.done'), t('op.up.doneBody', { n, images: res.length }));
    } catch (e) {
      setError((e as Error).message);
      setItems((x) => x.map((i) => (i.status === 'analysing' ? { ...i, status: 'queued' } : i)));
    } finally { setBusy(false); }
  };
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{t('op.up.title')}</h1>
        <p className="text-muted">{t('op.up.sub')}</p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('farms.crop')} htmlFor="upcrop">
          <select id="upcrop" value={crop} onChange={(e) => setCrop(e.target.value as Crop)} className={clsx(inputCls, 'w-48')}>{CROPS.map((c) => <option key={c} value={c}>{t(`crop.${c}`)}</option>)}</select>
        </Field>
        <Button variant="secondary" icon={Plus} onClick={() => setItems((x) => [...x, ...sampleInputs(crop).map((s) => ({ ...s, status: 'queued' as const }))])}>{t('op.up.samples')}</Button>
      </div>
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
        className={clsx('flex flex-col items-center gap-2 rounded-card border-2 border-dashed p-8 text-center transition-colors', drag ? 'border-primary bg-primary/10' : 'border-border bg-surface')}
      >
        <Upload size={36} className="text-primary" aria-hidden />
        <p className="font-semibold">{t('op.up.drop')}</p>
        <p className="text-sm text-muted">{t('op.up.dropSub')}</p>
        <input ref={input} id="files" type="file" accept="image/*" multiple className="sr-only" onChange={(e) => e.target.files && addFiles(e.target.files)} />
        <Button variant="secondary" onClick={() => input.current?.click()}>{t('op.up.choose')}</Button>
      </div>
      {items.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <Button size="lg" icon={busy ? undefined : Play} loading={busy} disabled={!items.some((i) => i.status !== 'done')} onClick={run}>{t('op.up.analyse', { n: items.filter((i) => i.status !== 'done').length })}</Button>
          <Button variant="ghost" onClick={() => setItems([])}>{t('op.up.clear')}</Button>
          {busy && <div className="h-2 min-w-[160px] flex-1 overflow-hidden rounded-full bg-surface-2"><motion.div className="h-full bg-primary" animate={{ width: `${progress * 100}%` }} /></div>}
        </div>
      )}
      {error && <p role="alert" className="rounded-xl bg-disease/10 p-3 text-sm text-disease">{t('op.up.error', { msg: error })}</p>}
      <p className="text-xs text-muted">{aiMode === 'mock' ? t('op.up.mockNote') : t('op.up.apiNote', { url: apiBase })}</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((i) => (
          <Card key={i.id} as="article" className="space-y-2 p-3">
            <BoxedImage url={i.url} detections={i.result?.detections ?? []} alt={i.name} />
            <p className="truncate text-sm font-medium" title={i.name}>{i.name}</p>
            {i.status === 'queued' && <Badge>{t('op.up.queued')}</Badge>}
            {i.status === 'analysing' && <Badge tone="water" icon={Loader2}>{t('status.analysing')}</Badge>}
            {i.status === 'done' && i.result && (i.result.healthy ? <Badge tone="healthy">{t('op.up.healthy')}</Badge> : (
              <ul className="space-y-2">
                {i.result.detections.map((d) => (
                  <li key={d.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-sm"><span className="font-medium">{t(`problem.${d.problem}`)}</span><SeverityBadge s={d.severity} /></div>
                    <ConfidenceBar value={d.confidence} />
                  </li>
                ))}
              </ul>
            ))}
          </Card>
        ))}
      </div>
    </div>
  );
}

export function Fleet() {
  const { t } = useTranslation();
  const drones = useStore((s) => s.drones);
  const operators = useStore((s) => s.operators);
  const icon = { available: BatteryFull, in_mission: Plane, charging: BatteryCharging, maintenance: Wrench } as const;
  const tone = { available: 'healthy', in_mission: 'water', charging: 'warning', maintenance: 'disease' } as const;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('op.fleet.title')}</h1>
      <div className="grid gap-3 md:grid-cols-3">
        {drones.map((d) => {
          const I = icon[d.status];
          const op = operators.find((o) => o.droneId === d.id);
          return (
            <Card key={d.id} as="article" className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div><p className="font-semibold">{d.name}</p><p className="text-xs text-muted">{d.model}</p></div>
                <Badge tone={tone[d.status]} icon={I}>{t(`drone.${d.status}`)}</Badge>
              </div>
              <div>
                <div className="flex justify-between text-sm"><span className="text-muted">{t('op.fleet.battery')}</span><span className="tnum font-semibold">{d.batteryPct}%</span></div>
                <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-surface-2"><div className={clsx('h-full rounded-full', d.batteryPct < 25 ? 'bg-disease' : d.batteryPct < 50 ? 'bg-warning' : 'bg-healthy')} style={{ width: `${d.batteryPct}%` }} /></div>
                {d.batteryPct < 25 && <p className="mt-1 flex items-center gap-1 text-xs text-disease"><BatteryLow size={14} aria-hidden /> {t('op.fleet.low')}</p>}
              </div>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <div><dt className="text-xs text-muted">{t('op.fleet.lastService')}</dt><dd>{dateLong(d.lastService)}</dd></div>
                <div><dt className="text-xs text-muted">{t('op.fleet.nextService')}</dt><dd>{dateLong(d.nextService)}</dd></div>
                <div className="col-span-2"><dt className="text-xs text-muted">{t('op.fleet.operator')}</dt><dd>{op ? `${op.name} · ★ ${op.rating}` : t('op.fleet.unassigned')}</dd></div>
              </dl>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
