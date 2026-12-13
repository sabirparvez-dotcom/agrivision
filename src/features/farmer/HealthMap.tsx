import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Columns2, Layers, Microscope } from 'lucide-react';
import { useStore, farmScans } from '@/store';
import { Button, Empty, Segmented, Sheet, Badge } from '@/components/ui';
import { HealthRing, ZoneChip, SeverityBadge, ConfidenceBar, BoxedImage, ZONE_ICON } from '@/components/viz';
import { FarmMap, type Layer } from '@/components/maps';
import { M2_PER_ACRE } from '@/lib/geo';
import { dateShort } from '@/lib/format';
import { TREATMENTS } from '@/services/ai/catalog';
import type { Zone } from '@/types';
import { useGuidedAction } from '@/features/demo/guided';
import { CROP_EMOJI } from './common';
import { HealthExplain } from './HealthExplain';

export default function HealthMap() {
  const { t } = useTranslation();
  const { farmId } = useParams();
  const [sp] = useSearchParams();
  const farm = useStore((s) => s.farms.find((f) => f.id === farmId));
  const allScans = useStore((s) => s.scans);
  const scans = useMemo(() => (farm ? farmScans(allScans, farm.id) : []), [allScans, farm]);
  const scan = scans[scans.length - 1];
  const prev = scans[scans.length - 2];
  const [layer, setLayer] = useState<Layer>('all');
  const [opacity, setOpacity] = useState(0.8);
  const [compare, setCompare] = useState(false);
  const [ratio, setRatio] = useState(0.5);
  const [satellite, setSatellite] = useState(true);
  const [zone, setZone] = useState<Zone | null>(null);
  const [explain, setExplain] = useState(false);
  useEffect(() => {
    const z = sp.get('zone');
    if (z && scan) setZone(scan.zones.find((x) => x.id === z) ?? null);
  }, [sp, scan]);
  const onCell = useCallback((idx: number) => {
    if (!scan) return;
    const z = scan.zones.find((x) => x.cellIdx.includes(idx));
    if (z) setZone(z);
    else {
      const quad = (Math.floor(idx / scan.grid.cols) < scan.grid.rows / 2 ? (idx % scan.grid.cols < scan.grid.cols / 2 ? 'A' : 'B') : idx % scan.grid.cols < scan.grid.cols / 2 ? 'C' : 'D');
      setZone({ id: `healthy-${quad}`, label: quad, type: 'healthy', cellIdx: [], areaM2: 0, severity: 'low', confidence: 0.95, detectionIds: [] });
    }
  }, [scan]);
  const onZone = useCallback((id: string) => setZone(scan?.zones.find((z) => z.id === id) ?? null), [scan]);
  useGuidedAction('report', async ({ wait, done }) => {
    await wait(3500);
    const z = scan?.zones.find((x) => x.type === 'disease');
    if (z) setZone(z);
    await wait(5500);
    setZone(null);
    done();
  }, !!scan);

  if (!farm) return <Empty title={t('track.notFound')} />;
  if (!scan) return <Empty icon={Microscope} title={t('map.noScan')} text={t('map.noScanText')} action={<Link to={`/farmer/book?farm=${farm.id}`}><Button>{t('home.book')}</Button></Link>} />;
  const s = scan.summary;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <HealthRing score={scan.healthScore} size={96} onClick={() => setExplain(true)} />
        <div className="min-w-0">
          <h1 className="text-xl font-bold leading-tight">{t('map.title')}</h1>
          <p className="text-sm text-muted">{CROP_EMOJI[farm.crop]} {t(`crop.${farm.crop}`)} · {farm.areaAcres} {t('unit.acres')} · {dateShort(scan.completedAt)}</p>
          <button onClick={() => setExplain(true)} className="min-h-[36px] text-sm font-semibold text-primary">{t('map.whatScore')}</button>
        </div>
      </div>
      <div className="flex flex-wrap gap-2" aria-label={t('map.legend')}>
        <ZoneChip type="healthy" pct={s.healthyPct} />
        <ZoneChip type="disease" pct={s.diseasePct} />
        <ZoneChip type="water" pct={s.waterStressPct} />
        {s.pestPct > 0 && <ZoneChip type="pest" pct={s.pestPct} />}
      </div>
      <Segmented label={t('map.layers')} value={layer} onChange={setLayer} options={[
        { value: 'all', label: t('map.all'), icon: Layers },
        { value: 'disease', label: t('zone.disease') },
        { value: 'water', label: t('zone.water') },
        { value: 'pest', label: t('zone.pest') },
      ]} />
      <div className="relative h-[340px] overflow-hidden rounded-card border border-border">
        <FarmMap farm={farm} scan={scan} compare={compare ? prev : undefined} compareRatio={ratio} layer={layer} opacity={opacity} satellite={satellite} onCell={onCell} onZone={onZone} className="h-full" />
        {compare && prev && (
          <div className="pointer-events-none absolute inset-y-0 z-[500] w-0.5 bg-white shadow" style={{ left: `${ratio * 100}%` }}>
            <span className="glass absolute left-2 top-2 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold">{t('map.after')} · {dateShort(scan.completedAt)}</span>
            <span className="glass absolute right-2 top-2 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold">{t('map.before')} · {dateShort(prev.completedAt)}</span>
          </div>
        )}
        <p className="glass pointer-events-none absolute bottom-2 left-2 z-[500] rounded-full px-2.5 py-1 text-[11px]">{t('map.tapHint')}</p>
      </div>
      <div className="space-y-3 rounded-card border border-border bg-surface p-3">
        <label className="flex items-center gap-3 text-sm">
          <span className="w-24 shrink-0 text-muted">{t('map.opacity')}</span>
          <input type="range" min={0.2} max={1} step={0.05} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="h-11 flex-1 accent-[rgb(var(--primary))]" aria-label={t('map.opacity')} />
        </label>
        {prev ? (
          <div className="space-y-2">
            <Button variant={compare ? 'primary' : 'secondary'} icon={Columns2} className="w-full" onClick={() => setCompare(!compare)} aria-pressed={compare}>{compare ? t('map.compareOff') : t('map.compare')}</Button>
            {compare && (
              <label className="flex items-center gap-3 text-sm">
                <span className="w-24 shrink-0 text-muted">{t('map.slider')}</span>
                <input type="range" min={0} max={1} step={0.01} value={ratio} onChange={(e) => setRatio(Number(e.target.value))} className="h-11 flex-1 accent-[rgb(var(--primary))]" aria-label={t('map.slider')} />
              </label>
            )}
            {compare && <p className="text-xs text-muted">{t('map.compareText', { a: prev.healthScore, b: scan.healthScore })}</p>}
          </div>
        ) : null}
        <label className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" checked={satellite} onChange={(e) => setSatellite(e.target.checked)} className="h-5 w-5 accent-[rgb(var(--primary))]" /> {t('map.satellite')}</label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Link to={`/farmer/detections/${scan.id}`}><Button variant="secondary" className="w-full" icon={Microscope}>{t('map.detections')}</Button></Link>
        <Link to={`/farmer/treatment/${scan.id}`}><Button className="w-full" icon={ArrowRight}>{t('map.treatment')}</Button></Link>
      </div>
      <ZoneSheet zone={zone} onClose={() => setZone(null)} scanId={scan.id} farmAcres={farm.areaAcres} detections={scan.detections} />
      <HealthExplain open={explain} onClose={() => setExplain(false)} scan={scan} />
    </div>
  );
}

