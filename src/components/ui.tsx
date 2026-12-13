import { forwardRef, useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { create } from 'zustand';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, Loader2, RefreshCw, WifiOff, X, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import clsx from 'clsx';

export { clsx as cx };

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent';
export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg' | 'xl'; loading?: boolean; icon?: LucideIcon }>(
  ({ variant = 'primary', size = 'md', loading, icon: Icon, className, children, disabled, ...p }, ref) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={clsx(
        'inline-flex select-none items-center justify-center gap-2 rounded-xl font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' && 'min-h-[36px] px-3 text-sm',
        size === 'md' && 'min-h-[44px] px-4 text-sm',
        size === 'lg' && 'min-h-[48px] px-5 text-base',
        size === 'xl' && 'min-h-[60px] px-6 text-lg',
        variant === 'primary' && 'bg-primary text-on-primary hover:bg-primary/90',
        variant === 'accent' && 'bg-accent text-on-primary hover:bg-accent/90',
        variant === 'secondary' && 'border border-border bg-surface-2 text-text hover:border-primary/60',
        variant === 'ghost' && 'text-text hover:bg-surface-2',
        variant === 'danger' && 'bg-disease text-white hover:bg-disease/90',
        className,
      )}
      {...p}
    >
      {loading ? <Loader2 className="animate-spin" size={18} aria-hidden /> : Icon ? <Icon size={size === 'xl' ? 24 : 18} aria-hidden /> : null}
      {children}
    </button>
  ),
);

export function Card({ children, className, title, action, as: As = 'section' }: { children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode; as?: 'section' | 'div' | 'article' }) {
  return (
    <As className={clsx('rounded-card border border-border bg-surface p-4', className)}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="text-base font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </As>
  );
}

