import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

function scenarioContent() {
  return JSON.parse(
    readFileSync(
      path.join(process.cwd(), 'academies', 'logos', 'content', 'scenarios.json'),
      'utf8'
    )
  ) as Array<{
    slug: string;
    steps: Array<{
      prompt: string;
      correctOptionId: string;
      options: Array<{ id: string; text: string }>;
    }>;
  }>;
}

test('multi-step scenario records answers, shows feedback, and reaches a summary', async ({
  page
}) => {
  const scenario = scenarioContent().find((item) => item.slug === 'news-claim');
  expect(scenario).toBeTruthy();
  await page.goto('logos/practice/news-claim/');
  await expect(page.locator('.scenario-runner')).toBeVisible({ timeout: 20_000 });

  for (let index = 0; index < scenario!.steps.length; index += 1) {
    const step = scenario!.steps[index]!;
    const correct = step.options.find((option) => option.id === step.correctOptionId);
    expect(correct).toBeTruthy();
    await page.getByText(correct!.text, { exact: true }).click();
    if (index === scenario!.steps.length - 1) {
      await page.getByRole('button', { name: 'ثبت پاسخ نهایی' }).click();
    } else {
      await page.getByRole('button', { name: 'ثبت این گام' }).click();
      await expect(page.locator('.exercise-feedback')).toBeVisible();
      await page.getByRole('button', { name: 'گام بعد' }).click();
    }
  }

  await expect(page.locator('.scenario-summary')).toBeVisible();
  await expect(page.getByText('پایان سناریو')).toBeVisible();
  await expect(page.getByPlaceholder(/اختیاری: یک جمله/)).toBeVisible();
});

test('theme choice persists and keyboard command palette restores focus', async ({ page }) => {
  await page.goto('logos/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const toggle = page.locator('[data-theme-toggle]').first();
  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  const trigger = page.getByRole('button', { name: 'جست‌وجوی سریع' }).first();
  await trigger.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const input = dialog.getByRole('combobox');
  await input.fill('استدلال');
  await expect(dialog.locator('.palette-item').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
});

test('challenge status and reflection persist on the device', async ({ page }) => {
  await page.goto('logos/challenges/');
  await expect(page.getByRole('heading', { name: 'چالش‌های واقعی' })).toBeVisible();
  const tracker = page.locator('.challenge-tracker').first();
  await tracker.getByRole('button', { name: 'شروع کردم' }).click();
  await tracker.locator('textarea').fill('یک بازنگری واقعی برای آزمون ذخیره‌سازی محلی.');
  await tracker.getByRole('button', { name: 'ذخیرهٔ بازنگری' }).click();
  await expect(tracker.getByText('بازنگری ذخیره شد.')).toBeVisible();
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('.challenge-tracker').first().locator('textarea')).toHaveValue(
    'یک بازنگری واقعی برای آزمون ذخیره‌سازی محلی.'
  );
});

test('Persian digit keyboard shortcut records a review rating', async ({ page }) => {
  await page.goto('logos/review/');
  await page.getByRole('button', { name: 'نمایش پاسخ' }).click();
  await expect(page.getByRole('button', { name: /^دوباره/ })).toBeEnabled({ timeout: 20_000 });
  await page.waitForTimeout(150);
  await page.evaluate(() => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '۱', bubbles: true }));
  });
  await expect
    .poll(async () => {
      return page.evaluate(async () => {
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open('athena');
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        try {
          return await new Promise<number>((resolve, reject) => {
            const request = db
              .transaction('reviewEvents', 'readonly')
              .objectStore('reviewEvents')
              .count();
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
          });
        } finally {
          db.close();
        }
      });
    })
    .toBe(1);
});

test('opening a specific exercise does not silently resume a mixed session', async ({ page }) => {
  await page.goto('logos/practice/?mode=mixed');
  await expect(page.getByRole('button', { name: 'ثبت پاسخ' })).toBeVisible({ timeout: 20_000 });
  await page.goto('logos/practice/?exercise=logos.exercise.argument-01');
  await expect(page.locator('.exercise-prompt')).toContainText('کتابخانهٔ محله');
  await expect(page.getByRole('button', { name: 'ثبت پاسخ' })).toBeVisible({ timeout: 20_000 });
});

