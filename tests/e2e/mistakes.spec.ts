import { expect, test } from '@playwright/test';

test('a removed exercise stays archived and a standalone scenario opens its own route', async ({
  page
}) => {
  await page.goto('logos/progress/');
  const scenario = (await page.evaluate(async () => {
    const response = await fetch('/athena/data/logos/progress.json');
    const data = (await response.json()) as {
      scenarios: Array<{ id: string; title: string; slug: string }>;
    };
    return data.scenarios[0] ?? null;
  })) as { id: string; title: string; slug: string } | null;
  expect(scenario).toBeTruthy();
  if (!scenario) return;

  await page.evaluate(
    async ({ scenarioId, title }) => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('athena');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
      });
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction('attempts', 'readwrite');
        const store = transaction.objectStore('attempts');
        const now = Date.now();
        store.put({
          attemptId: 'practice:mistakes-scenario',
          academyId: 'logos',
          exerciseId: scenarioId,
          mode: 'practice',
          response: ['نمونه'],
          correct: false,
          timestamp: now
        });
        store.put({
          attemptId: 'practice:mistakes-removed',
          academyId: 'logos',
          exerciseId: 'logos.removed.exercise',
          mode: 'practice',
          response: ['نمونه'],
          correct: false,
          timestamp: now - 1
        });
        void title;
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      });
      database.close();
    },
    { scenarioId: scenario.id, title: scenario.title }
  );

  await page.reload({ waitUntil: 'networkidle' });
  const mistakes = page.locator('.mistake-list li');
  await expect(mistakes).toHaveCount(2);

  const scenarioLink = mistakes.filter({ hasText: scenario.title }).locator('a');
  await expect(scenarioLink).toHaveAttribute(
    'href',
    new RegExp(`/athena/logos/practice/${scenario.slug}/$`)
  );
  await scenarioLink.click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(scenario.title);

  await page.goto('logos/progress/');
  const archived = page.locator('.mistake-list li').filter({ hasText: 'logos.removed.exercise' });
  await expect(archived).toHaveCount(1);
  await expect(archived.locator('.badge')).toHaveText('از محتوای فعلی حذف شده');
  await expect(archived.locator('a')).toHaveCount(0);
});
