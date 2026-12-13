import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MapPin, PenTool, Plus, Save } from 'lucide-react';
import { useFarmer, useMyFarms, useStore, scanById } from '@/store';
import { Badge, Button, Card, Field, inputCls, Segmented, toast } from '@/components/ui';
import { DrawMap } from '@/components/maps';
import { CROPS } from '@/services/ai/catalog';
import { polygonAcres, rectangleAround, centroid } from '@/lib/geo';
import { isoDate, addDays } from '@/lib/format';
import type { Crop, Polygon } from '@/types';
import { CROP_EMOJI, PageTitle } from './common';
import { healthLabel } from '@/services/ai/health';

export default function Farms() {
  const { t } = useTranslation();
  const farms = useMyFarms();
  const scans = useStore((s) => s.scans);
  const select = useStore((s) => s.selectFarm);
  const nav = useNavigate();
  return (
    <div>
      <PageTitle title={t('farms.title')} sub={t('farms.sub', { n: farms.length })} />
      <div className="space-y-3">
        {farms.map((f) => {
          const s = scanById(scans, f.lastScanId);
          const lab = s ? healthLabel(s.healthScore) : null;
          return (
            <Card key={f.id} as="article">
              <div className="flex items-center gap-3">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-surface-2 text-3xl" aria-hidden>{CROP_EMOJI[f.crop]}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{t(`crop.${f.crop}`)} · {f.areaAcres} {t('unit.acres')}</p>
                  <p className="text-sm text-muted">{t('farms.sown', { date: f.sowingDate })}</p>
                  {s ? <Badge tone={lab === 'healthy' ? 'healthy' : lab === 'attention' ? 'warning' : 'disease'}>{t('farms.score', { score: s.healthScore })}</Badge> : <Badge>{t('home.noScan')}</Badge>}
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={() => { select(f.id); nav(`/farmer/map/${f.id}`); }}>{t('farms.viewMap')}</Button>
                <Button onClick={() => { select(f.id); nav(`/farmer/book?farm=${f.id}`); }}>{t('home.book')}</Button>
              </div>
            </Card>
          );
        })}
      </div>
      <Link to="/farmer/farms/new" className="mt-4 block"><Button size="xl" variant="secondary" icon={Plus} className="w-full">{t('farms.add')}</Button></Link>
    </div>
  );
}

export function AddFarm() {
  const { t } = useTranslation();
  const farmer = useFarmer();
  const myFarms = useMyFarms();
  const addFarm = useStore((s) => s.addFarm);
  const nav = useNavigate();
  const start = myFarms[0] ? centroid(myFarms[0].boundary) : [85.5885, 25.2768];
  const [mode, setMode] = useState<'draw' | 'pin'>('draw');
  const [polygon, setPolygon] = useState<Polygon>();
  const [pin, setPin] = useState<[number, number]>();
  const [acres, setAcres] = useState('1.0');
  const [crop, setCrop] = useState<Crop>('tomato');
  const [sowing, setSowing] = useState(isoDate(addDays(new Date(), -30)));
  const [satellite, setSatellite] = useState(true);
  const onPin = useCallback((p: [number, number]) => setPin(p), []);
  const onPolygon = useCallback((p: Polygon) => setPolygon(p), []);
  const boundary: Polygon | undefined = mode === 'draw' ? polygon : pin ? rectangleAround([pin[1], pin[0]], Number(acres) || 0.5) : undefined;
  const area = boundary ? (mode === 'draw' ? polygonAcres(boundary) : Number(acres)) : 0;
  const valid = !!boundary && area >= 0.1 && area <= 50;
  const save = () => {
    if (!boundary) return;
    const id = addFarm({ name: `${farmer.village} – ${crop}`, crop, sowingDate: sowing, areaAcres: Math.round(area * 100) / 100, boundary });
    toast(t('farms.saved'), t('farms.savedBody', { acres: area.toFixed(2) }));
    nav(`/farmer/book?farm=${id}`);
  };
  return (
    <div className="space-y-4">
      <PageTitle title={t('farms.add')} back="/farmer/farms" />
      <Segmented label={t('farms.method')} value={mode} onChange={setMode} options={[{ value: 'draw', label: t('farms.draw'), icon: PenTool }, { value: 'pin', label: t('farms.pin'), icon: MapPin }]} />
      <p className="text-sm text-muted">{mode === 'draw' ? t('farms.drawHelp') : t('farms.pinHelp')}</p>
      <DrawMap className="h-72 overflow-hidden rounded-card border border-border" center={[start[1], start[0]]} polygon={boundary} pin={mode === 'pin' ? pin : undefined} mode={mode} onPolygon={onPolygon} onPin={onPin} satellite={satellite} />
      <label className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" checked={satellite} onChange={(e) => setSatellite(e.target.checked)} className="h-5 w-5 accent-[rgb(var(--primary))]" /> {t('map.satellite')}</label>
      {mode === 'pin' && (
        <Field label={t('farms.acres')} htmlFor="acres"><input id="acres" type="number" step="0.1" min="0.1" max="50" inputMode="decimal" className={inputCls} value={acres} onChange={(e) => setAcres(e.target.value)} /></Field>
      )}
      {boundary && <p className="tnum rounded-xl bg-surface-2 p-3 text-sm">{t('farms.area', { acres: area.toFixed(2), m2: Math.round(area * 4046.86).toLocaleString('en-IN') })}</p>}
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-muted">{t('farms.crop')}</legend>
        <div className="grid grid-cols-4 gap-2">
          {CROPS.map((c) => (
            <button key={c} onClick={() => setCrop(c)} aria-pressed={crop === c} className={`flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-2xl border-2 text-xs font-medium ${crop === c ? 'border-primary bg-primary/10' : 'border-border bg-surface'}`}>
              <span className="text-2xl" aria-hidden>{CROP_EMOJI[c]}</span>{t(`crop.${c}`)}
            </button>
          ))}
        </div>
      </fieldset>
      <Field label={t('farms.sowing')} htmlFor="sowing"><input id="sowing" type="date" className={inputCls} value={sowing} max={isoDate(new Date())} onChange={(e) => setSowing(e.target.value)} /></Field>
      <Button size="xl" icon={Save} className="w-full" disabled={!valid} onClick={save}>{t('farms.save')}</Button>
      {!boundary && <p className="text-center text-sm text-muted">{t('farms.needBoundary')}</p>}
    </div>
  );
}
