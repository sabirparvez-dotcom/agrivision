import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, Moon, Sun, Tractor, Plane, Building2, PlayCircle, Languages } from 'lucide-react';
import clsx from 'clsx';
import { useStore } from '@/store';
import type { Lang, Role } from '@/types';
import { Sheet } from './ui';
import { time } from '@/lib/format';

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2 font-bold tracking-tight" aria-label="AgriVision home">
      <img src="/icon.svg" alt="" width={32} height={32} className="rounded-lg" />
      {!compact && <span className="text-lg">Agri<span className="text-primary">Vision</span></span>}
    </Link>
  );
}

export const LANGS: { code: Lang; label: string; short: string }[] = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'hi', label: 'हिन्दी', short: 'हि' },
  { code: 'bho', label: 'भोजपुरी', short: 'भो' },
];

export function LangSelect({ compact }: { compact?: boolean }) {
  const { t, i18n } = useTranslation();
  const setSettings = useStore((s) => s.setSettings);
  return (
    <label className="relative flex items-center">
      <span className="sr-only">{t('common.language')}</span>
      <Languages size={16} className="pointer-events-none absolute left-2.5 text-muted" aria-hidden />
      <select
        value={i18n.language}
        onChange={(e) => { const l = e.target.value as Lang; setSettings({ lang: l }); void i18n.changeLanguage(l); }}
        className={clsx('h-10 appearance-none rounded-xl border border-border bg-surface-2 pl-8 pr-3 text-sm font-medium', compact && 'w-[74px]')}
      >
        {LANGS.map((l) => <option key={l.code} value={l.code}>{compact ? l.short : l.label}</option>)}
      </select>
    </label>
  );
}
export function ThemeToggle() {
  const { t } = useTranslation();
  const theme = useStore((s) => s.settings.theme);
  const setSettings = useStore((s) => s.setSettings);
  return (
    <button onClick={() => setSettings({ theme: theme === 'dark' ? 'light' : 'dark' })} aria-label={theme === 'dark' ? t('common.lightMode') : t('common.darkMode')} className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-surface-2">
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

const ROLE_HOME: Record<Role, string> = { farmer: '/farmer', operator: '/operator', admin: '/admin' };
export function RoleSwitcher() {
  const { t } = useTranslation();
  const role = useStore((s) => s.session.role);
  const nav = useNavigate();
  const items: { r: Role; icon: typeof Tractor }[] = [{ r: 'farmer', icon: Tractor }, { r: 'operator', icon: Plane }, { r: 'admin', icon: Building2 }];
  return (
    <div role="tablist" aria-label={t('roles.switch')} className="flex rounded-xl border border-border bg-surface-2 p-0.5">
      {items.map(({ r, icon: I }) => (
        <button key={r} role="tab" aria-selected={role === r} aria-label={t(`roles.${r}`)} title={t(`roles.${r}`)} onClick={() => nav(ROLE_HOME[r])} className={clsx('inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium', role === r ? 'bg-primary text-on-primary' : 'text-muted hover:text-text')}>
          <I size={16} aria-hidden />
          <span className="hidden sm:inline">{t(`roles.${r}`)}</span>
        </button>
      ))}
    </div>
  );
}

export function Bells() {
  const { t } = useTranslation();
  const role = useStore((s) => s.session.role);
  const list = useStore((s) => s.notifications).filter((n) => n.role === role);
  const markRead = useStore((s) => s.markRead);
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const unread = list.filter((n) => !n.read).length;
  return (
    <>
      <button onClick={() => { setOpen(true); markRead(role); }} aria-label={t('notif.bell', { count: unread })} className="relative grid h-10 w-10 place-items-center rounded-xl border border-border bg-surface-2">
        <Bell size={18} />
        {unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-disease px-1 text-[11px] font-bold text-white">{unread}</span>}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('notif.title')} side>
        {list.length === 0 ? (
          <p className="text-muted">{t('notif.empty')}</p>
        ) : (
          <ul className="space-y-2">
            {list.map((n) => (
              <li key={n.id}>
                <button onClick={() => { setOpen(false); if (n.link) nav(n.link); }} className="w-full rounded-xl border border-border bg-surface-2 p-3 text-left hover:border-primary/60">
                  <p className="text-sm font-medium">{t(n.key, n.params)}</p>
                  <p className="text-xs text-muted">{time(n.at)}</p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Sheet>
    </>
  );
}

/** Global top bar for the app (all roles). The role switcher exists for the hackathon demo. */
export function TopBar() {
  const { t } = useTranslation();
  const loc = useLocation();
  return (
    <header className="sticky top-0 z-[1000] border-b border-border bg-bg/90 backdrop-blur">
      <div className="safe-x mx-auto flex h-14 max-w-[1440px] items-center gap-2">
        <Logo compact />
        <span className="mr-auto hidden font-bold lg:inline">Agri<span className="text-primary">Vision</span></span>
        <RoleSwitcher />
        <NavLink to="/demo" className={clsx('hidden h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-medium md:inline-flex', loc.pathname.startsWith('/demo') ? 'bg-accent/20 text-accent' : 'text-muted hover:text-text')}>
          <PlayCircle size={16} aria-hidden /> {t('nav.liveDemo')}
        </NavLink>
        <div className="ml-auto flex items-center gap-1.5 lg:ml-0">
          <LangSelect compact />
          <ThemeToggle />
          <Bells />
        </div>
      </div>
    </header>
  );
}

/** Keeps <html> in sync with theme, text size and the role implied by the URL. */
export function AppEffects() {
  const { i18n } = useTranslation();
  const theme = useStore((s) => s.settings.theme);
  const textSize = useStore((s) => s.settings.textSize);
  const lang = useStore((s) => s.settings.lang);
  const setRole = useStore((s) => s.setRole);
  const loc = useLocation();
  useEffect(() => { document.documentElement.classList.toggle('dark', theme === 'dark'); }, [theme]);
  useEffect(() => { document.documentElement.classList.toggle('text-large', textSize === 'lg'); }, [textSize]);
  useEffect(() => { if (i18n.language !== lang) void i18n.changeLanguage(lang); }, [lang, i18n]);
  useEffect(() => {
    const p = loc.pathname;
    if (p.startsWith('/farmer')) setRole('farmer');
    else if (p.startsWith('/operator')) setRole('operator');
    else if (p.startsWith('/admin')) setRole('admin');
  }, [loc.pathname, setRole]);
  return null;
}

export function MissionRunner() {
  const tick = useStore((s) => s.tickMissions);
  const has = useStore((s) => s.missions.length > 0);
  useEffect(() => {
    if (!has) return;
    const iv = setInterval(tick, 250);
    return () => clearInterval(iv);
  }, [has, tick]);
  return null;
}
