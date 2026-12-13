import type { Lang } from '@/types';

/** Speech-to-text adapter. Web Speech API in the browser; a production adapter (e.g. Bhashini ASR for Bhojpuri) can be dropped in. */
export interface SpeechAdapter {
  readonly available: boolean;
  start(lang: Lang, handlers: { onPartial: (t: string) => void; onFinal: (t: string) => void; onError: (code: string) => void; onEnd: () => void }): void;
  stop(): void;
}

/** BCP-47 tag per app language. Bhojpuri has no browser model, so it uses Hindi recognition + the Bhojpuri keyword dictionary. */
export const recognitionLang = (l: Lang) => (l === 'en' ? 'en-IN' : 'hi-IN');

type SR = { lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number; start(): void; stop(): void; abort(): void; onresult: ((e: any) => void) | null; onerror: ((e: any) => void) | null; onend: (() => void) | null };

export class WebSpeechAdapter implements SpeechAdapter {
  private rec: SR | null = null;
  get available() {
    return typeof window !== 'undefined' && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
  }
  start(lang: Lang, h: Parameters<SpeechAdapter['start']>[1]) {
    const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Ctor) return h.onError('unsupported');
    const rec: SR = new Ctor();
    rec.lang = recognitionLang(lang);
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e: any) => {
      let interim = '', final = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t; else interim += t;
      }
      if (interim) h.onPartial(interim);
      if (final) h.onFinal(final);
    };
    rec.onerror = (e: any) => h.onError(e.error ?? 'error');
    rec.onend = () => h.onEnd();
    this.rec = rec;
    try { rec.start(); } catch { h.onError('busy'); }
  }
  stop() { this.rec?.stop(); }
}

/** Placeholder for a production speech API (e.g. Bhashini: Bhojpuri ASR + TTS). Not configured in the prototype. */
export class BhashiniAdapter implements SpeechAdapter {
  readonly available = false;
  start(_lang: Lang, h: Parameters<SpeechAdapter['start']>[1]) { h.onError('not-configured'); }
  stop() {}
}

/** Text-to-speech for spoken confirmations. Bhojpuri text is read with a Hindi voice. */
export function speak(text: string, lang: Lang, enabled = true) {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = recognitionLang(lang);
  const v = window.speechSynthesis.getVoices().find((x) => x.lang === u.lang) ?? window.speechSynthesis.getVoices().find((x) => x.lang.startsWith(u.lang.slice(0, 2)));
  if (v) u.voice = v;
  u.rate = 0.95;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
  return true;
}
