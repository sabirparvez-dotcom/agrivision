import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { seedSession } from './helpers';

const PAGES = ['/', '/demo', '/farmer', '/farmer/map/FM-01', '/farmer/voice', '/farmer/safety', '/farmer/history', '/farmer/book', '/operator', '/operator/mission/BK-1041', '/operator/fleet', '/admin', '/admin/bulk'];
for (const theme of ['light', 'dark'] as const) {
  test(`WCAG 2.1 AA (axe) – ${theme}`, async ({ page }) => {
    await seedSession(page, 'en', theme);
    await page.setViewportSize({ width: 1280, height: 900 });
    const problems: string[] = [];
    for (const p of PAGES) {
      await page.goto(p);
      await page.waitForTimeout(1200);
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).exclude('.leaflet-container').exclude('.recharts-wrapper').analyze();
      for (const v of r.violations) problems.push(`${p} [${v.id}] ${v.help}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
    }
    expect(problems, problems.join('\n')).toEqual([]);
  });
}
