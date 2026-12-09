import { expect, test } from '@playwright/test';
import { startLiveRelease } from './support/live-release';

test.describe.configure({ timeout: 240_000 });

test('a new shell waits for consent and does not lose an active review session', async ({
  page
}) => {
  const release = await startLiveRelease();
  try {
    await page.goto(`${release.origin}/athena/logos/review/`);
    await expect(page.getByRole('button', { name: 'نمایش پاسخ' })).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'نمایش پاسخ' }).click();
    await page.getByRole('button', { name: /^خوب/ }).click();
    await expect.poll(async () => readEventCount(page, 'logos')).toBe(1);

    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByRole('button', { name: 'نمایش پاسخ' })).toBeVisible({ timeout: 20_000 });
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

    // Deploy the next release to the same origin without rebuilding dist/.
    release.switchToV2();

    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration?.update();
    });
    await expect
      .poll(
        async () =>
          page.evaluate(async () => {
            const registration = await navigator.serviceWorker.getRegistration();
            return Boolean(registration?.waiting);
          }),
        { timeout: 30_000 }
      )
      .toBe(true);

    await expect(page.getByText('نسخهٔ تازهٔ آتنا آماده است.')).toBeVisible({ timeout: 20_000 });
    // The session remains readable while the update waits.
    await expect(page.locator('.review-prompt')).toHaveText(/\S+/);

    await page.getByRole('button', { name: 'به‌روزرسانی' }).click();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('meta[name="athena-build"]')).toHaveAttribute(
      'content',
      'e2e-update'
    );
    await expect(page.getByRole('button', { name: 'نمایش پاسخ' })).toBeVisible({ timeout: 20_000 });
    await expect.poll(async () => readEventCount(page, 'logos')).toBe(1);
  } finally {
    release.stop();
  }
});

async function readEventCount(
  page: import('@playwright/test').Page,
  academyId: string
): Promise<number> {
  return page.evaluate(async (id) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('athena');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
    try {
      const events = await new Promise<Array<{ academyId: string }>>((resolve, reject) => {
        const transaction = database.transaction('reviewEvents', 'readonly');
        const request = transaction.objectStore('reviewEvents').getAll();
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result as Array<{ academyId: string }>);
      });
      return events.filter((event) => event.academyId === id).length;
    } finally {
      database.close();
    }
  }, academyId);
}
