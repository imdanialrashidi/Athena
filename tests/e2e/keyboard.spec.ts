import { expect, test } from '@playwright/test';

test('rating shortcuts never fire behind the command palette', async ({ page }) => {
  await page.goto('logos/review/');
  await expect(page.getByRole('button', { name: 'نمایش پاسخ' })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'نمایش پاسخ' }).click();
  await expect(page.locator('.rating-btn').first()).toBeEnabled();

  await page.getByRole('button', { name: 'جست‌وجوی سریع' }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'بستن جست‌وجو' }).focus();
  await page.keyboard.press('3');
  await expect(dialog).toBeVisible();
  expect(await reviewEventCount(page)).toBe(0);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await page.keyboard.press('3');
  await expect.poll(async () => reviewEventCount(page)).toBe(1);
});

test('Escape while writing a practice answer does not navigate away', async ({ page }) => {
  await page.goto('logos/');
  const exerciseId = (await page.evaluate(async () => {
    const response = await fetch('/athena/data/logos/practice.json');
    const data = (await response.json()) as { exercises: Array<{ id: string; type: string }> };
    return data.exercises.find((exercise) => exercise.type === 'free-response')?.id ?? '';
  })) as string;
  expect(exerciseId).toBeTruthy();

  await page.goto(`logos/practice/?exercise=${encodeURIComponent(exerciseId)}`);
  const textarea = page.locator('textarea').first();
  await expect(textarea).toBeVisible({ timeout: 20_000 });
  await textarea.fill('پیش‌نویس پاسخی که نباید با Escape از بین برود.');
  const before = page.url();
  await textarea.press('Escape');
  await expect(page).toHaveURL(before);
  await expect(textarea).toHaveValue('پیش‌نویس پاسخی که نباید با Escape از بین برود.');
});

async function reviewEventCount(page: import('@playwright/test').Page): Promise<number> {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('athena');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
    try {
      return await new Promise<number>((resolve, reject) => {
        const transaction = database.transaction('reviewEvents', 'readonly');
        const request = transaction.objectStore('reviewEvents').count();
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
      });
    } finally {
      database.close();
    }
  });
}
