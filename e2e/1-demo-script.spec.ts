import { expect, test } from '@playwright/test';
import { collectErrors, settings } from './helpers';

const PHONE = { width: 390, height: 844 };
const DESK = { width: 1440, height: 900 };

/** Spec §10, step by step, as one continuous story (state carries across role switches). */
test('the exact hackathon demo script works without a single error', async ({ page }) => {
  const errs = collectErrors(page);
  await page.addInitScript(([s]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('agrivision-v1', JSON.stringify({ state: { settings: s }, version: 1 }));
  }, [settings('en', 'dark')] as const);
  await page.setViewportSize(DESK);

  // 1. Landing → Watch Live Demo → Simulator
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('AgriVision');
  await page.getByRole('link', { name: 'Watch Live Demo' }).first().click();
  await expect(page).toHaveURL(/\/demo$/);
  await page.getByRole('tab', { name: /Drone \+ AI Simulator/ }).click();
  const scanned = page.getByText('Area scanned').locator('..');
  const first = await scanned.innerText();
  await page.waitForTimeout(2500);
  expect(await scanned.innerText()).not.toBe(first); // drone is flying, stats update live
  await page.getByLabel('Disease sensitivity').fill('90');
  await expect(page.getByText('Issues found')).toBeVisible();

  // 2. Farmer on a phone → onboarding in भोजपुरी → voice booking by tapping a suggested phrase
  await page.setViewportSize(PHONE);
  await page.getByRole('tab', { name: /Farmer/ }).click();
  await page.getByRole('button', { name: 'भोजपुरी', exact: true }).click();
  await page.getByRole('button', { name: 'आगे बढ़ीं' }).click();
  await page.getByRole('button', { name: 'ओटीपी भेजीं' }).click();
  await page.locator('#otp').fill('4321');
  await page.getByRole('button', { name: 'जाँचीं' }).click();
  await page.getByRole('button', { name: 'शुरू करीं' }).click();
  await expect(page.getByText('Ramesh').first()).toBeVisible();
  await page.getByRole('link', { name: /बोलीं \(आवाज से बुकिंग\)/ }).click();
  await page.getByRole('button', { name: /काल्ह बिहाने हमार टमाटर के खेत के जाँच करावे के बा/ }).click();
  await expect(page.getByText('हम समझनी')).toBeVisible();
  await expect(page.getByText(/खाली स्कैन/).first()).toBeVisible();
  await expect(page.getByText(/काल्ह/).first()).toBeVisible();
  await expect(page.getByText(/बिहाने/).first()).toBeVisible();
  await page.getByRole('button', { name: 'पक्का करीं' }).click();
  await expect(page.getByRole('heading', { name: 'बुकिंग पक्का भइल' })).toBeVisible();
  const bookingId = (await page.getByText(/आवाज से बुकिंग BK-\d+ बनल/).innerText()).match(/BK-\d+/)![0];

  // 3. Operator → accept → Start Mission → scan + AI analysis complete
  await page.setViewportSize(DESK);
  await page.getByRole('tab', { name: /ड्रोन ऑपरेटर/ }).click();
  const card = page.locator('article', { hasText: bookingId });
  await card.getByRole('button', { name: 'मंजूर करीं' }).click();
  await card.getByRole('button', { name: 'मिशन बनाईं' }).click();
  await expect(page).toHaveURL(new RegExp(`/operator/mission/${bookingId}`));
  await page.getByRole('button', { name: 'मिशन शुरू करीं' }).click();
  await expect(page.getByText(/स्कैन हो रहल बा/).first()).toBeVisible();
  await expect(page.getByText(/जाँच पूरा – हेल्थ स्कोर 82/)).toBeVisible({ timeout: 40_000 });

  // 4. Farmer: "Report ready" notification → Health Map 82 · 78% · 7.4% · 18% → red zone → Early Blight 94% → Treatment
  await page.setViewportSize(PHONE);
  await page.getByRole('tab', { name: /किसान/ }).click();
  await page.getByRole('button', { name: /सूचना, [1-9]/ }).click();
  await page.getByRole('button', { name: /रिपोर्ट तइयार: .* हेल्थ स्कोर 82/ }).first().click();
  await expect(page).toHaveURL(/\/farmer\/map\/FM-01/);
  const main = page.locator('main');
  await expect(main.getByText('82', { exact: true }).first()).toBeVisible();
  await expect(main.getByText('78.0%')).toBeVisible();
  await expect(main.getByText('7.4%')).toBeVisible();
  await expect(main.getByText('18.0%')).toBeVisible();
  await page.locator('.leaflet-marker-icon', { hasText: 'Zone B' }).click();
  const sheet = page.getByRole('dialog', { name: 'ज़ोन B' });
  await expect(sheet.getByText('अगेती झुलसा').first()).toBeVisible();
  await expect(sheet.getByText('94%').first()).toBeVisible();
  await sheet.getByRole('button', { name: 'इलाज योजना' }).click();
  await expect(page.getByText(/खाली 0.15 एकड़ में छिरकाव – 93% कम दवाई/)).toBeVisible();
  await expect(page.getByText('नमूना – लोकल कृषि अधिकारी / केवीके से पक्का करीं').first()).toBeVisible();

  // 5. Spray Safety Check → Safe → book precision spray
  await page.getByRole('button', { name: 'छिरकाव सुरक्षा जाँचीं' }).click();
  await expect(page.getByRole('img', { name: /छिरकाव सुरक्षा: सुरक्षित/ })).toBeVisible();
  await page.getByRole('button', { name: /सटीक छिरकाव बुक करीं \(0.15 एकड़\)/ }).click();
  await expect(page.getByText(/सटीक छिरकाव बुक: BK-\d+/)).toBeVisible();

  // 6. FPO / Admin → KPIs, map, outbreak alert, PDF
  await page.setViewportSize(DESK);
  await page.getByRole('tab', { name: /एफपीओ/ }).click();
  await expect(page.getByText('जुड़ल किसान')).toBeVisible();
  await expect(page.getByText(/बिहार शरीफ|Bihar Sharif/).first()).toBeVisible();
  await expect(page.getByText(/पछेती झुलसा के मामला बढ़त बा/)).toBeVisible();
  await page.getByRole('button', { name: 'SMS चेतावनी भेजीं' }).first().click();
  await expect(page.getByText(/किसान के SMS चेतावनी भेजाइल/)).toBeVisible();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'रिपोर्ट निकालीं (PDF)' }).click();
  const file = await dl;
  expect(file.suggestedFilename()).toMatch(/AgriVision-FPO-report-.*\.pdf/);

  // 7. History → follow-up scan → trend goes up after treatment
  await page.setViewportSize(PHONE);
  await page.getByRole('tab', { name: /किसान/ }).click();
  await page.getByRole('link', { name: 'पुरान रिपोर्ट' }).click();
  await page.getByRole('button', { name: /फॉलो-अप स्कैन चलाईं/ }).click();
  await expect(page.getByText(/इलाज काम कइलस: बेमारी के रकबा 7.4% से घट के 2.1%/)).toBeVisible();

  expect(errs).toEqual([]);
});
