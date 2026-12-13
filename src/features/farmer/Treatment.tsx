import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Droplets, FlaskConical, Leaf, ShieldCheck, TrendingDown } from 'lucide-react';
import { useStore } from '@/store';
import { Badge, Button, Card, Empty } from '@/components/ui';
import { SeverityBadge, ZONE_ICON } from '@/components/viz';
import { TREATMENTS } from '@/services/ai/catalog';
import { savingsPct, treatedShare } from '@/services/ai/health';
import { M2_PER_ACRE } from '@/lib/geo';
import { inr } from '@/lib/format';
import { PageTitle } from './common';

export default function Treatment() {
  const { t } = useTranslation();
  const { scanId } = useParams();
  const scan = useStore((s) => s.scans.find((x) => x.id === scanId));
  const farm = useStore((s) => s.farms.find((f) => f.id === scan?.farmId));
  if (!scan || !farm) return <Empty title={t('track.notFound')} />;
  const problems = scan.zones.filter((z) => z.type !== 'healthy');
  const treatAcres = treatedShare(scan.grid, scan.cells) * farm.areaAcres;
  const save = savingsPct(farm.areaAcres, treatAcres);
  const sprayLitres = (a: number) => a * 10;
  return (
    <div className="space-y-4">
      <PageTitle title={t('treat.title')} sub={t(`crop.${farm.crop}`) + ` · ${farm.areaAcres} ${t('unit.acres')}`} back={`/farmer/map/${farm.id}`} />
      {treatAcres > 0 && (
        <Card className="border-accent/40 bg-accent/10">
          <div className="flex items-start gap-3">
            <TrendingDown className="mt-0.5 shrink-0 text-accent" aria-hidden />
            <div>
              <p className="text-lg font-bold">{t('treat.saving', { treat: treatAcres.toFixed(2), total: farm.areaAcres, pct: Math.round(save) })}</p>
              <p className="tnum text-sm text-muted">{t('treat.litres', { a: sprayLitres(treatAcres).toFixed(1), b: sprayLitres(farm.areaAcres).toFixed(0) })}</p>
            </div>
          </div>
        </Card>
      )}
      {problems.length === 0 && <Empty icon={Leaf} title={t('treat.none')} text={t('treat.noneText')} />}
      {problems.map((z) => {
        const tr = TREATMENTS[z.problem!];
        const acres = z.areaM2 / M2_PER_ACRE;
        const I = ZONE_ICON[z.type];
        return (
          <Card key={z.id} as="article" className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <I className={z.type === 'water' ? 'text-water' : z.type === 'pest' ? 'text-warning' : 'text-disease'} aria-hidden />
                <h2 className="font-semibold">{t(`problem.${z.problem}`)} · {t('zone.short', { label: z.label })}</h2>
              </div>
              <SeverityBadge s={z.severity} />
            </div>
            <p className="text-sm">{t(`treat.${z.problem}.what`)}</p>
            <div className="rounded-xl border border-healthy/40 bg-healthy/10 p-3">
              <Badge tone="healthy" icon={Leaf}>{t('treat.organicFirst')}</Badge>
              <p className="mt-1 font-semibold">{t(`treatOrg.${z.problem}`)}</p>
            </div>
            {tr.chemical && (
              <div className="rounded-xl bg-surface-2 p-3">
                <Badge icon={FlaskConical}>{t('treat.chemical')}</Badge>
                <p className="mt-1 font-semibold">{tr.chemical}</p>
                <p className="text-xs text-muted">{t('treat.chemicalNote')}</p>
              </div>
            )}
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <div className="col-span-2 rounded-xl bg-surface-2 p-2"><dt className="text-xs text-muted">{z.type === 'water' ? t('treat.water') : t('treat.dose')}</dt><dd className="font-semibold">{tr.dosePerLitre}</dd><dd className="text-xs text-warning">{t('treat.sample')}</dd></div>
              <div className="rounded-xl bg-surface-2 p-2"><dt className="text-xs text-muted">{t('treat.area')}</dt><dd className="tnum font-semibold">{acres.toFixed(2)} {t('unit.acre')}</dd></div>
              <div className="rounded-xl bg-surface-2 p-2"><dt className="text-xs text-muted">{t('treat.cost')}</dt><dd className="tnum font-semibold">{inr(Math.max(150, tr.costPerAcre * acres))}</dd></div>
              {z.type !== 'water' && <div className="col-span-2 rounded-xl bg-surface-2 p-2"><dt className="text-xs text-muted">{t('treat.vsBlanket')}</dt><dd className="tnum font-semibold text-accent">{t('treat.vsBlanketVal', { pct: Math.round(savingsPct(farm.areaAcres, acres)), blanket: inr(tr.costPerAcre * farm.areaAcres) })}</dd></div>}
            </dl>
            <p className="text-sm text-muted">{t('treat.actBy', { days: tr.actWithinDays })}</p>
          </Card>
        );
      })}
      {treatAcres > 0 && (
        <div className="grid gap-2">
          <Link to="/farmer/safety"><Button size="xl" icon={ShieldCheck} className="w-full">{t('treat.checkSafety')}</Button></Link>
          {problems.some((z) => z.type === 'water') && <p className="flex items-center gap-2 text-sm text-muted"><Droplets size={16} className="text-water" aria-hidden /> {t('treat.waterTip')}</p>}
        </div>
      )}
    </div>
  );
}
