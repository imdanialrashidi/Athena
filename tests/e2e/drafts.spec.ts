import { expect, test } from '@playwright/test';

test('multi-step practice restores draft progress and revealed feedback after reload', async ({
  page
}) => {
  await page.goto('logos/');
  const exerciseId = (await page.evaluate(async () => {
    const response = await fetch('/athena/data/logos/practice.json');
    const data = (await response.json()) as { exercises: Array<{ id: string; type: string }> };
    return data.exercises.find((exercise) => exercise.type === 'multi-step-scenario')?.id ?? '';
  })) as string;
  expect(exerciseId).toBeTruthy();

  await page.goto(`logos/practice/?exercise=${encodeURIComponent(exerciseId)}`);
  const firstChoice = page.locator('.exercise-options .choice').first();
  await expect(firstChoice).toBeVisible({ timeout: 20_000 });
  await firstChoice.click();
  await page.getByRole('button', { name: 'ثبت این گام' }).click();
  await expect(page.locator('.step-feedback')).toBeVisible();

  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('.stepper-head')).toContainText('گام ۱ از');
  await expect(page.locator('.step-feedback')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.exercise-options .choice input').first()).toBeChecked();
});

test('standalone scenario restores its revealed step after reload', async ({ page }) => {
  await page.goto('logos/practice/news-claim/');
  const firstChoice = page.locator('.exercise-options .choice').first();
  await expect(firstChoice).toBeVisible({ timeout: 20_000 });
  await firstChoice.click();
  await page.getByRole('button', { name: 'ثبت این گام' }).click();
  await expect(page.locator('.exercise-feedback')).toBeVisible();

  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('.exercise-feedback')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.exercise-options .choice input').first()).toBeChecked();
});
