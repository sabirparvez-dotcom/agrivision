import { Suspense, useMemo, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts';
import { AlertTriangle, CalendarRange, FileDown, IndianRupee, LayoutDashboard, Leaf, MapPinned, MessageCircle, MessageSquare, Route, Settings2, SprayCan, Upload, Users, Bug } from 'lucide-react';
import clsx from 'clsx';
import { useStore } from '@/store';
import { Badge, Button, Card, Empty, Field, inputCls, PageSkeleton, toast } from '@/components/ui';
import { StatCard } from '@/components/viz';
import { DistrictMap } from '@/components/maps';
import { centroid } from '@/lib/geo';
import { addDays, inr, isoDate, dateLong, time } from '@/lib/format';
import { priceFor, DEFAULT_RATES } from '@/services/pricing';
import { SettingsPanel } from '@/features/farmer/Profile';
import { CROP_EMOJI } from '@/features/farmer/common';
import type { Farm, Rates, Slot } from '@/types';
import i18n from '@/i18n';
import { kpis, outbreaks, parseCsv, planRoute, revenueByPlan, scoreDistribution, topDiseases, weeklyScans } from './analytics';
import { exportReport } from './pdf';

const tip = { contentStyle: { background: 'rgb(var(--surface))', border: '1px solid rgb(var(--border))', borderRadius: 12, color: 'rgb(var(--text))' } };
const axis = { tick: { fill: 'rgb(var(--muted))', fontSize: 12 } };

export function AdminLayout() {
  const { t } = useTranslation();
  const items = [
    { to: '/admin', icon: LayoutDashboard, label: t('admin.nav.dashboard'), end: true },
    { to: '/admin/bulk', icon: CalendarRange, label: t('admin.nav.bulk') },
    { to: '/admin/settings', icon: Settings2, label: t('admin.nav.settings') },
  ];
  return (
    <div className="mx-auto flex max-w-[1440px] flex-col md:flex-row">
      <nav aria-label={t('admin.nav.label')} className="border-b border-border md:min-h-[calc(100dvh-56px)] md:w-56 md:border-b-0 md:border-r">
        <p className="hidden px-4 pt-5 text-xs font-semibold uppercase tracking-wider text-muted md:block">{t('roles.admin')}</p>
        <ul className="flex gap-1 overflow-x-auto p-2 md:flex-col md:p-3">
          {items.map((i) => (
            <li key={i.to}><NavLink to={i.to} end={i.end} className={({ isActive }) => clsx('flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm font-medium', isActive ? 'bg-primary/15 text-primary' : 'text-muted hover:bg-surface-2 hover:text-text')}><i.icon size={18} aria-hidden /> {i.label}</NavLink></li>
          ))}
        </ul>
      </nav>
      <main className="min-w-0 flex-1 p-4 md:p-6"><Suspense fallback={<PageSkeleton />}><Outlet /></Suspense></main>
    </div>
  );
}

export function AdminDashboard() {
  const { t } = useTranslation();
  const { farmers, farms, scans, bookings, sentAlerts, sendAlert } = useStore();
  const k = useMemo(() => kpis(farmers, farms, scans, bookings), [farmers, farms, scans, bookings]);
  const weekly = useMemo(() => weeklyScans(scans), [scans]);
  const top = useMemo(() => topDiseases(scans), [scans]);
  const dist = useMemo(() => scoreDistribution(farms, scans), [farms, scans]);
  const rev = useMemo(() => revenueByPlan(bookings), [bookings]);
  const obs = useMemo(() => outbreaks(farmers, farms, scans), [farmers, farms, scans]);
  const [district, setDistrict] = useState('all');
  const alertFarms = new Set(obs.flatMap((o) => o.farms.map((f) => f.farm.id)));
  const points = farms.filter((f) => district === 'all' || farmers.find((x) => x.id === f.farmerId)?.district === district).map((f) => {
    const s = scans.filter((x) => x.farmId === f.id).sort((a, b) => b.completedAt.localeCompare(a.completedAt))[0];
    const fr = farmers.find((x) => x.id === f.farmerId)!;
    const [lng, lat] = centroid(f.boundary);
    return { id: f.id, lat, lng, score: s?.healthScore ?? 100, label: `${fr.name} · ${fr.village}`, sub: `${t(`crop.${f.crop}`)} · ${f.areaAcres} ${t('unit.acres')} · ${t('farms.score', { score: s?.healthScore ?? '–' })}`, alert: alertFarms.has(f.id) };
  });
  const revData = [
    { name: t('service.scan'), value: rev.scan, color: 'rgb(var(--primary))' },
    { name: t('service.scan_treat'), value: rev.scan_treat, color: 'rgb(var(--accent))' },
    { name: t('service.spray'), value: rev.spray, color: 'rgb(var(--water))' },
    { name: t('admin.fpoBulk'), value: rev.fpo, color: 'rgb(var(--warning))' },
  ].filter((d) => d.value > 0);
  const send = (key: string, channel: 'sms' | 'whatsapp', n: number) => { sendAlert({ clusterKey: key, channel, recipients: n }); toast(t('admin.alertSent', { channel: t(`admin.${channel}`), n }), t('admin.mockSend'), 'info'); };
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold">{t('admin.title')}</h1><p className="text-muted">{t('admin.sub')}</p></div>
        <div className="flex flex-col items-end gap-1">
          <Button icon={FileDown} onClick={() => { exportReport(farmers, farms, scans, bookings, i18n.getFixedT('en')); toast(t('admin.pdfDone')); }}>{t('admin.exportPdf')}</Button>
          <span className="text-xs text-muted">{t('admin.pdfNote')}</span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label={t('admin.k.farmers')} value={`${k.covered}/${k.farmers}`} icon={Users} spark={weekly.map((w) => w.scans)} />
        <StatCard label={t('admin.k.acres')} value={k.acresScanned.toFixed(0)} icon={MapPinned} tone="accent" />
        <StatCard label={t('admin.k.avg')} value={k.avg.toFixed(1)} icon={Leaf} tone="healthy" />
        <StatCard label={t('admin.k.disease')} value={`${k.diseaseAcres.toFixed(2)} ${t('unit.acres')}`} icon={Bug} tone="disease" />
        <StatCard label={t('admin.k.saved')} value={`${Math.round(k.saved)} L`} icon={SprayCan} tone="water" sub={t('admin.k.savedSub')} />
        <StatCard label={t('admin.k.revenue')} value={inr(k.revenue)} icon={IndianRupee} tone="warning" sub={t('common.sample')} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card title={t('admin.map')} action={
          <label><span className="sr-only">{t('admin.district')}</span>
            <select value={district} onChange={(e) => setDistrict(e.target.value)} className="h-10 rounded-xl border border-border bg-surface-2 px-2 text-sm">
              <option value="all">{t('admin.allDistricts')}</option>
              {[...new Set(farmers.map((f) => f.district))].map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>}>
          <DistrictMap points={points} className="h-[380px] overflow-hidden rounded-xl" />
          <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted">
            <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-healthy" /> ≥80</span>
            <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-warning" /> 60–79</span>
            <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-disease" /> &lt;60</span>
            <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full border-2 border-text" /> {t('admin.inOutbreak')}</span>
          </div>
        </Card>
        <Card title={t('admin.alerts')}>
          {obs.length === 0 ? <Empty icon={AlertTriangle} title={t('admin.noAlerts')} /> : (
            <ul className="space-y-3">
              {obs.map((o) => {
                const sent = sentAlerts.filter((a) => a.clusterKey === o.key);
                return (
                  <li key={o.key} className="space-y-2 rounded-xl border border-disease/40 bg-disease/10 p-3">
                    <p className="flex items-start gap-2 font-semibold"><AlertTriangle size={18} className="mt-0.5 shrink-0 text-disease" aria-hidden />{t('admin.outbreak', { problem: t(`problem.${o.problem}`), n: o.farms.length, near: o.near })}</p>
                    <p className="text-sm text-muted">{o.farms.map((f) => `${f.farmer.name} (${f.farmer.village})`).join(', ')}</p>
                    <p className="text-sm">{t('admin.outbreakAdvice', { km: Math.max(5, Math.round(o.radiusKm + 5)) })}</p>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" icon={MessageSquare} onClick={() => send(o.key, 'sms', 24)}>{t('admin.sendSms')}</Button>
                      <Button size="sm" variant="secondary" icon={MessageCircle} onClick={() => send(o.key, 'whatsapp', 24)}>{t('admin.sendWa')}</Button>
                    </div>
                    {sent.map((a) => <p key={a.id} className="text-xs text-muted">✓ {t('admin.sentLine', { channel: t(`admin.${a.channel}`), n: a.recipients, time: time(a.at) })}</p>)}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={t('admin.c.weekly')}>
          <div className="h-60"><ResponsiveContainer><BarChart data={weekly} margin={{ left: -20 }}><CartesianGrid stroke="rgb(var(--border))" strokeDasharray="3 3" /><XAxis dataKey="week" {...axis} /><YAxis allowDecimals={false} {...axis} /><Tooltip {...tip} /><Bar dataKey="scans" name={t('admin.c.scans')} fill="rgb(var(--primary))" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
        </Card>
        <Card title={t('admin.c.top')}>
          <div className="h-60"><ResponsiveContainer><BarChart data={top.map((d) => ({ name: `${t(`problem.${d.problem}`)} · ${t(`crop.${d.crop}`)}`, n: d.n }))} layout="vertical" margin={{ left: 10 }}><CartesianGrid stroke="rgb(var(--border))" strokeDasharray="3 3" /><XAxis type="number" allowDecimals={false} {...axis} /><YAxis type="category" dataKey="name" width={150} {...axis} /><Tooltip {...tip} /><Bar dataKey="n" name={t('admin.c.cases')} fill="rgb(var(--disease))" radius={[0, 6, 6, 0]} /></BarChart></ResponsiveContainer></div>
        </Card>
        <Card title={t('admin.c.dist')}>
          <div className="h-60"><ResponsiveContainer><BarChart data={dist} margin={{ left: -20 }}><CartesianGrid stroke="rgb(var(--border))" strokeDasharray="3 3" /><XAxis dataKey="band" {...axis} /><YAxis allowDecimals={false} {...axis} /><Tooltip {...tip} /><Bar dataKey="farms" name={t('admin.c.farms')} radius={[6, 6, 0, 0]}>{dist.map((d, i) => <Cell key={d.band} fill={i < 1 ? 'rgb(var(--disease))' : i < 3 ? 'rgb(var(--warning))' : 'rgb(var(--healthy))'} />)}</Bar></BarChart></ResponsiveContainer></div>
        </Card>
        <Card title={t('admin.c.revenue')}>
          <div className="h-60"><ResponsiveContainer><PieChart><Pie data={revData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>{revData.map((d) => <Cell key={d.name} fill={d.color} />)}</Pie><Tooltip {...tip} formatter={(v: number) => inr(v)} /><Legend wrapperStyle={{ fontSize: 12 }} /></PieChart></ResponsiveContainer></div>
          <p className="text-xs text-muted">{t('common.samplePrice')}</p>
        </Card>
      </div>
    </div>
  );
}

export function BulkBooking() {
  const { t } = useTranslation();
  const { farmers, farms, settings, createBooking } = useStore();
  const nav = useNavigate();
  const [sel, setSel] = useState<string[]>([]);
  const [date, setDate] = useState(isoDate(addDays(new Date(), 2)));
  const [slot, setSlot] = useState<Slot>('morning');
  const [csvInfo, setCsvInfo] = useState<string | null>(null);
  const [district, setDistrict] = useState('Nalanda');
  const shown = farms.filter((f) => district === 'all' || farmers.find((x) => x.id === f.farmerId)?.district === district);
  const chosen = farms.filter((f) => sel.includes(f.id));
  const route = useMemo(() => planRoute(chosen), [chosen]);
  const totals = chosen.reduce((a, f) => { const p = priceFor(f.areaAcres, 'scan', settings.rates, chosen.length); return { base: a.base + p.base, discount: a.discount + p.discount, total: a.total + p.total }; }, { base: 0, discount: 0, total: 0 });
  const onCsv = async (file: File) => {
    const { matched, unmatched } = parseCsv(await file.text(), farmers, farms);
    setSel((s) => [...new Set([...s, ...matched.map((f) => f.id)])]);
    setDistrict('all');
    setCsvInfo(t('admin.bulk.csvResult', { ok: matched.length, bad: unmatched.length }));
  };
  const schedule = () => {
    route.order.forEach((f: Farm) => createBooking({ farmId: f.id, service: 'scan', date, slot, via: 'fpo', payment: 'pay_at_visit', bulkFarms: chosen.length }));
    toast(t('admin.bulk.done', { n: chosen.length }), dateLong(date));
    setSel([]);
    nav('/operator');
  };
  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl font-bold">{t('admin.bulk.title')}</h1><p className="text-muted">{t('admin.bulk.sub')}</p></div>
      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <Card title={t('admin.bulk.pick')} action={
          <label><span className="sr-only">{t('admin.district')}</span>
            <select value={district} onChange={(e) => setDistrict(e.target.value)} className="h-10 rounded-xl border border-border bg-surface-2 px-2 text-sm">
              <option value="all">{t('admin.allDistricts')}</option>
              {[...new Set(farmers.map((f) => f.district))].map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>}>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <label className="inline-flex">
              <input type="file" accept=".csv,text/csv" className="sr-only" id="csv" onChange={(e) => e.target.files?.[0] && onCsv(e.target.files[0])} />
              <span onClick={() => document.getElementById('csv')?.click()} className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface-2 px-4 text-sm font-semibold"><Upload size={16} aria-hidden /> {t('admin.bulk.csv')}</span>
            </label>
            <Button variant="ghost" size="sm" onClick={() => setSel(shown.map((f) => f.id))}>{t('admin.bulk.all')}</Button>
            <Button variant="ghost" size="sm" onClick={() => setSel([])}>{t('admin.bulk.none')}</Button>
          </div>
          <p className="mb-2 text-xs text-muted">{t('admin.bulk.csvHelp')}</p>
          {csvInfo && <p className="mb-2 rounded-xl bg-primary/10 p-2 text-sm">{csvInfo}</p>}
          <ul className="grid gap-2 sm:grid-cols-2">
            {shown.map((f) => {
              const fr = farmers.find((x) => x.id === f.farmerId)!;
              const on = sel.includes(f.id);
              return (
                <li key={f.id}>
                  <label className={clsx('flex min-h-[56px] cursor-pointer items-center gap-3 rounded-xl border p-2', on ? 'border-primary bg-primary/10' : 'border-border bg-surface-2')}>
                    <input type="checkbox" checked={on} onChange={() => setSel((s) => (on ? s.filter((x) => x !== f.id) : [...s, f.id]))} className="h-5 w-5 accent-[rgb(var(--primary))]" />
                    <span className="min-w-0 text-sm"><span className="block font-medium">{fr.name} · {fr.village}</span><span className="text-muted">{CROP_EMOJI[f.crop]} {t(`crop.${f.crop}`)} · {f.areaAcres} {t('unit.acres')} · {f.id}</span></span>
                  </label>
                </li>
              );
            })}
          </ul>
        </Card>
        <div className="space-y-3">
          <Card title={t('admin.bulk.route')}>
            {chosen.length === 0 ? <p className="text-sm text-muted">{t('admin.bulk.empty')}</p> : (
              <>
                <ol className="space-y-1.5 text-sm">
                  {route.order.map((f, i) => { const fr = farmers.find((x) => x.id === f.farmerId)!; return <li key={f.id} className="flex gap-2"><span className="tnum grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">{i + 1}</span>{fr.village} · {t(`crop.${f.crop}`)} ({f.areaAcres})</li>; })}
                </ol>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <StatCard label={t('admin.bulk.distance')} value={`${route.km.toFixed(1)} km`} icon={Route} />
                  <StatCard label={t('admin.bulk.time')} value={`${route.hours.toFixed(1)} h`} tone={route.hours > 9 ? 'disease' : 'healthy'} sub={route.hours > 9 ? t('admin.bulk.tooLong') : t('admin.bulk.fits')} />
                </div>
              </>
            )}
          </Card>
          <Card>
            <div className="space-y-3">
              <Field label={t('book.date')} htmlFor="bdate"><input id="bdate" type="date" className={inputCls} value={date} min={isoDate(new Date())} onChange={(e) => setDate(e.target.value)} /></Field>
              <Field label={t('book.slot')} htmlFor="bslot"><select id="bslot" className={inputCls} value={slot} onChange={(e) => setSlot(e.target.value as Slot)}>{(['morning', 'afternoon', 'evening'] as Slot[]).map((s) => <option key={s} value={s}>{t(`slot.${s}`)}</option>)}</select></Field>
              <dl className="tnum space-y-1 text-sm">
                <div className="flex justify-between"><dt className="text-muted">{t('admin.bulk.subtotal')}</dt><dd>{inr(totals.base)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">{t('admin.bulk.discount', { pct: settings.rates.fpoDiscountPct, min: settings.rates.fpoMinFarms })}</dt><dd className="text-healthy">−{inr(totals.discount)}</dd></div>
                <div className="flex justify-between text-base font-bold"><dt>{t('book.total')}</dt><dd>{inr(totals.total)}</dd></div>
              </dl>
              <Button size="lg" className="w-full" disabled={!chosen.length} onClick={schedule}>{t('admin.bulk.schedule', { n: chosen.length })}</Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

export function AdminSettings() {
  const { t } = useTranslation();
  const rates = useStore((s) => s.settings.rates);
  const set = useStore((s) => s.setSettings);
  const reset = useStore((s) => s.resetDemo);
  const up = (k: keyof Rates, v: string) => set({ rates: { ...rates, [k]: Math.max(0, Number(v) || 0) } });
  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{t('admin.nav.settings')}</h1>
      <Card title={t('admin.rates')}>
        <p className="mb-3 text-sm text-muted">{t('admin.ratesHelp')}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {(['scan', 'scan_treat', 'spray'] as const).map((k) => (
            <Field key={k} label={t('admin.rateFor', { service: t(`service.${k}`) })} htmlFor={`rate-${k}`}><input id={`rate-${k}`} type="number" min={0} className={inputCls} value={rates[k]} onChange={(e) => up(k, e.target.value)} /></Field>
          ))}
          <Field label={t('admin.fpoDiscount')} htmlFor="rate-disc"><input id="rate-disc" type="number" min={0} max={60} className={inputCls} value={rates.fpoDiscountPct} onChange={(e) => up('fpoDiscountPct', e.target.value)} /></Field>
          <Field label={t('admin.fpoMin')} htmlFor="rate-min"><input id="rate-min" type="number" min={2} className={inputCls} value={rates.fpoMinFarms} onChange={(e) => up('fpoMinFarms', e.target.value)} /></Field>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge tone="warning">{t('common.samplePrice')}</Badge>
          <Button variant="ghost" size="sm" onClick={() => set({ rates: DEFAULT_RATES })}>{t('settings.defaults')}</Button>
        </div>
      </Card>
      <SettingsPanel />
      <Card title={t('settings.demo')}>
        <Button variant="secondary" onClick={() => { reset(); toast(t('settings.resetDone')); }}>{t('settings.reset')}</Button>
      </Card>
    </div>
  );
}
