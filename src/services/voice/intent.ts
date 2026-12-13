import type { Crop, Farm, Lang, Service, Slot } from '@/types';

/**
 * Keyword intent matching for voice booking. Browsers have no Bhojpuri speech model, so Bhojpuri speech is recognised
 * with the Hindi model (hi-IN) and matched against this Bhojpuri + Hindi + English dictionary (Devanagari and Roman).
 * Production: replace with an NLU call (e.g. Bhashini) — see speech.ts `BhashiniAdapter`.
 */
export type Intent = 'book' | 'health' | 'unknown';
export type When = 'today' | 'tomorrow' | 'day_after';
export interface ParsedIntent { intent: Intent; service: Service; crop?: Crop; farmId?: string; when: When; slot: Slot; matched: string[] }

const W = (s: string) => s.split('|');
const DICT = {
  scan: W('scan|scanning|check|inspect|survey|jaanch|janch|jaach|jach|jaanch|skain|sken|nirikshan|जांच|जाँच|जांचे|स्कैन|निरीक्षण|देखे|देखना|चेक|जाँच करावे'),
  spray: W('spray|chhidkav|chhidkaw|chidkav|dawa|dawai|davai|chhirkaw|छिड़काव|छिडकाव|स्प्रे|दवा|दवाई|छिरकाव'),
  treat: W('treatment|ilaaj|ilaj|upchar|इलाज|उपचार'),
  book: W('book|booking|bulao|bula|bhejo|chahiye|karna|karwana|karawe|karaweke|karava|chahi|बुक|बुलाओ|भेजो|चाहिए|करना|करवाना|करावे|कराईं|चाही|बोलाईं|मंगाईं'),
  health: W('health|haal|hal|sehat|status|report|kaisa|kaisan|हाल|सेहत|रिपोर्ट|कैसा|कइसन|स्थिति'),
  today: W('today|aaj|aj|आज'),
  tomorrow: W('tomorrow|kal|kalh|kaal|kaalh|काल|कल|काल्ह|कालह'),
  day_after: W('parson|parso|parsu|day after|परसों|परसो|परसूं'),
  morning: W('morning|subah|subha|savere|sawere|bihane|bhor|सुबह|सवेरे|बिहाने|भोरे|भोर'),
  afternoon: W('afternoon|noon|dopahar|dupahar|dupahariya|दोपहर|दुपहरिया|दुपहर'),
  evening: W('evening|shaam|sham|saanjh|sanjh|sanjha|शाम|साँझ|सांझ|सांझा'),
};
const CROP_WORDS: Record<Crop, string[]> = {
  tomato: W('tomato|tamatar|tamaatar|टमाटर'),
  potato: W('potato|aloo|alu|आलू|अलुआ'),
  cauliflower: W('cauliflower|gobhi|gobi|फूलगोभी|गोभी'),
  brinjal: W('brinjal|baingan|bhanta|bhata|बैंगन|भंटा'),
  okra: W('okra|bhindi|bhendi|भिंडी|भिंडी'),
  chilli: W('chilli|chili|mirch|mirchi|मिर्च|मिरचा|मरिचा'),
  paddy: W('paddy|rice|dhaan|dhan|धान'),
  wheat: W('wheat|gehun|gehu|गेहूं|गेहूँ|गहूम'),
};

const norm = (s: string) => s.toLowerCase().normalize('NFC').replace(/[।,.!?]/g, ' ');
const has = (text: string, words: string[]) => words.find((w) => (/[a-z]/.test(w) ? new RegExp(`(^|\\s)${w}(\\s|$)`).test(text) || (w.length > 4 && text.includes(w)) : text.includes(w)));

export function parseIntent(raw: string, _lang: Lang, farms: Farm[]): ParsedIntent {
  const text = ` ${norm(raw)} `;
  const matched: string[] = [];
  const hit = (k: keyof typeof DICT) => { const w = has(text, DICT[k]); if (w) matched.push(w); return !!w; };
  const isSpray = hit('spray'), isScan = hit('scan'), isTreat = hit('treat'), isBook = hit('book'), isHealth = hit('health');
  let crop: Crop | undefined;
  for (const [c, words] of Object.entries(CROP_WORDS) as [Crop, string[]][]) { const w = has(text, words); if (w) { crop = c; matched.push(w); break; } }
  const when: When = hit('day_after') ? 'day_after' : hit('tomorrow') ? 'tomorrow' : hit('today') ? 'today' : 'tomorrow';
  const slot: Slot = hit('evening') ? 'evening' : hit('afternoon') ? 'afternoon' : 'morning';
  const service: Service = isSpray && !isScan ? 'spray' : (isTreat || (isSpray && isScan)) ? 'scan_treat' : 'scan';
  const farm = (crop && farms.find((f) => f.crop === crop)) || (farms.length === 1 ? farms[0] : undefined);
  const intent: Intent = isScan || isSpray || isTreat || (isBook && !!crop) ? 'book' : isHealth ? 'health' : 'unknown';
  return { intent, service, crop: crop ?? farm?.crop, farmId: farm?.id, when, slot, matched };
}

/** Phrases shown as tappable suggestions (and used by the Guided Demo). */
export const SUGGESTED: Record<Lang, string[]> = {
  en: ['Scan my tomato field tomorrow morning', 'Book a spray for my potato farm today evening', 'How is my farm health?'],
  hi: ['कल सुबह मेरे टमाटर के खेत का स्कैन करना है', 'आज शाम आलू के खेत में दवा का छिड़काव करवाना है', 'मेरे खेत का हाल बताओ'],
  bho: ['काल्ह बिहाने हमार टमाटर के खेत के जाँच करावे के बा', 'आज साँझ आलू के खेत में दवा छिरकाव करावे के बा', 'हमार खेत के हाल बताईं'],
};
