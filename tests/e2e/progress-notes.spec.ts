import { expect, test } from '@playwright/test';

test('notes can be expanded, edited and deleted without losing the dashboard', async ({ page }) => {
  await page.goto('midas/progress/');
  // Wait for the island's Dexie open/upgrade to finish so the seeding
  // transaction sees the version-3 stores instead of racing an empty DB.
  await expect(page.getByText('هنوز داده‌ای برای نمایش نیست.')).toBeVisible({
    timeout: 20_000
  });
  await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('athena');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('notes', 'readwrite');
      const store = transaction.objectStore('notes');
      const now = Date.now();
      for (let index = 1; index <= 7; index += 1) {
        store.put({
          noteId: `note:seed-${index}`,
          academyId: 'logos',
          contentId: null,
          kind: 'reflection',
          text: `یادداشت شماره ${index}`,
          createdAt: now + index,
          updatedAt: now + index
        });
      }
      store.put({
        noteId: 'note:midas-seed',
        academyId: 'midas',
        contentId: null,
        kind: 'reflection',
        text: 'یادداشت میداس',
        createdAt: now + 100,
        updatedAt: now + 100
      });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();
  });

  await page.goto('logos/progress/');
  const items = page.locator('.note-list li');
  await expect(items).toHaveCount(6, { timeout: 20_000 });
  await expect(page.getByText('یادداشت میداس')).toHaveCount(0);
  await page.getByRole('button', { name: /نمایش ۱ یادداشت دیگر/ }).click();
  await expect(items).toHaveCount(7);
  await expect(page.getByText('یادداشت شماره 7')).toBeVisible();

  // Edit the newest note in place.
  await page.getByRole('button', { name: 'ویرایش یادداشت' }).first().click();
  const editor = page.locator('.note-edit textarea');
  await editor.fill('متن ویرایش‌شدهٔ یادداشت');
  await page.locator('.note-edit-actions').getByRole('button', { name: 'ذخیره' }).click();
  await expect(page.getByText('متن ویرایش‌شدهٔ یادداشت')).toBeVisible();

  // A failed delete must not replace the dashboard with a fatal error.
  await page.evaluate(() => {
    const proto = IDBObjectStore.prototype as unknown as {
      delete: (key: IDBValidKey | IDBKeyRange) => IDBRequest;
    };
    const original = proto.delete;
    proto.delete = () => {
      throw new DOMException('simulated failure', 'UnknownError');
    };
    (window as unknown as { __restoreDelete?: () => void }).__restoreDelete = () => {
      proto.delete = original;
    };
  });
  await page.getByRole('button', { name: 'حذف یادداشت' }).first().click();
  await expect(page.locator('.form-error')).toBeVisible();
  await expect(items).toHaveCount(7);
  await expect(page.getByRole('heading', { name: 'یادداشت‌ها' })).toBeVisible();
  await page.evaluate(() => {
    (window as unknown as { __restoreDelete?: () => void }).__restoreDelete?.();
  });

  await page.getByRole('button', { name: 'حذف یادداشت' }).first().click();
  await expect(items).toHaveCount(6);
  await expect(page.getByText('متن ویرایش‌شدهٔ یادداشت')).toHaveCount(0);

  await page.goto('midas/progress/');
  await expect(page.getByText('یادداشت میداس')).toBeVisible({ timeout: 20_000 });
});
