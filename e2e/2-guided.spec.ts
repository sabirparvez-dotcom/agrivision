import { expect, test } from '@playwright/test';
import { collectErrors, settings } from './helpers';

test('Guided Demo plays the whole story offline and ends on the FPO dashboard', async ({ page, context }) => {
  const errs = collectErrors(page);
  await context.route(/arcgisonline|open-meteo/, (r) => r.abort()); // prove it needs no network
  await page.addInitScript(([s]) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('agrivision-v1', JSON.stringify({ state: { settings: s }, version: 1 })); } }, [settings('en', 'dark')] as const);
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.goto('/demo');
  await page.getByRole('button', { name: 'Guided Demo' }).click();
  const caption = page.getByRole('status').filter({ hasText: 'Guided demo' });
  for (const [text, url] of [
    ['Farmer Ramesh books a scan by voice', /\/farmer\/voice/],
    ['operator receives the job', /\/operator$/],
    ['lawn-mower path', /\/operator\/mission\/BK-/],
    ['Farm Health Map: score 82', /\/farmer\/map\/FM-01/],
    ['Treatment plan: spray only', /\/farmer\/treatment\//],
    ['Spray Safety Check', /\/farmer\/safety/],
    ['follow-up scan shows', /\/farmer\/history/],
    ['The FPO sees every village', /\/admin$/],
  ] as const) {
    await expect(caption).toContainText(text, { timeout: 60_000 });
    await expect(page).toHaveURL(url);
  }
  await expect(page.getByText(/Treatment worked|Late Blight cases rising/).first()).toBeVisible();
  await expect(caption).toBeHidden({ timeout: 15_000 });
  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('agrivision-v1')!).state);
  expect(state.scans.some((s: { kind: string }) => s.kind === 'followup')).toBe(true);
  expect(state.bookings.some((b: { createdVia: string; status: string }) => b.createdVia === 'voice' && b.status === 'report_ready')).toBe(true);
  expect(errs).toEqual([]);
});