function ZoneSheet({ zone, onClose, scanId, farmAcres, detections }: { zone: Zone | null; onClose: () => void; scanId: string; farmAcres: number; detections: import('@/types').Detection[] }) {
  const { t } = useTranslation();
  if (!zone) return <Sheet open={false} onClose={onClose} title=""><span /></Sheet>;
  const I = ZONE_ICON[zone.type];
  const dets = detections.filter((d) => zone.detectionIds.includes(d.id));
  const acres = zone.areaM2 / M2_PER_ACRE;
  const tr = zone.problem ? TREATMENTS[zone.problem] : null;
  return (
    <Sheet open={!!zone} onClose={onClose} title={t('zone.title', { label: zone.label })}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={zone.type === 'healthy' ? 'healthy' : zone.type === 'water' ? 'water' : zone.type === 'pest' ? 'warning' : 'disease'} icon={I}>{t(`zone.${zone.type}`)}</Badge>
          {zone.type !== 'healthy' && <SeverityBadge s={zone.severity} />}
        </div>
        {zone.type === 'healthy' ? (
          <p>{t('zone.healthyText')}</p>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-xl bg-surface-2 p-2"><dt className="text-xs text-muted">{t('zone.problem')}</dt><dd className="font-semibold">{t(`problem.${zone.problem}`)}</dd></div>
              <div className="rounded-xl bg-surface-2 p-2"><dt className="text-xs text-muted">{t('zone.area')}</dt><dd className="tnum font-semibold">{acres.toFixed(2)} {t('unit.acre')} · {Math.round(zone.areaM2).toLocaleString('en-IN')} m²</dd></div>
              <div className="col-span-2 rounded-xl bg-surface-2 p-2"><dt className="mb-1 text-xs text-muted">{t('det.confidenceLabel')}</dt><dd><ConfidenceBar value={zone.confidence} /></dd></div>
            </dl>
            <p className="text-sm">{t(`problemDesc.${zone.problem}`)}</p>
            {dets[0] && <BoxedImage url={dets[0].imageUrl} detections={dets.filter((d) => d.imageId === dets[0].imageId)} alt={t('det.photoAlt', { problem: t(`problem.${zone.problem}`) })} />}
            {tr && (
              <div className="rounded-xl border border-primary/40 bg-primary/10 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">{t('zone.action')}</p>
                <p className="font-medium">{t(`treat.${zone.problem}.what`)}</p>
                <p className="mt-1 text-sm text-muted">{t('zone.actWithin', { days: tr.actWithinDays, pct: Math.round(((farmAcres - acres) / farmAcres) * 100) })}</p>
              </div>
            )}
            <Link to={`/farmer/treatment/${scanId}`} onClick={onClose}><Button size="lg" className="w-full" icon={ArrowRight}>{t('map.treatment')}</Button></Link>
          </>
        )}
      </div>
    </Sheet>
  );
}
