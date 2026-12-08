import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.use({ viewport: { width: 390, height: 900 } });

for (const [name, route] of [['홈', '/'], ['기업 상세', '/companies/samsung-electronics']]) {
  test(`${name} 접근성 자동 검사`, async ({ page }, testInfo) => {
    await page.goto(route);
    await expect(page.locator('main')).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    await testInfo.attach('axe-results.json', {
      body: JSON.stringify(results.violations, null, 2),
      contentType: 'application/json',
    });
    const summary = results.violations.map(({ id, impact, nodes }) => ({
      id, impact, targets: nodes.map(({ target }) => target.join(' ')),
    }));
    expect(summary, '자동 검사에서 발견된 접근성 문제').toEqual([]);
  });
}
