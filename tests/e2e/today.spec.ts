import { expect, test } from '@playwright/test';

test('Today hydrates the saved duration and continues at the first unread path step', async ({
  page
}) => {
  await page.goto('logos/settings/');
  await page.locator('#setting-minutes').selectOption('25');
  await page.getByRole('button', { name: 'ذخیرهٔ تنظیمات جلسه' }).click();
  await expect(page.getByText('تنظیمات جلسه ذخیره شد.')).toBeVisible();

  await page.goto('logos/');
  await expect(page.locator('[data-today-duration]')).toHaveText('۲۵ دقیقه', {
    timeout: 20_000
  });

  const steps = page.locator('[data-today-path-step]');
  await expect(steps.first()).toBeVisible();
  const first = steps.first();
  const firstCard = ((await first.getAttribute('data-cards')) ?? '').split(' ').filter(Boolean)[0];
  expect(firstCard).toBeTruthy();
  const secondHref = await steps.nth(1).getAttribute('href');
  expect(secondHref).toBeTruthy();

  // Mark one card of the first path step as reviewed, then reload Today.
  await page.evaluate(
    async ({ cardId }) => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('athena');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
      });
      const dueAt = Date.now() + 86_400_000;
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction('reviewStates', 'readwrite');
        transaction.objectStore('reviewStates').put({
          academyId: 'logos',
          cardId,
          dueAt,
          updatedAt: Date.now(),
          state: {
            cardId,
            dueAt: new Date(dueAt).toISOString(),
            lastReviewAt: new Date().toISOString(),
            stability: 1,
            stabilityFast: 1,
            difficulty: 5,
            state: 2,
            scheduleStatus: 'review',
            reps: 1,
            lapses: 0,
            scheduledDays: 1,
            learningStep: 0
          }
        });
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      });
      database.close();
    },
    { cardId: firstCard! }
  );

  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('[data-today-path-progress]')).toContainText('۱ از', {
    timeout: 20_000
  });
  await expect(page.locator('[data-today-path-next]')).toHaveAttribute('href', secondHref!);
  await expect(page.locator('[data-plan-step="lesson"] a')).toHaveAttribute('href', secondHref!);
});
