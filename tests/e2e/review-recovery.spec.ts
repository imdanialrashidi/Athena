import { expect, test } from '@playwright/test';

test('a corrupted stored review state shows a recoverable preview error', async ({ page }) => {
  await page.goto('logos/review/');
  await expect(page.getByRole('button', { name: 'نمایش پاسخ' })).toBeVisible({
    timeout: 20_000
  });

  // Corrupt the state of the card at the current session cursor, then reload
  // so the island reads the bad row into its in-memory map.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('athena');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const session = await new Promise<{
      cursor: number;
      queue: Array<{ kind: string; cardId?: string }>;
    }>((resolve, reject) => {
      const transaction = db.transaction('sessions', 'readonly');
      const request = transaction.objectStore('sessions').getAll();
      request.onsuccess = () => {
        const active = (
          request.result as Array<{
            kind: string;
            status: string;
            cursor: number;
            queue: Array<{ kind: string; cardId?: string }>;
          }>
        ).find((row) => row.kind === 'review' && row.status === 'active');
        if (!active) reject(new Error('no active review session'));
        else resolve(active);
      };
      request.onerror = () => reject(request.error);
    });
    const cardId = session.queue[session.cursor]?.cardId;
    if (!cardId) throw new Error('no card at cursor');
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('reviewStates', 'readwrite');
      transaction.objectStore('reviewStates').put({
        academyId: 'logos',
        cardId,
        dueAt: Date.now(),
        updatedAt: Date.now(),
        state: {
          cardId,
          dueAt: 'not-a-date',
          lastReviewAt: null,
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
    db.close();
  });

  await page.reload();
  await expect(page.getByRole('button', { name: 'نمایش پاسخ' })).toBeVisible({
    timeout: 20_000
  });
  await page.getByRole('button', { name: 'نمایش پاسخ' }).click();

  await expect(page.getByRole('alert')).toContainText('پیش‌نمایش', { timeout: 10_000 });
  await expect(page.getByRole('button', { name: 'تلاش دوباره برای پیش‌نمایش' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^خوب/ })).toBeDisabled();
});
