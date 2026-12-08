import { test, expect } from '@playwright/test';

async function expectNoHorizontalOverflow(page) {
  const overflow = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));
  expect(overflow.content, '문서가 화면 너비를 넘지 않아야 합니다').toBeLessThanOrEqual(overflow.viewport + 1);
}

for (const width of [320, 390, 768, 1280]) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('기업 검색, 결과 없음, 상세 페이지', async ({ page }) => {
      await page.goto('/');
      const search = page.getByRole('textbox', { name: '기업 검색' });
      await expect(search).toBeVisible();
      for (const query of ['삼성', 'ㅅㅅ', 'samsung', 'tkatjd', '005930']) {
        await search.fill(query);
        await expect(page.locator('a[href="/companies/samsung-electronics"]').first()).toBeVisible();
      }
      await expectNoHorizontalOverflow(page);

      await search.fill('존재하지않는기업테스트123456');
      await expect(page.getByText('일치하는 기업이 없어요')).toBeVisible();
      await expectNoHorizontalOverflow(page);

      await search.fill('005930');
      await page.locator('a[href="/companies/samsung-electronics"]').first().click();
      await expect(page).toHaveURL(/\/companies\/samsung-electronics\/?$/);
      await expect(page.getByRole('heading', { name: /삼성전자/ }).first()).toBeVisible();
      await expectNoHorizontalOverflow(page);
    });

    test('로그인 창을 열고 닫을 수 있다', async ({ page }) => {
      await page.goto('/');
      await page.locator('header').getByRole('button', { name: /로그인/ }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText('기업의 날에 로그인')).toBeVisible();
      const box = await dialog.boundingBox();
      expect(box).not.toBeNull();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
      await dialog.getByRole('button', { name: '닫기' }).click();
      await expect(dialog).toBeHidden();
    });

    test('최근 검색어 3개 다시 검색 및 삭제', async ({ page }) => {
      await page.goto('/');
      const search = page.getByRole('textbox', { name: '기업 검색' });
      const history = page.getByRole('group', { name: '최근 검색어' });
      const terms = history.locator('.search-history-term');
      await expect(terms).toHaveCount(0);
      await expect(page.getByRole('radio', { name: '비상장' })).toHaveCount(0);

      for (const query of ['삼성디스플레이', '시공테크', 'NAVER']) {
        await search.fill(query);
        await search.press('Enter');
        await expect(terms.first()).toHaveText(query);
      }
      await search.fill('삼성전자');
      await expect(terms).toHaveText(['삼성전자', 'NAVER', '시공테크']);
      await expectNoHorizontalOverflow(page);

      await page.reload();
      await expect(terms).toHaveText(['삼성전자', 'NAVER', '시공테크']);
      await history.getByRole('button', { name: '시공테크' }).click();
      await expect(search).toHaveValue('시공테크');
      await expect(page.locator('a[href="/companies/krx-020710"]')).toBeVisible();
      await expect(terms).toHaveText(['시공테크', '삼성전자', 'NAVER']);

      await history.getByRole('button', { name: '최근 검색어 지우기' }).click();
      await expect(terms).toHaveCount(0);
      await page.reload();
      await expect(terms).toHaveCount(0);
      await search.fill('삼성디스플레이');
      await expect(page.locator('a[href="/companies/samsung-display"]')).toHaveCount(0);
    });
  });
}
