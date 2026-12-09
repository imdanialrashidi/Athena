import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('settings persist learning limits and restore a valid backup', async ({ page }) => {
  await page.goto('logos/learn/concept/argument/');
  const bookmark = page.getByRole('button', { name: 'نشانک' });
  await expect(bookmark).toBeEnabled({ timeout: 20_000 });
  await bookmark.click();
  await expect(page.getByRole('button', { name: 'ذخیره شده' })).toBeVisible();

  await page.getByRole('button', { name: 'یادداشت' }).click();
  const note = page.locator('#study-note-text');
  await note.fill('یادداشت شخصی برای آزمون پشتیبان و بازیابی.');
  await page.locator('.study-note-actions').getByRole('button', { name: 'ذخیره' }).click();
  await expect(page.locator('.study-tools-status')).toContainText('ذخیره شد');

  await page.goto('logos/settings/');
  await expect(page.getByRole('heading', { name: 'تنظیمات و پشتیبان' })).toBeVisible({
    timeout: 20_000
  });

  await page.locator('#setting-minutes').selectOption('25');
  await page.locator('#setting-new-cards').selectOption('8');
  await page.getByRole('button', { name: 'ذخیرهٔ تنظیمات جلسه' }).click();
  await expect(page.getByText('تنظیمات جلسه ذخیره شد.')).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'بایگانی این آکادمی' }).click();
  const download = await downloadPromise;
  const backupPath = await download.path();
  expect(backupPath).toBeTruthy();
  const backupText = await readFile(backupPath!, 'utf8');
  const backup = JSON.parse(backupText) as {
    appId: string;
    scope: string;
    counts: { notes: number; bookmarks: number };
    academies: unknown[];
  };
  expect(backup.appId).toBe('athena');
  expect(backup.scope).toBe('academy');
  expect(backup.counts.notes).toBe(1);
  expect(backup.counts.bookmarks).toBe(1);
  await expect(page.getByText(/آخرین بایگانی:/)).toBeVisible();

  await page.getByRole('button', { name: /پاک کردن داده‌های Logos/ }).click();
  await page.getByRole('button', { name: 'بله، پاک کن' }).click();
  await expect(page.getByText(/داده‌های یادگیری پاک شدند/)).toBeVisible();

  await page.locator('input[type="file"]').setInputFiles({
    name: 'athena-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(backupText)
  });
  await expect(page.getByRole('button', { name: 'بازیابی و جایگزینی' })).toBeEnabled();
  const autoBackup = page.waitForEvent('download', { timeout: 20_000 });
  await page.getByRole('button', { name: 'بازیابی و جایگزینی' }).click();
  const preImportBackup = await autoBackup;
  expect(preImportBackup.suggestedFilename()).toMatch(/^athena-logos-.*\.json$/);
  await expect(page.getByText(/بازیابی کامل شد/)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('heading', { name: 'نقطهٔ بازگشت' })).toBeVisible();

  await page.reload({ waitUntil: 'networkidle' });
  await page.goto('logos/learn/concept/argument/');
  await expect(page.getByRole('button', { name: 'ذخیره شده' })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: /^(ویرایش یادداشت|یادداشت)$/ }).click();
  await expect(page.locator('#study-note-text')).toHaveValue(
    'یادداشت شخصی برای آزمون پشتیبان و بازیابی.'
  );

  await page.goto('logos/progress/');
  const bookmarkLink = page.locator('.bookmark-list a').first();
  await expect(bookmarkLink).toBeVisible({ timeout: 20_000 });
  await expect(bookmarkLink).toHaveAttribute(
    'href',
    /^\/athena\/logos\/learn\/concept\/argument\/$/
  );
  await bookmarkLink.click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('ساختار استدلال');

  await page.goto('logos/settings/');
  await expect(page.locator('#setting-minutes')).toHaveValue('25');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"not":"a backup"}')
  });
  await expect(page.getByRole('alert').first()).toContainText(/فایل پشتیبان معتبر نیست|JSON/);
  await page.goto('logos/learn/concept/argument/');
  await expect(page.getByRole('button', { name: 'ذخیره شده' })).toBeVisible();
});
