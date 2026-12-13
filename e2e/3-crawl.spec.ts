import { expect, test } from '@playwright/test';
import { collectErrors, KEY_LEAK, seedSession } from './helpers';

const ROUTES = ['/', '/demo', '/farmer', '/farmer/farms', '/farmer/farms/new', '/farmer/book', '/farmer/voice', '/farmer/track/BK-1041', '/farmer/map/FM-01',
  '/farmer/safety', '/farmer/history', '/farmer/profile', '/operator', '/operator/mission/BK-1041', '/operator/spray/BK-1039', '/operator/upload', '/operator/fleet',
  '/admin', '/admin/bulk', '/admin/settings', '/no-such-page'];

for (const [lang, theme] of [['en', 'dark'], ['hi', 'light'], ['bho', 'dark']] as const) {
  test(`every screen at 360 px in ${lang} (${theme}): no errors, no overflow, no untranslated keys`, async ({ page }) => {
    const errs = collectErrors(page);
    await seedSession(page, lang, theme);
    await page.setViewportSize({ width: 360, height: 780 });
    const problems: string[] = [];
    for (const r of ROUTES) {
      await page.goto(r);
      await page.waitForLoadState('networkidle').catch(() => undefined);
      await page.waitForTimeout(500);
      const { overflow, text } = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth - window.innerWidth, text: document.body.innerText }));
      if (overflow > 1) problems.push(`${r}: page scrolls sideways by ${overflow}px`);
      const leak = text.match(KEY_LEAK);
      if (leak) problems.push(`${r}: untranslated key "${leak[0]}"`);
      if (!text.trim()) problems.push(`${r}: blank page`);
    }
    // the dynamic farmer screens reached through buttons
    await page.goto('/farmer/map/FM-01');
    await page.locator('main').getByRole('link').filter({ hasText: /Detections|पहचान|दिक्कत/ }).click();
    await expect(page).toHaveURL(/\/farmer\/detections\//);
    await page.goto('/farmer/map/FM-01');
    await page.locator('main').getByRole('link').filter({ hasText: /Treatment plan|इलाज योजना/ }).click();
    await expect(page).toHaveURL(/\/farmer\/treatment\//);
    const t = await page.evaluate(() => ({ o: document.documentElement.scrollWidth - window.innerWidth, x: document.body.innerText }));
    if (t.o > 1) problems.push(`treatment: overflow ${t.o}px`);
    if (KEY_LEAK.test(t.x)) problems.push(`treatment: untranslated key`);
    expect(problems).toEqual([]);
    expect(errs).toEqual([]);
  });
}
