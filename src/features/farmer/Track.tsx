import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Map as MapIcon, Phone } from 'lucide-react';
import { useStore } from '@/store';
import { Button, Card, Empty } from '@/components/ui';
import { Timeline } from '@/components/viz';
import { FarmMap, along } from '@/components/maps';
import { lawnmowerPath } from '@/lib/geo';
import { dateLong } from '@/lib/format';
import type { BookingStatus } from '@/types';
import { PageTitle } from './common';
import { SLOT_TIME } from './Book';

const ORDER: BookingStatus[] = ['booked', 'assigned', 'en_route', 'scanning', 'analysing', 'report_ready'];
const SPRAY_ORDER: BookingStatus[] = ['booked', 'assigned', 'en_route', 'spraying', 'completed'];

export default function Track() {
  const { t } = useTranslation();
  const { id } = useParams();
  const b = useStore((s) => s.bookings.find((x) => x.id === id));
  const farm = useStore((s) => s.farms.find((f) => f.id === b?.farmId));
  const op = useStore((s) => s.operators.find((o) => o.id === b?.operatorId));
  const scan = useStore((s) => s.scans.find((x) => x.id === b?.scanId));
  const path = useMemo(() => (farm ? lawnmowerPath(farm.boundary, 30, 70).pts : []), [farm]);
  if (!b || !farm) return <Empty title={t('track.notFound')} action={<Link to="/farmer"><Button>{t('common.backHome')}</Button></Link>} />;
  const order = b.service === 'spray' ? SPRAY_ORDER : ORDER;
  const statusIdx = b.status === 'completed' && b.service !== 'spray' ? order.length - 1 : order.indexOf(b.status);
  const flying = b.status === 'scanning' || b.status === 'spraying';
  return (
    <div className="space-y-4">
      <PageTitle title={t('track.title')} sub={`${b.id} · ${t(`service.${b.service}`)}`} back="/farmer" />
      <div className="h-56 overflow-hidden rounded-card border border-border">
        <FarmMap farm={farm} interactive={false} path={path} dronePos={flying ? along(path, b.progress / 100) : null} scan={b.status === 'report_ready' ? scan : undefined} className="h-full" />
      </div>
      {flying && (
        <div className="space-y-1" aria-live="polite">
          <div className="flex justify-between text-sm font-medium"><span>{t(`status.${b.status}`)}</span><span className="tnum">{b.progress}%</span></div>
          <div className="h-3 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${b.progress}%` }} /></div>
        </div>
      )}
      <Card>
        <Timeline
          items={order.map((s, i) => ({
            label: t(`status.${s}`),
            state: i < statusIdx ? 'done' : i === statusIdx ? (s === 'report_ready' || s === 'completed' ? 'done' : 'current') : 'todo',
            detail: s === 'booked' ? `${dateLong(b.date)} · ${t(`slot.${b.slot}`)} (${SLOT_TIME[b.slot]})` : s === 'assigned' && op ? `${op.name} · ★ ${op.rating}` : s === 'scanning' && b.status === 'scanning' ? `${b.progress}%` : undefined,
          }))}
        />
      </Card>
      {b.status === 'booked' && <p className="rounded-xl bg-surface-2 p-3 text-sm text-muted">{t('track.waitingOperator')}</p>}
      {op && <a href={`tel:+91${op.phone}`} className="flex min-h-[48px] items-center gap-2 text-sm font-semibold text-primary"><Phone size={16} aria-hidden /> {t('track.call', { name: op.name })} · +91 {op.phone}</a>}
      {b.status === 'report_ready' && <Link to={`/farmer/map/${farm.id}`}><Button size="xl" icon={MapIcon} className="w-full">{t('home.openMap')}</Button></Link>}
    </div>
  );
}
