import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarCheck, Droplets, RefreshCw, SprayCan, Thermometer, Wind, Waves } from 'lucide-react';
import { useMyFarms, useStore, scanById } from '@/store';
import { Badge, Button, Card, Skeleton, toast } from '@/components/ui';
import { SafetyGauge } from '@/components/viz';
import { useWeather } from '@/hooks/useWeather';
import { bestWindow, evaluateSpray } from '@/services/weather/safety';
import { centroid } from '@/lib/geo';
import { isoDate, time, dateShort } from '@/lib/format';
import { treatedShare } from '@/services/ai/health';
import { useGuided, useGuidedAction } from '@/features/demo/guided';
import { PageTitle } from './common';

export default function Safety() {
  const { t } = useTranslation();
  const farms = useMyFarms();
  const farmId = useStore((s) => s.session.farmId);
  const farm = farms.find((f) => f.id === farmId) ?? farms[0];
  const thresholds = useStore((s) => s.settings.thresholds);
  const scans = useStore((s) => s.scans);
  const bookings = useStore((s) => s.bookings);
  const createBooking = useStore((s) => s.createBooking);
  const nav = useNavigate();
  const [lng, lat] = centroid(farm.boundary);
  const w = useWeather(lat, lng);
  const res = w.now ? evaluateSpray(w.now, thresholds) : null;
  const win = w.hours ? bestWindow(w.hours, thresholds) : null;
  const scan = scanById(scans, farm.lastScanId);
  const treatAcres = scan ? treatedShare(scan.grid, scan.cells) * farm.areaAcres : 0;
  const existing = bookings.find((b) => b.farmId === farm.id && b.service === 'spray' && b.status !== 'completed' && b.status !== 'cancelled');
  const [booked, setBooked] = useState<string | null>(null);
  const book = () => {
    const when = win ? new Date(win.start) : new Date();
    const h = when.getHours();
    const b = createBooking({ farmId: farm.id, service: 'spray', date: isoDate(when), slot: h < 11 ? 'morning' : h < 15 ? 'afternoon' : 'evening', via: 'app', payment: 'pay_at_visit' });
    useStore.setState((s) => ({ bookings: s.bookings.map((x) => (x.id === b.id ? { ...x, treatedAreaM2: treatAcres * 4046.86 } : x)) }));
    setBooked(b.id);
    toast(t('safety.booked'), t('safety.bookedBody', { acres: treatAcres.toFixed(2), id: b.id }));
    return b;
  };
  useGuidedAction('safety', async ({ wait, done }) => {
    await wait(4000);
    const b = book();
    useGuided.getState().set({ sprayId: b.id });
    await wait(2500);
    done();
  }, !!res);
  const tone = res?.level === 'safe' ? 'healthy' : res?.level === 'caution' ? 'warning' : 'disease';
  return (
    <div className="space-y-4">
      <PageTitle title={t('safety.title')} sub={t('safety.sub')} back="/farmer" />
      <Card>
        {!w.now ? (
          <div className="space-y-3"><Skeleton className="mx-auto h-32 w-48" /><Skeleton className="h-16" /></div>
        ) : (
          <div className="space-y-4">
            <SafetyGauge level={res!.level} />
            <ul className="space-y-1.5">
              {res!.reasons.map((r) => <li key={r.key} className="flex items-start gap-2 text-sm"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: `rgb(var(--${tone}))` }} />{t(r.key, r.params)}</li>)}
            </ul>
            <div className="grid grid-cols-2 gap-2">
              <Metric icon={Wind} label={t('weather.wind')} value={`${Math.round(w.now.windKmh)} km/h`} sub={t('weather.gust', { v: Math.round(w.now.gustKmh) })} />
              <Metric icon={Droplets} label={t('weather.rain6')} value={`${Math.round(w.now.rainProb6h)}%`} />
              <Metric icon={Thermometer} label={t('weather.temp')} value={`${Math.round(w.now.tempC)}°C`} />
              <Metric icon={Waves} label={t('weather.humidity')} value={`${Math.round(w.now.humidity)}%`} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <Badge tone={w.now.source === 'live' ? 'primary' : 'muted'}>{w.now.source === 'live' ? t('weather.live') : w.fallback ? t('weather.fallback') : t('weather.mock')}</Badge>
              <button onClick={() => w.refresh()} className="inline-flex min-h-[40px] items-center gap-1 font-semibold text-primary"><RefreshCw size={14} aria-hidden /> {t('common.refresh')}</button>
            </div>
          </div>
        )}
      </Card>
      {win && (
        <Card className="flex items-center gap-3">
          <CalendarCheck className="shrink-0 text-primary" aria-hidden />
          <div>
            <p className="text-sm text-muted">{t('safety.bestWindow')}</p>
            <p className="font-semibold">{dateShort(win.start)} · {time(win.start)}–{time(win.end)} <Badge tone={win.level === 'safe' ? 'healthy' : 'warning'}>{t(`safety.level.${win.level}`)}</Badge></p>
          </div>
        </Card>
      )}
      <p className="text-xs text-muted">{t('safety.disclaimer')}</p>
      {booked || existing ? (
        <div className="space-y-2 rounded-card border border-primary/40 bg-primary/10 p-4">
          <p className="font-semibold">{t('safety.alreadyBooked', { id: booked ?? existing!.id })}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => nav(`/farmer/track/${booked ?? existing!.id}`)}>{t('book.track')}</Button>
            <Link to="/farmer/history"><Button className="w-full">{t('nav.history')}</Button></Link>
          </div>
        </div>
      ) : (
        <>
          <Button size="xl" icon={SprayCan} className="w-full" disabled={!res || res.level === 'unsafe' || treatAcres === 0} onClick={book}>
            {t('safety.book', { acres: treatAcres.toFixed(2) })}
          </Button>
          {res?.level === 'unsafe' && <p className="text-center text-sm text-disease">{t('safety.unsafeBlocked')}</p>}
          {treatAcres === 0 && <p className="text-center text-sm text-muted">{t('safety.nothingToSpray')}</p>}
        </>
      )}
    </div>
  );
}
function Metric({ icon: I, label, value, sub }: { icon: typeof Wind; label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl bg-surface-2 p-3">
      <p className="flex items-center gap-1.5 text-xs text-muted"><I size={14} aria-hidden /> {label}</p>
      <p className="tnum text-lg font-bold">{value}</p>
      {sub && <p className="text-xs text-muted">{sub}</p>}
    </div>
  );
}
