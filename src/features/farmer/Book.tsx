import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight, CheckCircle2, IndianRupee, ScanLine, SprayCan, Sparkles, Wallet, QrCode } from 'lucide-react';
import clsx from 'clsx';
import { useMyFarms, useStore } from '@/store';
import { Button, Card, toast } from '@/components/ui';
import { Stepper } from '@/components/viz';
import { priceFor } from '@/services/pricing';
import { addDays, isoDate, dateLong, inr } from '@/lib/format';
import type { Booking, Service, Slot } from '@/types';
import { CROP_EMOJI, PageTitle } from './common';

export const SLOT_TIME: Record<Slot, string> = { morning: '6:00–9:00', afternoon: '12:00–15:00', evening: '16:00–18:30' };

export default function Book() {
  const { t } = useTranslation();
  const [sp] = useSearchParams();
  const farms = useMyFarms();
  const rates = useStore((s) => s.settings.rates);
  const createBooking = useStore((s) => s.createBooking);
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [farmId, setFarmId] = useState(sp.get('farm') ?? farms[0]?.id);
  const [service, setService] = useState<Service>((sp.get('service') as Service) ?? 'scan');
  const days = useMemo(() => [0, 1, 2, 3, 4, 5, 6].map((d) => isoDate(addDays(new Date(), d))), []);
  const [date, setDate] = useState(sp.get('date') ?? days[1]);
  const [slot, setSlot] = useState<Slot>((sp.get('slot') as Slot) ?? 'morning');
  const [payment, setPayment] = useState<Booking['payment']>('pay_at_visit');
  const [done, setDone] = useState<Booking | null>(null);
  const farm = farms.find((f) => f.id === farmId);
  const price = farm ? priceFor(farm.areaAcres, service, rates) : null;
  const steps = [t('book.s.farm'), t('book.s.service'), t('book.s.time'), t('book.s.summary'), t('book.s.pay')];
  const services: { v: Service; icon: typeof ScanLine }[] = [{ v: 'scan', icon: ScanLine }, { v: 'scan_treat', icon: Sparkles }, { v: 'spray', icon: SprayCan }];

  if (done)
    return (
      <div className="flex flex-col items-center gap-4 pt-6 text-center">
        <CheckCircle2 size={72} className="text-primary" aria-hidden />
        <h1 className="text-2xl font-bold">{t('book.confirmed')}</h1>
        <p className="text-muted">{t('book.confirmedSub', { date: dateLong(done.date), slot: t(`slot.${done.slot}`) })}</p>
        <p className="tnum rounded-xl bg-surface-2 px-4 py-2 font-mono text-lg font-bold">{done.id}</p>
        <Button size="xl" className="w-full" onClick={() => nav(`/farmer/track/${done.id}`)}>{t('book.track')}</Button>
        <Link to="/farmer" className="min-h-[44px] text-sm font-semibold text-primary">{t('common.backHome')}</Link>
      </div>
    );

  return (
    <div className="space-y-4">
      <PageTitle title={t('book.title')} back="/farmer" />
      <Stepper steps={steps} current={step} />
      <p className="text-center text-sm font-semibold sm:hidden">{steps[step]}</p>
      {step === 0 && (
        <div className="space-y-2">
          {farms.map((f) => (
            <button key={f.id} onClick={() => setFarmId(f.id)} aria-pressed={farmId === f.id} className={clsx('flex min-h-[72px] w-full items-center gap-3 rounded-2xl border-2 bg-surface p-3 text-left', farmId === f.id ? 'border-primary' : 'border-border')}>
              <span className="text-3xl" aria-hidden>{CROP_EMOJI[f.crop]}</span>
              <span className="flex-1"><span className="block font-semibold">{t(`crop.${f.crop}`)}</span><span className="text-sm text-muted">{f.areaAcres} {t('unit.acres')}</span></span>
            </button>
          ))}
        </div>
      )}
      {step === 1 && (
        <div className="space-y-2">
          {services.map(({ v, icon: I }) => (
            <button key={v} onClick={() => setService(v)} aria-pressed={service === v} className={clsx('flex min-h-[80px] w-full items-center gap-3 rounded-2xl border-2 bg-surface p-3 text-left', service === v ? 'border-primary' : 'border-border')}>
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-primary/15 text-primary"><I aria-hidden /></span>
              <span className="flex-1"><span className="block font-semibold">{t(`service.${v}`)}</span><span className="text-sm text-muted">{t(`service.${v}Desc`)}</span></span>
              <span className="tnum text-sm font-semibold">{inr(rates[v])}/{t('unit.acre')}</span>
            </button>
          ))}
        </div>
      )}
      {step === 2 && (
        <div className="space-y-4">
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="radiogroup" aria-label={t('book.date')}>
            {days.map((d, i) => (
              <button key={d} role="radio" aria-checked={date === d} onClick={() => setDate(d)} className={clsx('flex min-h-[72px] min-w-[72px] shrink-0 flex-col items-center justify-center rounded-2xl border-2 text-sm', date === d ? 'border-primary bg-primary/10' : 'border-border bg-surface')}>
                <span className="text-xs text-muted">{i === 0 ? t('when.today') : i === 1 ? t('when.tomorrow') : new Date(d).toLocaleDateString(undefined, { weekday: 'short' })}</span>
                <span className="tnum text-lg font-bold">{new Date(d).getDate()}</span>
              </button>
            ))}
          </div>
          <div className="space-y-2" role="radiogroup" aria-label={t('book.slot')}>
            {(['morning', 'afternoon', 'evening'] as Slot[]).map((s) => (
              <button key={s} role="radio" aria-checked={slot === s} onClick={() => setSlot(s)} className={clsx('flex min-h-[60px] w-full items-center justify-between rounded-2xl border-2 bg-surface px-4', slot === s ? 'border-primary' : 'border-border')}>
                <span className="font-semibold">{t(`slot.${s}`)}</span><span className="tnum text-muted">{SLOT_TIME[s]}</span>
              </button>
            ))}
          </div>
          {slot === 'afternoon' && service !== 'scan' && <p className="rounded-xl bg-warning/15 p-3 text-sm text-warning">{t('book.afternoonSpray')}</p>}
        </div>
      )}
      {step === 3 && farm && price && (
        <Card>
          <dl className="space-y-2 text-sm">
            <Row k={t('book.s.farm')} v={`${CROP_EMOJI[farm.crop]} ${t(`crop.${farm.crop}`)} · ${farm.areaAcres} ${t('unit.acres')}`} />
            <Row k={t('book.s.service')} v={t(`service.${service}`)} />
            <Row k={t('book.s.time')} v={`${dateLong(date)} · ${t(`slot.${slot}`)}`} />
            <Row k={t('book.rate')} v={`${inr(rates[service])} × ${farm.areaAcres} ${t('unit.acres')}`} />
            <div className="flex items-center justify-between border-t border-border pt-2 text-lg font-bold"><dt>{t('book.total')}</dt><dd className="tnum">{inr(price.total)}</dd></div>
          </dl>
          <p className="mt-2 text-xs text-muted">{t('common.samplePrice')}</p>
        </Card>
      )}
      {step === 4 && price && (
        <div className="space-y-3">
          <button onClick={() => setPayment('upi')} aria-pressed={payment === 'upi'} className={clsx('flex min-h-[72px] w-full items-center gap-3 rounded-2xl border-2 bg-surface p-3 text-left', payment === 'upi' ? 'border-primary' : 'border-border')}>
            <QrCode className="text-primary" aria-hidden /><span className="flex-1"><span className="block font-semibold">{t('pay.upi')}</span><span className="text-sm text-muted">{t('pay.upiDesc')}</span></span>
          </button>
          <button onClick={() => setPayment('pay_at_visit')} aria-pressed={payment === 'pay_at_visit'} className={clsx('flex min-h-[72px] w-full items-center gap-3 rounded-2xl border-2 bg-surface p-3 text-left', payment === 'pay_at_visit' ? 'border-primary' : 'border-border')}>
            <Wallet className="text-primary" aria-hidden /><span className="flex-1"><span className="block font-semibold">{t('pay.visit')}</span><span className="text-sm text-muted">{t('pay.visitDesc')}</span></span>
          </button>
          {payment === 'upi' && (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-surface p-4">
              <MockQr />
              <p className="tnum font-mono text-sm">agrivision@upi · {inr(price.total)}</p>
              <p className="text-xs text-muted">{t('pay.mockNote')}</p>
            </div>
          )}
        </div>
      )}
      <div className="flex gap-2 pt-2">
        {step > 0 && <Button size="lg" variant="secondary" icon={ArrowLeft} onClick={() => setStep(step - 1)}>{t('common.back')}</Button>}
        {step < 4 ? (
          <Button size="lg" className="flex-1" icon={ArrowRight} disabled={!farmId} onClick={() => setStep(step + 1)}>{t('common.next')}</Button>
        ) : (
          <Button size="lg" className="flex-1" icon={IndianRupee} onClick={() => { const b = createBooking({ farmId: farmId!, service, date, slot, via: 'app', payment }); toast(t(payment === 'upi' ? 'pay.paid' : 'book.confirmed'), b.id); setDone(b); }}>
            {payment === 'upi' ? t('pay.payConfirm', { amount: inr(price!.total) }) : t('book.confirm')}
          </Button>
        )}
      </div>
    </div>
  );
}
const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex items-start justify-between gap-3"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
);
function MockQr() {
  const cells = Array.from({ length: 21 * 21 }, (_, i) => ((i * 7919) % 13 < 6 ? 1 : 0));
  return (
    <svg viewBox="0 0 21 21" width="150" height="150" className="rounded bg-white p-2" aria-hidden>
      {cells.map((c, i) => (c ? <rect key={i} x={i % 21} y={Math.floor(i / 21)} width="1" height="1" fill="#111" /> : null))}
      {[[0, 0], [14, 0], [0, 14]].map(([x, y]) => <g key={`${x}${y}`}><rect x={x} y={y} width="7" height="7" fill="#111" /><rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" /><rect x={x + 2} y={y + 2} width="3" height="3" fill="#111" /></g>)}
    </svg>
  );
}
