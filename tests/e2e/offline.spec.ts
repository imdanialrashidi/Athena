import { expect, test } from '@playwright/test';
import { startLiveRelease } from './support/live-release';

test.describe.configure({ timeout: 180_000 });

test.describe('offline contract', () => {
  test('downloads one academy, opens it offline, and serves a clear fallback elsewhere', async ({
    page,
    context
  }) => {
    await page.goto('logos/settings/');
    const download = page.getByRole('button', { name: 'دانلود آکادمی' });
    await expect(download).toBeEnabled({ timeout: 30_000 });
    await download.click();
    await expect(page.getByText('این آکادمی برای مطالعهٔ بدون اتصال آماده است.')).toBeVisible({
      timeout: 90_000
    });

    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

    await context.setOffline(true);
    await page.goto('logos/', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { level: 1 })).toContainText('امروز');
    await page.goto('logos/review/', { waitUntil: 'networkidle' });
    await expect(page.getByRole('button', { name: 'نمایش پاسخ' })).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'نمایش پاسخ' }).click();
    await page.getByRole('button', { name: /^خوب/ }).click();
    await expect(page.locator('.review-prompt')).toHaveText(/\S+/);

    await page.goto('retired-academy/', { waitUntil: 'networkidle' });
    await expect(page.getByText('این صفحه در حافظهٔ آفلاین نیست.')).toBeVisible();
  });
});

test('a failed download never reports the academy as ready', async ({ browser, request }) => {
  // With the worker blocked, the download and its manifest are page requests,
  // so route interception is deterministic; readiness must still refuse.
  const context = await browser.newContext({
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4173/athena/',
    serviceWorkers: 'block'
  });
  const page = await context.newPage();
  const original = await request.get('offline-manifests/logos.json');
  expect(original.ok()).toBe(true);
  const manifest = (await original.json()) as {
    files: Array<{ url: string; bytes: number; sha256: string }>;
  };
  // A digest-valid row that the artifact does not contain fails during the
  // fetch stage regardless of who owns the request (page or service worker).
  const brokenManifest = {
    ...manifest,
    contentHash: 'failed-first-download',
    files: [
      ...manifest.files,
      { url: 'missing-file-for-test.bin', bytes: 1, sha256: 'a'.repeat(64) }
    ]
  };
  await page.route('**/athena/offline-manifests/logos.json', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(brokenManifest)
    })
  );
  await page.goto('logos/settings/');
  const download = page.getByRole('button', { name: 'دانلود آکادمی' });
  await expect(download).toBeEnabled({ timeout: 30_000 });
  await download.click();
  await expect(page.getByText(/دریافت نشد|دانلود کامل نشد/)).toBeVisible({ timeout: 60_000 });
  // The explanatory copy mentions "آمادهٔ آفلاین"; assert the actual badge.
  await expect(page.locator('.offline-status-row .badge')).toHaveText('دانلود نشده');
  await context.close();
});

