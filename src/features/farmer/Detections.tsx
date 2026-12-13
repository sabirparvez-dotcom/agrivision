import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useStore } from '@/store';
import { Button, Card, Empty } from '@/components/ui';
import { BoxedImage, ConfidenceBar, SeverityBadge } from '@/components/viz';
import { M2_PER_ACRE } from '@/lib/geo';
import { PageTitle } from './common';

export default function Detections() {
  const { t } = useTranslation();
  const { scanId } = useParams();
  const scan = useStore((s) => s.scans.find((x) => x.id === scanId));
  if (!scan) return <Empty title={t('track.notFound')} />;
  const byImage = new Map<string, typeof scan.detections>();
  scan.detections.forEach((d) => byImage.set(d.imageId + d.zoneLabel, [...(byImage.get(d.imageId + d.zoneLabel) ?? []), d]));
  return (
    <div className="space-y-4">
      <PageTitle title={t('det.title')} sub={t('det.sub', { n: scan.detections.length })} back={`/farmer/map/${scan.farmId}`} />
      {byImage.size === 0 && <Empty title={t('det.none')} text={t('det.noneText')} />}
      {[...byImage.values()].map((ds) => {
        const d = ds[0];
        return (
          <Card key={d.id} as="article" className="space-y-3">
            <BoxedImage url={d.imageUrl} detections={ds} alt={t('det.photoAlt', { problem: t(`problem.${d.problem}`) })} />
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold">{t(`problem.${d.problem}`)} – {t(`crop.${d.crop}`)}</h2>
                <p className="text-sm text-muted">{t('det.zoneArea', { zone: d.zoneLabel, acres: (d.areaM2 / M2_PER_ACRE).toFixed(2) })}</p>
              </div>
              <SeverityBadge s={d.severity} />
            </div>
            <ConfidenceBar value={d.confidence} />
            <p className="text-sm">{t(`problemDesc.${d.problem}`)}</p>
          </Card>
        );
      })}
      <Link to={`/farmer/treatment/${scan.id}`}><Button size="xl" className="w-full">{t('map.treatment')}</Button></Link>
    </div>
  );
}