test('review focus starts a free focused session while a scheduled session is active', async ({
  page
}) => {
  await page.goto('logos/review/');
  await expect(page.getByRole('button', { name: 'نمایش پاسخ' })).toBeVisible({ timeout: 20_000 });
  await page.goto('logos/review/?focus=logos.logic.argument');
  const note = page.locator('.review-mode-note');
  await expect(note).toBeVisible({ timeout: 20_000 });
  await expect(note).toContainText('مرور آزاد');
});

test('palette Enter on the focused close button closes without navigating', async ({ page }) => {
  await page.goto('logos/learn/concept/argument/');
  const trigger = page.getByRole('button', { name: 'جست‌وجوی سریع' }).first();
  await trigger.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('combobox')).toBeFocused();
  const close = dialog.getByRole('button', { name: 'بستن جست‌وجو' });
  await close.focus();
  const urlBefore = page.url();
  await page.keyboard.press('Enter');
  await expect(dialog).not.toBeVisible();
  expect(page.url()).toBe(urlBefore);
});

test('Today reads real due counts from local review states', async ({ page }) => {
  await page.goto('logos/review/');
  await page.getByRole('button', { name: 'نمایش پاسخ' }).click();
  await page.getByRole('button', { name: /^خوب/ }).click();
  await expect
    .poll(async () => {
      return page.evaluate(async () => {
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open('athena');
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        try {
          return await new Promise<number>((resolve, reject) => {
            const request = db
              .transaction('reviewEvents', 'readonly')
              .objectStore('reviewEvents')
              .count();
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
          });
        } finally {
          db.close();
        }
      });
    })
    .toBe(1);
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('athena');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('reviewStates', 'readwrite');
      const store = transaction.objectStore('reviewStates');
      const request = store.getAll();
      request.onsuccess = () => {
        const now = Date.now();
        const records = request.result as Array<{
          academyId: string;
          cardId: string;
          dueAt: number;
          updatedAt: number;
          state: { cardId: string; dueAt: string };
        }>;
        const template = records[0];
        for (const record of records) {
          record.dueAt = now - 1000;
          store.put(record);
        }
        if (!template) return;
        // A due state for a card id that is not in the current content must not
        // inflate Today's due count (queue/metrics ignore orphans too).
        store.put({
          ...template,
          cardId: 'removed-card',
          dueAt: now - 1000,
          updatedAt: now,
          state: {
            ...template.state,
            cardId: 'removed-card',
            dueAt: new Date(now - 1000).toISOString()
          }
        });
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
    db.close();
  });
  await page.goto('logos/');
  await expect(page.getByTestId('today-review-status')).toContainText('۱ کارت آمادهٔ مرور');
});

test('path progress starts at an academy-qualified concept URL', async ({ page }) => {
  await page.goto('logos/learn/path/reasoning/');
  const link = page.locator('.path-progress a.btn');
  await expect(link).toBeVisible({ timeout: 20_000 });
  await expect(link).toHaveAttribute('href', /^\/athena\/logos\/learn\/concept\/[^/]+\/$/);
  const href = await link.getAttribute('href');
  await link.click();
  await expect(page).toHaveURL(new RegExp(`${href?.replace(/\//g, '\\/')}$`));
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('command palette catalog results stay inside the academy base path', async ({ page }) => {
  await page.goto('logos/');
  await page.getByRole('button', { name: 'جست‌وجوی سریع' }).first().click();
  const dialog = page.getByRole('dialog');
  const input = dialog.getByRole('combobox');
  await input.fill('argument');
  const first = dialog.locator('.palette-item').first();
  await expect(first).toBeVisible({ timeout: 20_000 });
  await expect(first).toHaveAttribute('href', /^\/athena\/logos\//);
  await first.click();
  await expect(page).toHaveURL(/\/athena\/logos\/(learn|evidence|playbook|practice|challenges)\//);
});
