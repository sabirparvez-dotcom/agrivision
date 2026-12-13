import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { CheckCircle2, Keyboard, Mic, RotateCcw, Square, Volume2, X } from 'lucide-react';
import clsx from 'clsx';
import { useMyFarms, useStore } from '@/store';
import { Button, Card, inputCls, toast } from '@/components/ui';
import { parseIntent, SUGGESTED, type ParsedIntent } from '@/services/voice/intent';
import { speak, WebSpeechAdapter } from '@/services/voice/speech';
import { addDays, dateLong, isoDate } from '@/lib/format';
import type { Booking, Lang } from '@/types';
import { useGuided, useGuidedAction } from '@/features/demo/guided';
import { CROP_EMOJI } from './common';
import { SLOT_TIME } from './Book';

type Phase = 'idle' | 'listening' | 'result' | 'unknown' | 'error' | 'done';
const adapter = new WebSpeechAdapter();
const whenDate = (w: ParsedIntent['when']) => isoDate(addDays(new Date(), w === 'today' ? 0 : w === 'tomorrow' ? 1 : 2));

export default function Voice() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Lang;
  const farms = useMyFarms();
  const voiceOn = useStore((s) => s.settings.voice);
  const createBooking = useStore((s) => s.createBooking);
  const nav = useNavigate();
  const [phase, setPhase] = useState<Phase>('idle');
  const [transcript, setTranscript] = useState('');
  const [typed, setTyped] = useState('');
  const [typing, setTyping] = useState(false);
  const [errCode, setErrCode] = useState('');
  const [intent, setIntent] = useState<ParsedIntent | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);
  const finalRef = useRef('');
  const farm = farms.find((f) => f.id === intent?.farmId);

  const confirmText = useMemo(() => {
    if (!intent || !farm) return '';
    return t('voice.confirmSay', { service: t(`service.${intent.service}`), crop: t(`crop.${farm.crop}`), date: t(`when.${intent.when}`), slot: t(`slot.${intent.slot}`) });
  }, [intent, farm, t]);

  const handle = (text: string) => {
    setTranscript(text);
    const p = parseIntent(text, lang, farms);
    setIntent(p);
    if (p.intent === 'health') {
      setPhase('result');
      const say = t('voice.healthSay');
      speak(say, lang, voiceOn);
      return;
    }
    if (p.intent !== 'book' || !p.farmId) {
      setPhase('unknown');
      speak(t('voice.didntUnderstand'), lang, voiceOn);
      return;
    }
    setPhase('result');
  };
  useEffect(() => {
    if (phase === 'result' && confirmText) speak(confirmText, lang, voiceOn);
  }, [phase, confirmText, lang, voiceOn]);

  const listen = () => {
    if (!adapter.available) { setErrCode('unsupported'); setPhase('error'); return; }
    finalRef.current = '';
    setTranscript('');
    setPhase('listening');
    adapter.start(lang, {
      onPartial: (p) => setTranscript(p),
      onFinal: (f) => { finalRef.current += f; setTranscript(finalRef.current); },
      onError: (code) => { setErrCode(code); setPhase(code === 'no-speech' ? 'unknown' : 'error'); },
      onEnd: () => { if (finalRef.current) handle(finalRef.current); else setPhase((p) => (p === 'listening' ? 'unknown' : p)); },
    });
  };
  const confirm = () => {
    if (!intent || !farm) return;
    const b = createBooking({ farmId: farm.id, service: intent.service, date: whenDate(intent.when), slot: intent.slot, via: 'voice', payment: 'pay_at_visit' });
    setBooking(b);
    setPhase('done');
    speak(t('voice.bookedSay', { id: b.id.replace('BK-', '') }), lang, voiceOn);
    toast(t('book.confirmed'), b.id);
    return b;
  };
  const reset = () => { setPhase('idle'); setTranscript(''); setIntent(null); setBooking(null); };

  // Guided demo: "speak" the first suggested phrase word by word, then confirm.
  useGuidedAction('voice', async ({ wait, done }) => {
    reset();
    await wait(800);
    setPhase('listening');
    const words = SUGGESTED[lang][0].split(' ');
    for (let i = 1; i <= words.length; i++) { setTranscript(words.slice(0, i).join(' ')); await wait(220); }
    handle(SUGGESTED[lang][0]);
    await wait(3200);
    const b = (() => {
      const p = parseIntent(SUGGESTED[lang][0], lang, farms);
      const f = farms.find((x) => x.id === p.farmId)!;
      const bk = createBooking({ farmId: f.id, service: p.service, date: whenDate(p.when), slot: p.slot, via: 'voice', payment: 'pay_at_visit' });
      setBooking(bk); setPhase('done');
      return bk;
    })();
    useGuided.getState().set({ bookingId: b.id });
    await wait(2200);
    done();
  });

  return (
    <div className="flex min-h-[70vh] flex-col">
      <div className="mb-2 flex items-center justify-between">
        <h1 className="text-xl font-bold">{t('voice.title')}</h1>
        <Link to="/farmer" aria-label={t('common.close')} className="grid h-11 w-11 place-items-center rounded-full hover:bg-surface-2"><X /></Link>
      </div>
      <p className="text-sm text-muted">{t('voice.sub')}</p>
      {lang === 'bho' && <p className="mt-1 text-xs text-muted">{t('voice.bhoNote')}</p>}

      {phase !== 'done' && (
        <div className="my-8 flex flex-col items-center gap-4">
          <button onClick={phase === 'listening' ? () => adapter.stop() : listen} aria-label={phase === 'listening' ? t('voice.stop') : t('voice.tapToSpeak')} className={clsx('relative grid h-32 w-32 place-items-center rounded-full text-on-primary shadow-glow', phase === 'listening' ? 'bg-disease' : 'bg-primary')}>
            {phase === 'listening' && <span className="absolute inset-0 animate-ping rounded-full bg-disease/40" />}
            {phase === 'listening' ? <Square size={40} className="relative" /> : <Mic size={52} className="relative" />}
          </button>
          {phase === 'listening' ? <Wave /> : <p className="font-semibold">{t('voice.tapToSpeak')}</p>}
          <div className="min-h-[56px] w-full rounded-2xl border border-border bg-surface p-3 text-center text-lg" aria-live="polite">
            {transcript ? `“${transcript}”` : <span className="text-muted">{phase === 'listening' ? t('voice.listening') : t('voice.transcriptHint')}</span>}
          </div>
        </div>
      )}

      {phase === 'result' && intent?.intent === 'book' && farm && (
        <Card className="space-y-3 border-primary/50">
          <p className="text-sm font-semibold uppercase tracking-wide text-primary">{t('voice.understood')}</p>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <Chip k={t('voice.intent')} v={t(`service.${intent.service}`)} />
            <Chip k={t('book.s.farm')} v={`${CROP_EMOJI[farm.crop]} ${t(`crop.${farm.crop}`)}`} />
            <Chip k={t('book.date')} v={`${t(`when.${intent.when}`)} · ${dateLong(whenDate(intent.when))}`} />
            <Chip k={t('book.slot')} v={`${t(`slot.${intent.slot}`)} (${SLOT_TIME[intent.slot]})`} />
          </div>
          <button onClick={() => speak(confirmText, lang, voiceOn)} className="flex w-full items-start gap-2 rounded-xl bg-surface-2 p-3 text-left text-sm"><Volume2 size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden /> {confirmText}</button>
          <div className="grid grid-cols-2 gap-2">
            <Button size="lg" variant="secondary" icon={RotateCcw} onClick={reset}>{t('voice.again')}</Button>
            <Button size="lg" icon={CheckCircle2} onClick={confirm}>{t('common.confirm')}</Button>
          </div>
        </Card>
      )}
      {phase === 'result' && intent?.intent === 'health' && (
        <Card className="space-y-3">
          <p>{t('voice.healthSay')}</p>
          <Button size="lg" className="w-full" onClick={() => nav(`/farmer/map/${farms[0].id}`)}>{t('home.openMap')}</Button>
        </Card>
      )}
      {(phase === 'unknown' || phase === 'error') && (
        <Card className="space-y-2 border-warning/50">
          <p className="font-semibold">{phase === 'error' ? t(`voice.err.${['unsupported', 'not-allowed', 'network'].includes(errCode) ? errCode : 'generic'}`) : t('voice.didntUnderstand')}</p>
          <p className="text-sm text-muted">{t('voice.trySaying')}</p>
        </Card>
      )}
      {phase === 'done' && booking && (
        <div className="my-6 flex flex-col items-center gap-3 text-center">
          <CheckCircle2 size={72} className="text-primary" aria-hidden />
          <h2 className="text-2xl font-bold">{t('book.confirmed')}</h2>
          <p className="text-muted">{t('voice.bookedText', { id: booking.id })}</p>
          <Button size="xl" className="w-full" onClick={() => nav(`/farmer/track/${booking.id}`)}>{t('book.track')}</Button>
        </div>
      )}

      {phase !== 'done' && phase !== 'result' && (
        <div className="mt-auto space-y-2 pt-6">
          <p className="text-sm font-semibold text-muted">{t('voice.suggested')}</p>
          {SUGGESTED[lang].map((s) => (
            <button key={s} onClick={() => handle(s)} className="flex min-h-[52px] w-full items-center gap-2 rounded-2xl border border-border bg-surface px-3 text-left text-sm hover:border-primary/60">
              <Mic size={16} className="shrink-0 text-primary" aria-hidden />{s}
            </button>
          ))}
          {typing ? (
            <form onSubmit={(e) => { e.preventDefault(); if (typed.trim()) handle(typed.trim()); }} className="flex gap-2">
              <label htmlFor="typed" className="sr-only">{t('voice.type')}</label>
              <input id="typed" className={inputCls} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={SUGGESTED[lang][0]} />
              <Button type="submit" size="lg">{t('common.go')}</Button>
            </form>
          ) : (
            <Button variant="ghost" icon={Keyboard} className="w-full" onClick={() => setTyping(true)}>{t('voice.type')}</Button>
          )}
        </div>
      )}
    </div>
  );
}
const Chip = ({ k, v }: { k: string; v: string }) => (
  <div className="rounded-xl bg-surface-2 p-2"><p className="text-xs text-muted">{k}</p><p className="font-semibold">{v}</p></div>
);
function Wave() {
  return (
    <div className="flex h-10 items-center gap-1" aria-hidden>
      {Array.from({ length: 16 }).map((_, i) => (
        <motion.span key={i} className="w-1.5 rounded-full bg-primary" animate={{ height: [8, 32, 12, 26, 8] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.06 }} />
      ))}
    </div>
  );
}
