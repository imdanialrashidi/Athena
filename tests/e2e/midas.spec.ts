import { expect, test } from '@playwright/test';

test('Midas Today, practice and progress render real local state', async ({ page }) => {
  await page.goto('midas/');
  await expect(page.locator('[data-testid="today-review-status"]')).toBeVisible({
    timeout: 20_000
  });
  await expect(page.locator('[data-today-duration]')).toHaveText('۱۸ دقیقه', {
    timeout: 20_000
  });

  await page.goto('midas/practice/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  await page.goto('midas/progress/');
  await expect(page.getByText('هنوز داده‌ای برای نمایش نیست.')).toBeVisible({
    timeout: 20_000
  });
  await expect(page.getByText(/آزمون انتقال ۶۰ پرسش/)).toBeVisible();

  // The Midas holdout bank includes free-response rubric items even though the
  // objective metric must not count them.
  const holdout = (await page.evaluate(async () => {
    const response = await fetch('/athena/data/midas/holdout.json');
    return response.json();
  })) as { holdout: Array<{ type: string }> };
  const rubricItems = holdout.holdout.filter((exercise) => exercise.type === 'free-response');
  expect(rubricItems.length).toBeGreaterThan(0);
});

test('review history in one academy never appears in the other', async ({ page }) => {
  await page.goto('logos/review/');
  await expect(page.getByRole('button', { name: 'نمایش پاسخ' })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'نمایش پاسخ' }).click();
  await page.getByRole('button', { name: /^خوب/ }).click();

  await page.goto('midas/progress/');
  await expect(page.getByText('هنوز داده‌ای برای نمایش نیست.')).toBeVisible({
    timeout: 20_000
  });

  await page.goto('midas/');
  await expect(page.locator('[data-testid="today-review-status"]')).toContainText(
    'برای امروز کارت موعددار نداری',
    { timeout: 20_000 }
  );
});
