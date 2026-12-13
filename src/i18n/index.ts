import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import hi from './hi.json';
import bho from './bho.json';

/** Every visible string lives in en/hi/bho.json, generated from scripts/i18n-source.mjs (npm run i18n). */
const saved = (() => {
  try {
    return JSON.parse(localStorage.getItem('agrivision-v1') ?? '{}')?.state?.settings?.lang;
  } catch {
    return undefined;
  }
})();

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, hi: { translation: hi }, bho: { translation: bho } },
  lng: saved ?? 'en',
  fallbackLng: { bho: ['hi', 'en'], default: ['en'] },
  interpolation: { escapeValue: false },
  returnNull: false,
});
const setLangAttr = (l: string) => {
  if (typeof document !== 'undefined') document.documentElement.lang = l === 'bho' ? 'bho' : l;
};
setLangAttr(i18n.language);
i18n.on('languageChanged', setLangAttr);
export default i18n;
