import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { Volume2, Smartphone, ArrowRight, Check } from 'lucide-react';
import clsx from 'clsx';
import { useFarmer, useStore } from '@/store';
import { Button, Field, inputCls, toast } from '@/components/ui';
import { LANGS } from '@/components/Shell';
import { speak } from '@/services/voice/speech';
import type { Lang } from '@/types';
import i18n from '@/i18n';

const GREET: Record<Lang, string> = { en: 'Welcome to AgriVision. Choose English.', hi: 'एग्रीविज़न में आपका स्वागत है। हिन्दी चुनें।', bho: 'एग्रीविज़न में राउर स्वागत बा। भोजपुरी चुनीं।' };

export function Onboarding() {
  const { t } = useTranslation();
  const farmer = useFarmer();
  const { setSettings, completeOnboarding } = useStore();
  const lang = useStore((s) => s.settings.lang);
  const voiceOn = useStore((s) => s.settings.voice);
  const [step, setStep] = useState(0);
  const [phone, setPhone] = useState(farmer.phone);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [name, setName] = useState(farmer.name);
  const [village, setVillage] = useState(farmer.village);
  const choose = (l: Lang) => { setSettings({ lang: l }); void i18n.changeLanguage(l); };
  return (
    <div className="flex flex-1 flex-col px-5 pb-8 pt-6">
      <div className="mb-6 flex items-center gap-3">
        <img src="/icon.svg" alt="" width={44} height={44} className="rounded-xl" />
        <div>
          <p className="text-lg font-bold">Agri<span className="text-primary">Vision</span></p>
          <p className="text-xs text-muted">{t('brand.tagline')}</p>
        </div>
      </div>
      <div className="mb-6 flex gap-1.5" aria-label={t('onb.progress', { step: step + 1 })}>
        {[0, 1, 2].map((i) => <span key={i} className={clsx('h-1.5 flex-1 rounded-full', i <= step ? 'bg-primary' : 'bg-surface-2')} />)}
      </div>
      <motion.div key={step} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2 }} className="flex flex-1 flex-col">
        {step === 0 && (
          <>
            <h1 className="text-2xl font-bold">{t('onb.chooseLang')}</h1>
            <p className="mb-5 text-muted">{t('onb.chooseLangSub')}</p>
            <div className="space-y-3">
              {LANGS.map((l) => (
                <div key={l.code} className={clsx('flex items-center gap-3 rounded-2xl border-2 bg-surface p-2 pl-4', lang === l.code ? 'border-primary' : 'border-border')}>
                  <button onClick={() => choose(l.code)} aria-pressed={lang === l.code} className="flex min-h-[64px] flex-1 items-center gap-3 text-left">
                    <span className="text-2xl font-bold">{l.label}</span>
                    {lang === l.code && <Check className="text-primary" aria-hidden />}
                  </button>
                  <button onClick={() => { if (!speak(GREET[l.code], l.code, voiceOn)) toast(GREET[l.code], undefined, 'info'); }} aria-label={t('onb.listen', { lang: l.label })} className="grid h-14 w-14 place-items-center rounded-xl bg-surface-2 text-primary">
                    <Volume2 size={24} />
                  </button>
                </div>
              ))}
            </div>
            <Button size="xl" className="mt-auto w-full" icon={ArrowRight} onClick={() => setStep(1)}>{t('common.continue')}</Button>
          </>
        )}
        {step === 1 && (
          <>
            <h1 className="text-2xl font-bold">{t('onb.phoneTitle')}</h1>
            <p className="mb-5 text-muted">{t('onb.phoneSub')}</p>
            <Field label={t('onb.phone')} htmlFor="phone">
              <div className="flex gap-2">
                <span className="grid min-h-[48px] place-items-center rounded-xl border border-border bg-surface-2 px-3 font-medium">+91</span>
                <input id="phone" inputMode="numeric" maxLength={10} className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} />
              </div>
            </Field>
            {!otpSent ? (
              <Button size="xl" className="mt-6 w-full" icon={Smartphone} disabled={phone.length !== 10} onClick={() => { setOtpSent(true); toast(t('onb.otpSent'), t('onb.otpHint'), 'info'); }}>{t('onb.sendOtp')}</Button>
            ) : (
              <>
                <div className="mt-5">
                  <Field label={t('onb.otp')} htmlFor="otp" hint={t('onb.otpHint')}>
                    <input id="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={4} className={clsx(inputCls, 'tnum text-center text-2xl tracking-[0.6em]')} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
                  </Field>
                </div>
                <Button size="xl" className="mt-auto w-full" icon={ArrowRight} disabled={otp.length !== 4} onClick={() => setStep(2)}>{t('onb.verify')}</Button>
              </>
            )}
          </>
        )}
        {step === 2 && (
          <>
            <h1 className="text-2xl font-bold">{t('onb.aboutTitle')}</h1>
            <p className="mb-5 text-muted">{t('onb.aboutSub')}</p>
            <div className="space-y-4">
              <Field label={t('onb.name')} htmlFor="name"><input id="name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} /></Field>
              <Field label={t('onb.village')} htmlFor="village"><input id="village" className={inputCls} value={village} onChange={(e) => setVillage(e.target.value)} /></Field>
            </div>
            <Button size="xl" className="mt-auto w-full" icon={Check} disabled={!name.trim() || !village.trim()} onClick={() => { completeOnboarding({ name: name.trim(), village: village.trim(), phone }); toast(t('onb.done', { name: name.trim() })); }}>{t('onb.start')}</Button>
          </>
        )}
      </motion.div>
    </div>
  );
}
