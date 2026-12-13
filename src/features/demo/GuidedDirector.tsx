import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { Pause, Play, SkipForward, X } from 'lucide-react';
import { STEPS, useGuided } from './guided';
import { useStore } from '@/store';
import { DEMO_FARM_ID } from '@/data/seed';

/** Navigates to each step's screen and shows the caption bar. Works fully offline (mock weather, mock AI). */
export function GuidedDirector() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { running, index, paused, bookingId, next, stop, togglePause } = useGuided();
  const step = STEPS[index];
  useEffect(() => {
    if (!running) return;
    const s = useStore.getState();
    const lastScan = s.farms.find((f) => f.id === DEMO_FARM_ID)?.lastScanId;
    const routes: Record<string, string> = {
      intro: '/demo', voice: '/farmer/voice', accept: '/operator', mission: `/operator/mission/${bookingId ?? ''}`,
      report: `/farmer/map/${DEMO_FARM_ID}`, treatment: `/farmer/treatment/${lastScan ?? ''}`, safety: '/farmer/safety', history: '/farmer/history', admin: '/admin',
    };
    if (step.id === 'voice') useStore.setState((x) => ({ session: { ...x.session, onboarded: true, farmId: DEMO_FARM_ID } }));
    nav(routes[step.id]);
  }, [running, index, bookingId, nav, step.id]);
  useEffect(() => {
    if (!running || !step.autoNext) return;
    let left = step.minMs;
    const iv = setInterval(() => { if (!useGuided.getState().paused) left -= 200; if (left <= 0) { clearInterval(iv); next(); } }, 200);
    return () => clearInterval(iv);
  }, [running, index, step, next]);
  return (
    <AnimatePresence>
      {running && (
        <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} className="fixed inset-x-0 bottom-0 z-[1400] p-3 pb-[max(12px,env(safe-area-inset-bottom))]" role="status" aria-live="polite">
          <div className="glass mx-auto flex max-w-3xl items-center gap-3 rounded-2xl p-3 shadow-2xl">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-on-primary">{index + 1}/{STEPS.length}</div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">{t('guided.title')}</p>
              <p className="text-sm font-medium">{t(`guided.step.${step.id}`)}</p>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-2"><div className="h-full bg-primary transition-all" style={{ width: `${((index + 1) / STEPS.length) * 100}%` }} /></div>
            </div>
            <button onClick={togglePause} aria-label={paused ? t('guided.resume') : t('guided.pause')} className="grid h-11 w-11 place-items-center rounded-full hover:bg-surface-2">{paused ? <Play size={18} /> : <Pause size={18} />}</button>
            <button onClick={next} aria-label={t('guided.next')} className="grid h-11 w-11 place-items-center rounded-full hover:bg-surface-2"><SkipForward size={18} /></button>
            <button onClick={stop} aria-label={t('guided.exit')} className="grid h-11 w-11 place-items-center rounded-full hover:bg-surface-2"><X size={18} /></button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
