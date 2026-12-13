import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChevronRight, PartyPopper, RefreshCcw } from 'lucide-react';
import { useMyFarms, useStore, farmScans } from '@/store';
import { Badge, Button, Card, Empty, toast } from '@/components/ui';
import { dateShort, dateLong } from '@/lib/format';
import { healthLabel } from '@/services/ai/health';
import { useGuidedAction } from '@/features/demo/guided';
import { CROP_EMOJI, PageTitle } from './common';

export default function History() {
  const { t } = useTranslation();
  const farms = useMyFarms();
  const farmId = useStore((s) => s.session.farmId);
  const selectFarm = useStore((s) => s.selectFarm);
  const allScans = useStore((s) => s.scans);
  const bookings = useStore((s) => s.bookings);
  const runFollowUp = useStore((s) => s.runFollowUp);
  const farm = farms.find((f) => f.id === farmId) ?? farms[0];
  const scans = useMemo(() => farmScans(allScans, farm.id), [allScans, farm.id]);
  const [busy, setBusy] = useState(false);
  const spray = bookings.filter((b) => b.farmId === farm.id && b.service === 'spray').sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const lastFollowUp = scans.filter((s) => s.kind === 'followup').pop();
  const canFollowUp = !!spray && (!lastFollowUp || lastFollowUp.completedAt < spray.createdAt);
  const followUp = async () => {
    setBusy(true);
    await new Promise((r) => setTimeout(r, 1800));
    const s = runFollowUp(farm.id);
    setBusy(false);
    if (s) toast(t('hist.followDone'), t('hist.followDoneBody', { score: s.healthScore }));
  };
  useGuidedAction('history', async ({ wait, done }) => {
    await wait(2500);
    if (canFollowUp) await followUp();
    await wait(5000);
    done();
  });
  const data = scans.map((s) => ({ date: dateShort(s.completedAt), score: s.healthScore, disease: s.summary.diseasePct, water: s.summary.waterStressPct }));
  const fu = scans.length >= 2 && scans[scans.length - 1].kind === 'followup' ? { before: scans[scans.length - 2], after: scans[scans.length - 1] } : null;
  if (!farm) return <Empty title={t('farms.none')} />;
  return (
    <div className="space-y-4">
      <PageTitle title={t('hist.title')} sub={`${CROP_EMOJI[farm.crop]} ${t(`crop.${farm.crop}`)} · ${farm.areaAcres} ${t('unit.acres')}`} />
      {farms.length > 1 && (
        <label className="block text-sm"><span className="sr-only">{t('home.chooseFarm')}</span>
          <select value={farm.id} onChange={(e) => selectFarm(e.target.value)} className="min-h-[48px] w-full rounded-xl border border-border bg-surface-2 px-3">
            {farms.map((f) => <option key={f.id} value={f.id}>{t(`crop.${f.crop}`)} · {f.areaAcres} {t('unit.acres')}</option>)}
          </select>
        </label>
      )}
      {fu && fu.after.summary.diseasePct < fu.before.summary.diseasePct && (
        <Card className="border-healthy/50 bg-healthy/10">
          <div className="flex items-start gap-3">
            <PartyPopper className="shrink-0 text-healthy" aria-hidden />
            <p className="font-semibold">{t('hist.worked', { a: fu.before.summary.diseasePct, b: fu.after.summary.diseasePct, s1: fu.before.healthScore, s2: fu.after.healthScore })}</p>
          </div>
        </Card>
      )}
      {canFollowUp && (
        <Card className="space-y-2">
          <p className="text-sm">{t('hist.followText', { id: spray.id })}</p>
          <Button icon={RefreshCcw} loading={busy} className="w-full" onClick={followUp}>{t('hist.follow')}</Button>
        </Card>
      )}
      {scans.length === 0 ? (
        <Empty title={t('map.noScan')} />
      ) : (
        <>
          <Card title={t('hist.scoreTrend')}>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ left: -20, right: 8, top: 8 }}>
                  <CartesianGrid stroke="rgb(var(--border))" strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fill: 'rgb(var(--muted))', fontSize: 12 }} />
                  <YAxis domain={[50, 100]} tick={{ fill: 'rgb(var(--muted))', fontSize: 12 }} />
                  <Tooltip contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--border))', borderRadius: 12 }} />
                  <Line type="monotone" dataKey="score" name={t('hist.score')} stroke="rgb(var(--accent))" strokeWidth={3} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card title={t('hist.problemTrend')}>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ left: -20, right: 8, top: 8 }}>
                  <CartesianGrid stroke="rgb(var(--border))" strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fill: 'rgb(var(--muted))', fontSize: 12 }} />
                  <YAxis tick={{ fill: 'rgb(var(--muted))', fontSize: 12 }} unit="%" />
                  <Tooltip contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--border))', borderRadius: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="disease" name={t('zone.disease')} stroke="rgb(var(--disease))" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="water" name={t('zone.water')} stroke="rgb(var(--water))" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <ul className="space-y-2">
            {[...scans].reverse().map((s) => {
              const lab = healthLabel(s.healthScore);
              return (
                <li key={s.id}>
                  <Link to={`/farmer/detections/${s.id}`} className="flex min-h-[64px] items-center gap-3 rounded-card border border-border bg-surface p-3">
                    <span className="tnum grid h-12 w-12 shrink-0 place-items-center rounded-full border-2 text-lg font-bold" style={{ borderColor: `rgb(var(--${lab === 'healthy' ? 'healthy' : lab === 'attention' ? 'warning' : 'disease'}))` }}>{s.healthScore}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{dateLong(s.completedAt)} {s.kind === 'followup' && <Badge tone="accent">{t('hist.followTag')}</Badge>}</p>
                      <p className="tnum text-sm text-muted">{t('hist.line', { d: s.summary.diseasePct, w: s.summary.waterStressPct })}</p>
                    </div>
                    <ChevronRight size={18} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
