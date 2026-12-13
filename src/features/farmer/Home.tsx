import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CalendarClock, ChevronRight, Droplets, Mic, Plane, Thermometer, Wind } from 'lucide-react';
import { useFarmer, useMyFarms, useStore, scanById } from '@/store';
import { Badge, Button, Card, Empty } from '@/components/ui';
import { HealthRing } from '@/components/viz';
import { useWeather } from '@/hooks/useWeather';
import { evaluateSpray } from '@/services/weather/safety';
import { centroid } from '@/lib/geo';
import { dateLong } from '@/lib/format';
import { TREATMENTS } from '@/services/ai/catalog';
import { CROP_EMOJI } from './common';
import { HealthExplain } from './HealthExplain';

export default function Home() {
  const { t } = useTranslation();
  const farmer = useFarmer();
  const farms = useMyFarms();
  const farmId = useStore((s) => s.session.farmId);
  const selectFarm = useStore((s) => s.selectFarm);
  const scans = useStore((s) => s.scans);
  const bookings = useStore((s) => s.bookings);
  const thresholds = useStore((s) => s.settings.thresholds);
  const farm = farms.find((f) => f.id === farmId) ?? farms[0];
  const scan = scanById(scans, farm?.lastScanId);
  const [lng, lat] = farm ? centroid(farm.boundary) : [85.5, 25.3];
  const w = useWeather(lat, lng);
  const safety = w.now ? evaluateSpray(w.now, thresholds) : null;
  const [explain, setExplain] = useState(false);
  const active = bookings.filter((b) => farms.some((f) => f.id === b.farmId) && !['completed', 'cancelled'].includes(b.status)).slice(-2).reverse();
  const hour = new Date().getHours();
  const alerts = (scan?.zones ?? []).filter((z) => z.type !== 'healthy');
  if (!farm) return <Empty title={t('farms.none')} action={<Link to="/farmer/farms/new"><Button>{t('farms.add')}</Button></Link>} />;
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-muted">{t(hour < 12 ? 'home.morning' : hour < 17 ? 'home.afternoon' : 'home.evening')}</p>
        <h1 className="text-2xl font-bold">{farmer.name.split(' ')[0]} {t('home.ji')} 👋</h1>
      </div>
      {farms.length > 1 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label={t('home.chooseFarm')}>
          {farms.map((f) => (
            <button key={f.id} role="tab" aria-selected={f.id === farm.id} onClick={() => selectFarm(f.id)} className={`min-h-[44px] shrink-0 rounded-full border px-4 text-sm font-medium ${f.id === farm.id ? 'border-primary bg-primary/15 text-primary' : 'border-border bg-surface text-muted'}`}>
              {CROP_EMOJI[f.crop]} {t(`crop.${f.crop}`)} · {f.areaAcres} {t('unit.acre')}
            </button>
          ))}
        </div>
      )}
      <Card>
        <div className="flex items-center gap-4">
          {scan ? <HealthRing score={scan.healthScore} size={120} onClick={() => setExplain(true)} /> : <div className="grid h-[120px] w-[120px] place-items-center rounded-full border-4 border-dashed border-border text-center text-xs text-muted">{t('home.noScan')}</div>}
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-lg font-semibold">{CROP_EMOJI[farm.crop]} {t(`crop.${farm.crop}`)}</p>
            <p className="text-sm text-muted">{farm.areaAcres} {t('unit.acres')} · {farmer.village}</p>
            {scan && <p className="text-sm text-muted">{t('home.lastScan', { date: dateLong(scan.completedAt) })}</p>}
            <Link to={`/farmer/map/${farm.id}`} className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-primary">{t('home.openMap')} <ChevronRight size={16} /></Link>
          </div>
        </div>
      </Card>

      <Link to="/farmer/safety" className="flex items-center gap-3 rounded-card border border-border bg-surface p-3" aria-label={t('home.weatherAria')}>
        {w.now ? (
          <>
            <div className="grid flex-1 grid-cols-3 gap-2 text-center text-sm">
              <span className="flex flex-col items-center"><Thermometer size={18} className="text-warning" aria-hidden /><span className="tnum font-semibold">{Math.round(w.now.tempC)}°C</span></span>
              <span className="flex flex-col items-center"><Wind size={18} className="text-water" aria-hidden /><span className="tnum font-semibold">{Math.round(w.now.windKmh)} km/h</span></span>
              <span className="flex flex-col items-center"><Droplets size={18} className="text-water" aria-hidden /><span className="tnum font-semibold">{Math.round(w.now.rainProb6h)}%</span></span>
            </div>
            {safety && <Badge tone={safety.level === 'safe' ? 'healthy' : safety.level === 'caution' ? 'warning' : 'disease'}>{t('home.spray', { level: t(`safety.level.${safety.level}`) })}</Badge>}
          </>
        ) : (
          <p className="text-sm text-muted">{t('common.loading')}</p>
        )}
      </Link>

      <div className="grid grid-cols-2 gap-3">
        <Link to="/farmer/book"><Button size="xl" icon={Plane} className="w-full">{t('home.book')}</Button></Link>
        <Link to="/farmer/voice"><Button size="xl" variant="secondary" icon={Mic} className="w-full">{t('home.speak')}</Button></Link>
      </div>

      {active.map((b) => (
        <Link key={b.id} to={`/farmer/track/${b.id}`} className="flex items-center gap-3 rounded-card border border-primary/40 bg-primary/10 p-3">
          <CalendarClock className="text-primary" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{t(`service.${b.service}`)} · {b.id}</p>
            <p className="text-sm text-muted">{t(`status.${b.status}`)}{b.status === 'scanning' ? ` · ${b.progress}%` : ''}</p>
          </div>
          <ChevronRight size={18} />
        </Link>
      ))}

      <section aria-labelledby="alerts-h" className="space-y-2">
        <h2 id="alerts-h" className="text-base font-semibold">{t('home.alerts')}</h2>
        {alerts.length === 0 ? (
          <p className="rounded-card border border-border bg-surface p-3 text-sm text-muted">{t('home.noAlerts')}</p>
        ) : (
          alerts.map((z) => (
            <Link key={z.id} to={`/farmer/map/${farm.id}?zone=${z.id}`} className="flex items-start gap-3 rounded-card border border-border bg-surface p-3">
              <AlertTriangle className={z.type === 'water' ? 'text-water' : z.type === 'pest' ? 'text-warning' : 'text-disease'} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{t('home.alert', { problem: t(`problem.${z.problem}`), zone: z.label })}</p>
                <p className="text-sm text-muted">{t('home.actWithin', { days: TREATMENTS[z.problem ?? 'water_stress'].actWithinDays })}</p>
              </div>
              <ChevronRight size={18} className="mt-0.5" />
            </Link>
          ))
        )}
      </section>
      {scan && <HealthExplain open={explain} onClose={() => setExplain(false)} scan={scan} />}
    </div>
  );
}