export function Badge({ children, tone = 'muted', icon: Icon, className }: { children: ReactNode; tone?: 'healthy' | 'disease' | 'water' | 'warning' | 'primary' | 'muted' | 'accent'; icon?: LucideIcon; className?: string }) {
  const tones = {
    healthy: 'bg-healthy/15 text-healthy border-healthy/30',
    disease: 'bg-disease/15 text-disease border-disease/30',
    water: 'bg-water/15 text-water border-water/30',
    warning: 'bg-warning/15 text-warning border-warning/30',
    primary: 'bg-primary/15 text-primary border-primary/30',
    accent: 'bg-accent/15 text-accent border-accent/30',
    muted: 'bg-surface-2 text-muted border-border',
  };
  return (
    <span className={clsx('inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold', tones[tone], className)}>
      {Icon && <Icon size={13} aria-hidden />}
      {children}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={clsx('animate-pulse rounded-xl bg-surface-2', className)} />;
}
export function PageSkeleton() {
  return (
    <div className="space-y-3 p-4" aria-busy>
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-40" />
      <Skeleton className="h-24" />
    </div>
  );
}

export function Empty({ icon: Icon = Info, title, text, action }: { icon?: LucideIcon; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-card border border-dashed border-border p-8 text-center">
      <Icon size={36} className="text-muted" aria-hidden />
      <p className="font-semibold">{title}</p>
      {text && <p className="max-w-sm text-sm text-muted">{text}</p>}
      {action}
    </div>
  );
}
export function ErrorState({ text, onRetry }: { text: string; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-card border border-disease/40 bg-disease/10 p-6 text-center">
      <AlertTriangle className="text-disease" aria-hidden />
      <p className="text-sm">{text}</p>
      {onRetry && <Button variant="secondary" size="sm" icon={RefreshCw} onClick={onRetry}>{t('common.retry')}</Button>}
    </div>
  );
}

/** Bottom sheet on phones, side panel on wide screens. Escape and backdrop close it; focus moves into it. */
export function Sheet({ open, onClose, title, children, side = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; side?: boolean }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    return () => { document.removeEventListener('keydown', k); prev?.focus?.(); };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[1200]">
          <motion.div className="absolute inset-0 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            ref={ref}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={side ? { x: 40, opacity: 0 } : { y: 60, opacity: 0 }}
            animate={side ? { x: 0, opacity: 1 } : { y: 0, opacity: 1 }}
            exit={side ? { x: 40, opacity: 0 } : { y: 60, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className={clsx(
              'absolute flex flex-col overflow-hidden border border-border bg-surface shadow-2xl outline-none',
              side ? 'inset-y-0 right-0 w-full max-w-md' : 'inset-x-0 bottom-0 mx-auto max-h-[88vh] w-full max-w-lg rounded-t-3xl pb-[env(safe-area-inset-bottom)]',
            )}
          >
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
              <h2 className="text-lg font-semibold">{title}</h2>
              <button onClick={onClose} aria-label={t('common.close')} className="grid h-11 w-11 place-items-center rounded-full hover:bg-surface-2">
                <X size={20} />
              </button>
            </div>
            <div className="overflow-y-auto p-4">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Switch({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; id: string }) {
  return (
    <label htmlFor={id} className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3">
      <span>{label}</span>
      <button id={id} role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className={clsx('relative h-7 w-12 shrink-0 rounded-full transition-colors', checked ? 'bg-primary' : 'bg-border')}>
        <span className={clsx('absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-6' : 'left-1')} />
      </button>
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: LucideIcon }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1 rounded-xl border border-border bg-surface-2 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx('inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors', value === o.value ? 'bg-surface text-text shadow ring-1 ring-primary/40' : 'text-muted hover:text-text')}
        >
          {o.icon && <o.icon size={15} aria-hidden />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const inputCls = 'min-h-[48px] w-full rounded-xl border border-border bg-surface-2 px-3 text-base text-text placeholder:text-muted focus:border-primary focus:outline-none';
export function Field({ label, children, hint, htmlFor }: { label: string; children: ReactNode; hint?: string; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="block space-y-1.5">
      <span className="text-sm font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted">{hint}</span>}
    </label>
  );
}

// ---------------------------------------------------------------- toasts
type Tone = 'success' | 'info' | 'error' | 'warning';
interface Toast { id: number; title: string; body?: string; tone: Tone }
const useToasts = create<{ list: Toast[] }>(() => ({ list: [] }));
let tid = 0;
export function toast(title: string, body?: string, tone: Tone = 'success') {
  const id = ++tid;
  useToasts.setState((s) => ({ list: [...s.list, { id, title, body, tone }].slice(-4) }));
  setTimeout(() => useToasts.setState((s) => ({ list: s.list.filter((x) => x.id !== id) })), 4200);
}
export function Toasts() {
  const list = useToasts((s) => s.list);
  const icons = { success: CheckCircle2, info: Info, error: AlertTriangle, warning: AlertTriangle };
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-16 z-[1500] flex flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {list.map((t) => {
          const I = icons[t.tone];
          return (
            <motion.div key={t.id} initial={{ y: -12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} className="glass pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl p-3 shadow-xl">
              <I size={20} className={clsx(t.tone === 'success' && 'text-healthy', t.tone === 'info' && 'text-water', t.tone === 'error' && 'text-disease', t.tone === 'warning' && 'text-warning')} aria-hidden />
              <div className="min-w-0">
                <p className="text-sm font-semibold">{t.title}</p>
                {t.body && <p className="text-sm text-muted">{t.body}</p>}
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

export function useOnline() {
  const [on, setOn] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const a = () => setOn(true), b = () => setOn(false);
    window.addEventListener('online', a);
    window.addEventListener('offline', b);
    return () => { window.removeEventListener('online', a); window.removeEventListener('offline', b); };
  }, []);
  return on;
}
export function OfflineBanner() {
  const { t } = useTranslation();
  const on = useOnline();
  if (on) return null;
  return (
    <div role="status" className="flex items-center justify-center gap-2 bg-warning px-4 py-1.5 text-sm font-medium text-black">
      <WifiOff size={16} aria-hidden /> {t('common.offline')}
    </div>
  );
}
