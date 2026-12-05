import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

function content<T>(academy: string, file: string): T {
  return JSON.parse(
    readFileSync(path.join(process.cwd(), 'academies', academy, 'content', file), 'utf8')
  ) as T;
}

test.describe('learning journey', () => {
  test('the hub offers both public academies and Logos Today shows the real plan', async ({
    page
  }) => {
    await page.goto('');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('دانش را به مهارت');
    await expect(page.getByRole('link', { name: /Logos/ }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Midas/ }).first()).toBeVisible();
    await page.getByRole('link', { name: /Logos/ }).first().click();
    await expect(page).toHaveURL(/\/athena\/logos\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('امروز');
    await expect(page.getByRole('link', { name: /شروع مرور امروز/ })).toBeVisible();
    await expect(page.locator('[data-testid="today-review-status"]')).toBeVisible();
    await expect(page.locator('body')).not.toContainText('XP');
  });

  test('the Today reflection step opens a working, persisted composer', async ({ page }) => {
    await page.goto('logos/');
    await page.getByRole('link', { name: /ثبت بازنگری/ }).click();
    await expect(page).toHaveURL(/\/athena\/logos\/progress\/\?reflect=1$/);

    const field = page.locator('#reflection-text');
    await expect(field).toBeVisible({ timeout: 20_000 });
    await expect(field).toBeFocused();
    await field.fill('این هفته تمرین را کوتاه‌تر و دقیق‌تر انجام می‌دهم.');
    await page.getByRole('button', { name: 'ذخیرهٔ بازنگری' }).click();

    await expect(page.getByText('بازنگری ذخیره شد.')).toBeVisible();
    await expect(page.locator('.note-list')).toContainText(
      'این هفته تمرین را کوتاه‌تر و دقیق‌تر انجام می‌دهم.'
    );

    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('.note-list')).toContainText(
      'این هفته تمرین را کوتاه‌تر و دقیق‌تر انجام می‌دهم.',
      { timeout: 20_000 }
    );
  });

  test('review reveals before rating, records once, and resumes after refresh', async ({
    page
  }) => {
    await page.goto('logos/review/');
    const reveal = page.getByRole('button', { name: 'نمایش پاسخ' });
    await expect(reveal).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('.review-prompt')).toHaveText(/\S+/);
    await expect(page.locator('.rating-grid')).toHaveCount(0);

    await reveal.click();
    await expect(page.locator('.rating-grid')).toBeVisible();
    await expect(page.getByRole('button', { name: /^خوب/ })).toBeVisible();

    const promptBefore = await page.locator('.review-prompt').innerText();
    await page.getByRole('button', { name: /^خوب/ }).evaluate((element) => {
      (element as HTMLButtonElement).click();
      (element as HTMLButtonElement).click();
    });
    await expect(page.locator('.review-prompt')).not.toHaveText(promptBefore);
    await expect.poll(async () => readEventCount(page, 'logos')).toBe(1);

    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('.review-prompt')).toHaveText(/\S+/);
    await expect(page.locator('.review-progress-row')).toContainText('۲ از ۵');
    await expect.poll(async () => readEventCount(page, 'logos')).toBe(1);
  });

  test('MIDAS is selectable from the hub and opens its own Today plan', async ({ page }) => {
    await page.goto('');
    await page.getByRole('link', { name: /Midas/ }).first().click();
    await expect(page).toHaveURL(/\/athena\/midas\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'امروز یک تصمیم کسب‌وکار را دقیق‌تر کن'
    );
    await expect(page.getByRole('link', { name: /شروع مرور امروز/ })).toBeVisible();
    await expect(page.getByText('کتابخانه کسب‌وکار').first()).toBeVisible();
  });

  test('single-choice practice validates feedback before advancing', async ({ page }) => {
    const exercises = content<
      Array<{
        id: string;
        type: string;
        prompt: string;
        options?: Array<{ id: string; text: string }>;
        correctOptionId?: string;
      }>
    >('logos', 'exercises.json');
    const exercise = exercises.find((item) => item.id === 'logos.exercise.argument-01');
    expect(exercise?.type).toBe('single-choice');
    const correctText = exercise?.options?.find(
      (option) => option.id === exercise.correctOptionId
    )?.text;
    expect(correctText).toBeTruthy();

    await page.goto(`logos/practice/?exercise=${encodeURIComponent('logos.exercise.argument-01')}`);
    await expect(page.getByRole('button', { name: 'ثبت پاسخ' })).toBeVisible({ timeout: 20_000 });
    await page.getByText(correctText!, { exact: true }).click();
    await page.getByRole('button', { name: 'ثبت پاسخ' }).click();
    await expect(page.locator('.exercise-feedback.correct')).toBeVisible();
    await expect(page.locator('.exercise-feedback')).toContainText('پاسخ درست است');
    await page.getByRole('button', { name: /دیدن خلاصه|تمرین بعدی/ }).click();
    await expect(page.locator('.practice-summary h2')).toContainText('جلسهٔ تمرین کامل شد');
    await expect(page.getByText('دیدن پیشرفت')).toBeVisible();
  });

  test('free response records the answer before showing the sample and self-assessment', async ({
    page
  }) => {
    await page.goto('logos/practice/?exercise=logos.exercise.counterexample-01');
    await expect(page.locator('.exercise-prompt')).toBeVisible({ timeout: 20_000 });
    const textarea = page.locator('.exercise-response textarea');
    await textarea.fill(
      'مثال نقض باید موردی باشد که ادعای کلی را رد کند و پیش‌فرض‌های آن را روشن نگه دارد.'
    );
    await page.getByRole('button', { name: 'ثبت پاسخ' }).click();
    await expect(page.locator('.free-answer')).toBeVisible();
    await expect(page.locator('.free-answer-block.sample')).toContainText('پاسخ نمونه');
    await page.getByRole('button', { name: /نزدیک/ }).click();
    await expect(page.locator('.study-tools-status')).toContainText('خودارزیابی ثبت شد');
    await page.getByRole('button', { name: /دیدن خلاصه|تمرین بعدی/ }).click();
  });

  test('progress shows real sample sizes after an attempt', async ({ page }) => {
    await page.goto('logos/progress/');
    await expect(page.getByText('هنوز داده‌ای برای نمایش نیست.')).toBeVisible({ timeout: 20_000 });

    await page.goto('logos/practice/?exercise=logos.exercise.argument-01');
    await expect(page.getByRole('button', { name: 'ثبت پاسخ' })).toBeVisible({ timeout: 20_000 });
    const exercises = content<
      Array<{
        id: string;
        options?: Array<{ id: string; text: string }>;
        correctOptionId?: string;
      }>
    >('logos', 'exercises.json');
    const exercise = exercises.find((item) => item.id === 'logos.exercise.argument-01');
    const correctText = exercise?.options?.find(
      (option) => option.id === exercise.correctOptionId
    )?.text;
    await page.getByText(correctText!, { exact: true }).click();
    await page.getByRole('button', { name: 'ثبت پاسخ' }).click();
    await expect(page.locator('.exercise-feedback.correct')).toBeVisible();

    await page.goto('logos/progress/');
    await expect(
      page.getByRole('region', { name: 'خلاصهٔ عملکرد' }).getByText('پاسخ عینی درست')
    ).toBeVisible();
    await expect(page.getByText('۱ از ۱ پاسخ')).toBeVisible();
    await expect(page.getByText(/این صفحه یک نمرهٔ ترکیبی/)).toBeVisible();
  });

  test('search matches Persian/Arabic variants and offers a local fallback label', async ({
    page
  }) => {
    await page.goto('logos/search/?q=استدلال');
    await expect(page.locator('#search-input')).toHaveValue('استدلال');
    await expect(page.locator('.search-results, .search-idle').first()).toBeVisible({
      timeout: 20_000
    });
    await expect(page.locator('.search-source').first()).toContainText(/تمام‌متن|کاتالوگ محلی/);
    const results = page.locator('.results-list a');
    await expect(results.first()).toBeVisible();
    await expect(page.getByText('نتیجه‌ای پیدا نشد')).toHaveCount(0);
  });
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

test('a reload between a free response and its self-rating resumes the rating', async ({
  page
}) => {
  await page.goto('logos/practice/?exercise=logos.exercise.counterexample-01');
  const textarea = page.locator('.exercise-response textarea');
  await expect(textarea).toBeVisible({ timeout: 20_000 });
  const answer = 'مثال نقض باید ادعای کلی را با یک مورد مشخص رد کند.';
  await textarea.fill(answer);
  await page.getByRole('button', { name: 'ثبت پاسخ' }).click();
  await expect(page.locator('.free-answer')).toBeVisible();

  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('.free-answer')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.free-answer')).toContainText(answer);
  await expect(page.locator('.exercise-response textarea')).toHaveCount(0);

  await page.getByRole('button', { name: /نزدیک/ }).click();
  await expect(page.locator('.study-tools-status')).toContainText('خودارزیابی ثبت شد');
});
