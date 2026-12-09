import { expect, test } from '@playwright/test';

/**
 * This lane builds with PUBLIC_INCLUDE_FIXTURE=true, so the synthetic academy
 * must be routable here. The public artifact verifier proves the same academy
 * has no route, data namespace or catalog entry without the flag.
 */
test('the QA academy is built and routable in the QA lane', async ({ page }) => {
  await page.goto('qa-fixture/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('[data-today-duration]')).toHaveText('۱۲ دقیقه', {
    timeout: 20_000
  });

  await page.goto('qa-fixture/learn/');
  await expect(page.getByText('مفهوم آزمایشی')).toBeVisible();

  // Features disabled in the fixture produce no route or navigation entry.
  await page.goto('qa-fixture/practice/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('a[href*="/qa-fixture/challenges/"]')).toHaveCount(0);
});
