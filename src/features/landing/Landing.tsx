import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { ArrowRight, BrainCircuit, CalendarCheck, Check, Crosshair, Droplets, LineChart, Mic, PlayCircle, Plane, ScanLine, ShieldCheck, SprayCan, Stethoscope, Map as MapIcon, Sparkles } from 'lucide-react';
import { Logo, LangSelect, ThemeToggle } from '@/components/Shell';
import { Button } from '@/components/ui';
import { useGuided } from '@/features/demo/guided';
import { useStore } from '@/store';
import { DEMO_PROFILE, generateScan } from '@/services/ai/scanGenerator';
import { cellType } from '@/components/maps';
import { DEMO_FARM_ID } from '@/data/seed';

function Counter({ to, decimals = 0, suffix = '' }: { to: number; decimals?: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const [v, setV] = useState(reduce ? to : 0);
  useEffect(() => {
    if (!inView || reduce) return;
    let raf = 0; const s = performance.now();
    const step = (n: number) => { const p = Math.min(1, (n - s) / 1400); setV(to * (1 - Math.pow(1 - p, 3))); if (p < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [inView, to, reduce]);
  return <span ref={ref} className="tnum">{v.toFixed(decimals)}{suffix}</span>;
}

/** Hero visual: a drone sweeps across a real field photo; the scan line reveals the AI health overlay. */
function HeroScan() {
  const { t } = useTranslation();
  const farm = useStore((s) => s.farms.find((f) => f.id === DEMO_FARM_ID))!;
  const [cells] = useState(() => generateScan(farm, DEMO_PROFILE, { seed: 14 }).cells);
  const reduce = useReducedMotion();
  const cols = 40, rows = 25;
  const color = { healthy: 'rgb(var(--healthy))', disease: 'rgb(var(--disease))', water: 'rgb(var(--water))', pest: 'rgb(var(--warning))' };
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[28px] border border-border shadow-2xl">
      <img src="/img/deck/aerial-fields.jpg" alt={t('landing.heroAlt')} className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/10" />
      <motion.div className="absolute inset-[12%_10%]" initial={{ clipPath: 'inset(0 100% 0 0)' }} animate={{ clipPath: reduce ? 'inset(0 0% 0 0)' : ['inset(0 100% 0 0)', 'inset(0 0% 0 0)', 'inset(0 0% 0 0)', 'inset(0 100% 0 0)'] }} transition={{ duration: 9, times: [0, 0.45, 0.85, 1], repeat: Infinity, ease: 'linear' }}>
        <svg viewBox={`0 0 ${cols} ${rows}`} preserveAspectRatio="none" className="h-full w-full" aria-hidden>
          {cells.map((v, i) => <rect key={i} x={i % cols} y={Math.floor(i / cols)} width="1.02" height="1.02" fill={color[cellType(v)]} opacity={v ? 0.78 : 0.32} />)}
        </svg>
        <div className="absolute inset-0 rounded-lg border-2 border-dashed border-white/80" />
      </motion.div>
      {!reduce && (
        <motion.div className="absolute inset-y-[8%] w-1 rounded-full bg-accent shadow-[0_0_24px_6px_rgba(163,230,53,.6)]" initial={{ left: '10%' }} animate={{ left: ['10%', '90%', '90%', '10%'] }} transition={{ duration: 9, times: [0, 0.45, 0.85, 1], repeat: Infinity, ease: 'linear' }}>
          <Plane className="absolute -left-4 -top-9 rotate-90 text-accent drop-shadow-[0_0_8px_rgba(163,230,53,.9)]" size={36} aria-hidden />
        </motion.div>
      )}
      <div className="glass absolute bottom-4 left-4 right-4 flex flex-wrap items-center gap-3 rounded-2xl p-3 text-sm">
        <span className="font-semibold">{t('landing.heroCard')}</span>
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-healthy" />78%</span>
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-disease" />7.4%</span>
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-water" />18%</span>
        <span className="ml-auto rounded-full bg-accent/20 px-2.5 py-0.5 font-bold text-accent">82/100</span>
      </div>
    </div>
  );
}

export default function Landing() {
  const { t } = useTranslation();
  const startGuided = useGuided((s) => s.start);
  const steps = [
    { icon: CalendarCheck, k: 'book' }, { icon: Plane, k: 'scan' }, { icon: BrainCircuit, k: 'analyse' },
    { icon: Crosshair, k: 'detect' }, { icon: Stethoscope, k: 'treat' }, { icon: LineChart, k: 'track' },
  ];
  const features = [
    { icon: ScanLine, k: 'scan' }, { icon: BrainCircuit, k: 'ai' }, { icon: Droplets, k: 'water' },
    { icon: SprayCan, k: 'precision' }, { icon: Mic, k: 'voice' }, { icon: ShieldCheck, k: 'safety' },
  ];
  const plans = [
    { k: 'payPerScan', price: '₹400', unit: t('landing.plans.perAcre') },
    { k: 'subscription', price: '₹1,200', unit: t('landing.plans.perAcreSeason'), popular: true },
    { k: 'fpo', price: '−15%', unit: t('landing.plans.bulk') },
    { k: 'spray', price: '₹600', unit: t('landing.plans.perAcre') },
  ];
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-[1000] border-b border-border bg-bg/85 backdrop-blur">
        <div className="safe-x mx-auto flex h-16 max-w-7xl items-center gap-3">
          <Logo />
          <nav aria-label={t('landing.nav')} className="ml-6 hidden gap-5 text-sm text-muted lg:flex">
            <a href="#problem" className="hover:text-text">{t('landing.navProblem')}</a>
            <a href="#how" className="hover:text-text">{t('landing.navHow')}</a>
            <a href="#features" className="hover:text-text">{t('landing.navFeatures')}</a>
            <a href="#pricing" className="hover:text-text">{t('landing.navPricing')}</a>
            <Link to="/demo" className="hover:text-text">{t('nav.liveDemo')}</Link>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <LangSelect compact />
            <ThemeToggle />
            <Link to="/farmer" className="hidden sm:block"><Button size="sm">{t('landing.openApp')}</Button></Link>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -left-40 -top-40 h-[480px] w-[480px] rounded-full bg-primary/15 blur-3xl" aria-hidden />
        <div className="safe-x relative mx-auto grid max-w-7xl items-center gap-10 py-12 md:py-20 lg:grid-cols-2">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-sm font-medium text-primary"><Sparkles size={15} aria-hidden /> {t('landing.badge')}</span>
            <h1 className="text-[2.4rem] font-bold leading-[1.05] tracking-tight md:text-6xl">
              AgriVision<span className="block text-2xl font-semibold text-muted md:text-3xl">{t('landing.heroTitle')}</span>
            </h1>
            <p className="flex flex-wrap gap-x-3 gap-y-1 text-lg font-semibold text-accent">
              {['scan', 'detect', 'decide', 'treat', 'monitor'].map((w, i) => <span key={w}>{i > 0 && <span className="mr-3 text-muted">·</span>}{t(`landing.tag.${w}`)}</span>)}
            </p>
            <p className="max-w-xl text-lg text-muted">{t('landing.heroText')}</p>
            <div className="flex flex-wrap gap-3">
              <Link to="/farmer/book"><Button size="xl" icon={Plane}>{t('landing.ctaBook')}</Button></Link>
              <Link to="/demo"><Button size="xl" variant="secondary" icon={PlayCircle}>{t('landing.ctaDemo')}</Button></Link>
            </div>
            <p className="text-sm text-muted">{t('landing.position')}</p>
          </div>
          <HeroScan />
        </div>
      </section>

      <section id="problem" className="border-y border-border bg-surface">
        <div className="safe-x mx-auto max-w-7xl py-16">
          <p className="text-sm font-semibold uppercase tracking-wider text-disease">{t('landing.problem.kicker')}</p>
          <h2 className="mt-2 max-w-3xl text-3xl font-bold">{t('landing.problem.title')}</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="rounded-card border border-border bg-bg p-6"><p className="text-4xl font-bold text-primary"><Counter to={221} /> <span className="text-2xl">{t('landing.problem.mt')}</span></p><p className="mt-2 text-muted">{t('landing.problem.s1')}</p></div>
            <div className="rounded-card border border-border bg-bg p-6"><p className="text-4xl font-bold text-warning"><Counter to={4} />–<Counter to={8} suffix="%" /></p><p className="mt-2 text-muted">{t('landing.problem.s2')}</p></div>
            <div className="rounded-card border border-border bg-bg p-6"><p className="text-4xl font-bold text-disease"><Counter to={8.8} decimals={1} />–<Counter to={17.6} decimals={1} /> <span className="text-2xl">{t('landing.problem.mt')}</span></p><p className="mt-2 text-muted">{t('landing.problem.s3')}</p></div>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <p className="rounded-card border border-border bg-bg p-5">{t('landing.problem.p4')}</p>
            <p className="rounded-card border border-border bg-bg p-5">{t('landing.problem.p5')}</p>
          </div>
          <p className="mt-6 text-sm text-muted">{t('landing.problem.bihar')}</p>
        </div>
      </section>

      <section id="how" className="safe-x mx-auto max-w-7xl py-16">
        <h2 className="text-3xl font-bold">{t('landing.how.title')}</h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map((s, i) => (
            <motion.li key={s.k} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }} className="flex gap-4 rounded-card border border-border bg-surface p-5">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary"><s.icon aria-hidden /></span>
              <div><p className="text-xs font-semibold text-muted">{t('landing.how.step', { n: i + 1 })}</p><p className="text-lg font-semibold">{t(`landing.how.${s.k}`)}</p><p className="text-sm text-muted">{t(`landing.how.${s.k}Desc`)}</p></div>
            </motion.li>
          ))}
        </ol>
      </section>

      <section id="features" className="border-y border-border bg-surface">
        <div className="safe-x mx-auto max-w-7xl py-16">
          <h2 className="text-3xl font-bold">{t('landing.features.title')}</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.k} className="rounded-card border border-border bg-bg p-6">
                <f.icon className="text-accent" size={28} aria-hidden />
                <p className="mt-3 text-lg font-semibold">{t(`landing.features.${f.k}`)}</p>
                <p className="text-sm text-muted">{t(`landing.features.${f.k}Desc`)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="safe-x mx-auto grid max-w-7xl items-center gap-10 py-16 lg:grid-cols-2">
        <img src="/img/deck/terraces-drone.jpg" alt={t('landing.whyAlt')} className="aspect-[4/3] w-full rounded-[28px] object-cover" loading="lazy" />
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">{t('landing.why.kicker')}</p>
          <h2 className="mt-2 text-3xl font-bold">{t('landing.position')}</h2>
          <ul className="mt-6 space-y-3">
            {['p1', 'p2', 'p3', 'p4', 'p5'].map((k) => <li key={k} className="flex gap-3"><Check className="mt-0.5 shrink-0 text-primary" aria-hidden /><span>{t(`landing.why.${k}`)}</span></li>)}
          </ul>
        </div>
      </section>

      <section id="pricing" className="border-y border-border bg-surface">
        <div className="safe-x mx-auto max-w-7xl py-16">
          <h2 className="text-3xl font-bold">{t('landing.plans.title')}</h2>
          <p className="mt-1 text-muted">{t('landing.plans.sub')}</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {plans.map((p) => (
              <div key={p.k} className={`relative flex flex-col rounded-card border bg-bg p-6 ${p.popular ? 'border-primary shadow-glow' : 'border-border'}`}>
                {p.popular && <span className="absolute -top-3 left-6 rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-on-primary">{t('landing.plans.popular')}</span>}
                <p className="text-lg font-semibold">{t(`landing.plans.${p.k}`)}</p>
                <p className="mt-2"><span className="tnum text-3xl font-bold">{p.price}</span> <span className="text-sm text-muted">{p.unit}</span></p>
                <p className="mt-2 flex-1 text-sm text-muted">{t(`landing.plans.${p.k}Desc`)}</p>
                <Link to="/farmer/book" className="mt-4"><Button variant={p.popular ? 'primary' : 'secondary'} className="w-full">{t('landing.ctaBook')}</Button></Link>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-card border border-dashed border-border p-4 text-sm">
            <span className="rounded-full bg-accent/20 px-2.5 py-0.5 font-semibold text-accent">{t('landing.plans.soon')}</span>
            {t('landing.plans.b2b')}
          </div>
          <p className="mt-3 text-xs text-muted">{t('common.samplePrice')}</p>
        </div>
      </section>

      <section className="safe-x mx-auto max-w-7xl py-16">
        <div className="relative overflow-hidden rounded-[28px] border border-border">
          <img src="/img/deck/green-rows.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 to-black/30" />
          <div className="relative space-y-4 p-8 text-white md:p-12">
            <h2 className="max-w-xl text-3xl font-bold">{t('landing.demoTitle')}</h2>
            <p className="max-w-xl text-white/80">{t('landing.demoText')}</p>
            <div className="flex flex-wrap gap-3">
              <Link to="/demo"><Button size="lg" icon={MapIcon}>{t('landing.ctaDemo')}</Button></Link>
              <Button size="lg" variant="secondary" icon={PlayCircle} onClick={startGuided}>{t('demo.guided')}</Button>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="safe-x mx-auto flex max-w-7xl flex-col gap-4 py-10 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <Logo />
            <p className="max-w-md text-muted">{t('landing.vision')}</p>
          </div>
          <div className="flex flex-wrap gap-4 text-sm text-muted">
            <Link to="/farmer" className="hover:text-text">{t('roles.farmer')}</Link>
            <Link to="/operator" className="hover:text-text">{t('roles.operator')}</Link>
            <Link to="/admin" className="hover:text-text">{t('roles.admin')}</Link>
            <Link to="/demo" className="inline-flex items-center gap-1 hover:text-text">{t('nav.liveDemo')} <ArrowRight size={14} aria-hidden /></Link>
          </div>
        </div>
        <p className="safe-x mx-auto max-w-7xl pb-8 text-xs text-muted">{t('landing.footerNote')}</p>
      </footer>
    </div>
  );
}