test('an online 404 passes through instead of showing the offline fallback', async ({ page }) => {
  await page.goto('logos/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

  const response = await page.goto('logos/this-route-does-not-exist/');
  if (!response) {
    throw new Error('the static server aborted the unknown-route navigation');
  }
  expect(response.status()).toBe(404);
  await expect(page.locator('body')).not.toContainText('این صفحه آفلاین در دسترس نیست');
});

test('a failed update keeps the previous complete version ready', async ({ browser, request }) => {
  const context = await browser.newContext({
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4173/athena/',
    serviceWorkers: 'block'
  });
  const page = await context.newPage();
  const original = await request.get('offline-manifests/logos.json');
  expect(original.ok()).toBe(true);
  const manifest = (await original.json()) as {
    contentHash: string;
    files: Array<{ url: string; bytes: number }>;
    base: string;
    academySlug: string;
  };

  await page.goto('logos/settings/');
  const download = page.getByRole('button', { name: 'دانلود آکادمی' });
  await expect(download).toBeEnabled({ timeout: 30_000 });
  await download.click();
  // This context blocks service workers, so a complete pack is explicitly
  // labelled as downloaded-but-uncontrolled rather than "offline ready".
  await expect(page.getByText('دانلود شده؛ سرویس‌کار فعال نیست')).toBeVisible({
    timeout: 90_000
  });

  const brokenManifest = {
    ...manifest,
    contentHash: 'failed-update-version',
    files: [
      ...manifest.files,
      { url: 'does-not-exist-in-build.js', bytes: 1, sha256: 'a'.repeat(64) }
    ]
  };
  await page.route('**/athena/offline-manifests/logos.json', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(brokenManifest)
    })
  );
  await page.reload({ waitUntil: 'networkidle' });
  const update = page.getByRole('button', { name: 'دانلود نسخهٔ تازه' });
  await expect(update).toBeEnabled({ timeout: 30_000 });
  await update.click();
  await expect(page.getByText(/دریافت نشد|دانلود کامل نشد/)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('نسخهٔ تازه‌تر موجود است')).toBeVisible();
  const retained = await page.evaluate(async () => {
    const records = JSON.parse(
      localStorage.getItem('athena:offline-downloads:v1') ?? '{}'
    ) as Record<string, { contentHash: string; cacheName: string }>;
    const keys = await caches.keys();
    return {
      contentHash: records.logos?.contentHash,
      cachePresent: keys.includes(records.logos?.cacheName ?? '')
    };
  });
  expect(retained.contentHash).toBe(manifest.contentHash);
  expect(retained.cachePresent).toBe(true);
  await context.close();
});
test('a content update bypasses the old cache while the service worker is active', async ({
  page
}) => {
  const release = await startLiveRelease();
  try {
    const original = await fetch(`${release.origin}/athena/offline-manifests/logos.json`);
    expect(original.ok).toBe(true);
    const manifest = (await original.json()) as {
      contentHash: string;
      files: Array<{ url: string; bytes: number }>;
      base: string;
    };
    const contentFile = manifest.files.find((file) => file.url.includes('learn/concept/argument/'));
    expect(contentFile).toBeTruthy();
    if (!contentFile) throw new Error('content file missing from offline manifest');

    await page.goto(`${release.origin}/athena/logos/settings/`);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    const download = page.getByRole('button', { name: 'دانلود آکادمی' });
    await expect(download).toBeEnabled({ timeout: 30_000 });
    await download.click();
    await expect(page.getByText('این آکادمی برای مطالعهٔ بدون اتصال آماده است.')).toBeVisible({
      timeout: 90_000
    });
    const first = await readCachedVersion(page, manifest.base, contentFile.url);
    expect(first.hash).toBe(manifest.contentHash);
    expect(first.build).not.toBe('e2e-update');

    // Deploy the next release to the same origin without rebuilding dist/.
    release.switchToV2();

    await page.reload({ waitUntil: 'networkidle' });
    const update = page.getByRole('button', { name: 'دانلود نسخهٔ تازه' });
    await expect(update).toBeEnabled({ timeout: 30_000 });
    await update.click();
    await expect(page.getByText('این آکادمی برای مطالعهٔ بدون اتصال آماده است.')).toBeVisible({
      timeout: 90_000
    });
    const second = await readCachedVersion(page, manifest.base, contentFile.url);
    expect(second.build).toBe('e2e-update');
    expect(second.hash).not.toBe(first.hash);

    // The data the online page reads is the new release too, not only the HTML
    // entry: verify a cached data body against the new manifest digest.
    const updated = (await (
      await fetch(`${release.origin}/athena/offline-manifests/logos.json`)
    ).json()) as {
      files: Array<{ url: string; sha256: string }>;
    };
    const dataRow = updated.files.find((file) => file.url.includes('data/logos/review.json'));
    expect(dataRow).toBeTruthy();
    const digestMatches = await page.evaluate(
      async ({ relative, expected }) => {
        const records = JSON.parse(
          localStorage.getItem('athena:offline-downloads:v1') ?? '{}'
        ) as Record<string, { cacheName: string }>;
        const record = records.logos;
        if (!record) return false;
        const cache = await caches.open(record.cacheName);
        const response = await cache.match(
          new URL(relative, new URL('/athena/', location.origin)).toString()
        );
        if (!response) return false;
        const buffer = await response.arrayBuffer();
        const hash = await crypto.subtle.digest('SHA-256', buffer);
        const hex = [...new Uint8Array(hash)]
          .map((byte) => byte.toString(16).padStart(2, '0'))
          .join('');
        return hex === expected;
      },
      { relative: dataRow!.url, expected: dataRow!.sha256 }
    );
    expect(digestMatches).toBe(true);
  } finally {
    release.stop();
  }
});

async function readCachedVersion(
  page: import('@playwright/test').Page,
  base: string,
  fileUrl: string
): Promise<{ build: string; hash: string }> {
  return page.evaluate(
    async ({ basePath, relative }) => {
      const records = JSON.parse(
        localStorage.getItem('athena:offline-downloads:v1') ?? '{}'
      ) as Record<string, { cacheName: string; contentHash: string }>;
      const record = records.logos;
      if (!record) return { build: '', hash: '' };
      const canonical = new URL(relative, new URL(basePath, location.origin)).toString();
      const cache = await caches.open(record.cacheName);
      const response = await cache.match(canonical);
      const html = response ? await response.text() : '';
      const build = html.match(/<meta name="athena-build" content="([^"]+)"/)?.[1] ?? '';
      return { build, hash: record.contentHash };
    },
    { basePath: base, relative: fileUrl }
  );
}

test('an evicted content cache is not reported as ready', async ({ page }) => {
  await page.goto('logos/settings/');
  const download = page.getByRole('button', { name: 'دانلود آکادمی' });
  await expect(download).toBeEnabled({ timeout: 30_000 });
  await download.click();
  await expect(page.getByText('این آکادمی برای مطالعهٔ بدون اتصال آماده است.')).toBeVisible({
    timeout: 90_000
  });
  await page.evaluate(async () => {
    const records = JSON.parse(
      localStorage.getItem('athena:offline-downloads:v1') ?? '{}'
    ) as Record<string, { cacheName: string }>;
    const record = records.logos;
    if (!record) throw new Error('download record missing');
    await caches.delete(record.cacheName);
  });
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByText('دانلود پیدا نشد')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/دانلود قبلی در حافظهٔ مرورگر پیدا نشد/)).toBeVisible();
});
