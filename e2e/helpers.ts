import type { Page } from '@playwright/test';

export const settings = (lang: 'en' | 'hi' | 'bho', theme: 'light' | 'dark' = 'light') => ({
  lang, theme, voice: false, textSize: 'md', aiMode: 'mock', apiBase: 'http://localhost:8000/api', weatherMode: 'mock', mockScenario: 'safe',
  thresholds: { unsafeRain: 50, unsafeWind: 15, unsafeTemp: 35, cautionRain: 30, cautionWind: 10, cautionTemp: 30, cautionHumidity: 40 },
  rates: { scan: 400, scan_treat: 900, spray: 600, fpoDiscountPct: 15, fpoMinFarms: 5 },
});
/** Start from fresh seed data, already onboarded (only session + settings are persisted; zustand merges the rest). */
export async function seedSession(page: Page, lang: 'en' | 'hi' | 'bho' = 'en', theme: 'light' | 'dark' = 'light') {
  await page.addInitScript(([s]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('agrivision-v1', JSON.stringify({ state: { session: { role: 'farmer', onboarded: true, farmerId: 'FR-01', farmId: 'FM-01' }, settings: s }, version: 1 }));
  }, [settings(lang, theme)] as const);
}
/** JS errors, ignoring blocked external tiles / weather (the app falls back to offline visuals and mock weather). */
export function collectErrors(page: Page) {
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/arcgisonline|open-meteo|Failed to load resource|ERR_/i.test(m.text())) errs.push(m.text()); });
  return errs;
}
export const KEY_LEAK = /\b(common|nav|home|farms|book|voice|map|det|treat|safety|hist|op|admin|landing|demo|guided|zone|problem|problemDesc|status|service|slot|crop|onb|settings|profile|weather|sev|via|drone|track|pay|explain|health|notif|roles|unit|thr|when|brand)\.[a-zA-Z][\w.-]*/;
