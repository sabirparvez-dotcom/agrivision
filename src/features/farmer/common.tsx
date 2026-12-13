import { Link, NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { History, Home, Map, Mic, Sprout, UserRound } from 'lucide-react';
import clsx from 'clsx';
import type { Crop } from '@/types';
import { useStore } from '@/store';

export const CROP_EMOJI: Record<Crop, string> = { tomato: '🍅', potato: '🥔', cauliflower: '🥦', brinjal: '🍆', okra: '🫛', chilli: '🌶️', paddy: '🌾', wheat: '🌾' };

export function BottomNav() {
  const { t } = useTranslation();
  const farmId = useStore((s) => s.session.farmId);
  const items = [
    { to: '/farmer', icon: Home, label: t('nav.home'), end: true },
    { to: '/farmer/farms', icon: Sprout, label: t('nav.farms') },
    { to: `/farmer/map/${farmId}`, icon: Map, label: t('nav.map') },
    { to: '/farmer/history', icon: History, label: t('nav.history') },
    { to: '/farmer/profile', icon: UserRound, label: t('nav.profile') },
  ];
  return (
    <nav aria-label={t('nav.farmerNav')} className="sticky bottom-0 z-[900] border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="grid grid-cols-5">
        {items.map((it) => (
          <li key={it.label}>
            <NavLink to={it.to} end={it.end} className={({ isActive }) => clsx('flex min-h-[60px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium', isActive ? 'text-primary' : 'text-muted')}>
              <it.icon size={22} aria-hidden />
              <span className="max-w-full truncate px-0.5">{it.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Voice option on every farmer screen (spec §4 UX rules). */
export function MicFab() {
  const { t } = useTranslation();
  const loc = useLocation();
  if (loc.pathname.startsWith('/farmer/voice')) return null;
  return (
    <Link to="/farmer/voice" aria-label={t('voice.open')} className="absolute bottom-[76px] right-4 z-[950] grid h-14 w-14 place-items-center rounded-full bg-primary text-on-primary shadow-glow">
      <Mic size={26} aria-hidden />
    </Link>
  );
}

export function PageTitle({ title, sub, back }: { title: string; sub?: string; back?: string }) {
  const { t } = useTranslation();
  return (
    <div className="mb-4 flex items-start gap-2">
      {back && (
        <Link to={back} aria-label={t('common.back')} className="-ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-xl hover:bg-surface-2">←</Link>
      )}
      <div className="min-w-0">
        <h1 className="text-xl font-bold leading-tight">{title}</h1>
        {sub && <p className="text-sm text-muted">{sub}</p>}
      </div>
    </div>
  );
}
