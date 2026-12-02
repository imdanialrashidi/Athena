import {
  DOWNLOAD_MARKER,
  DOWNLOAD_RECORDS_KEY,
  OfflineError,
  contentCacheName,
  isContentCache,
  isDownloadRequest,
  parseManifest,
  type DownloadRecord,
  type OfflineManifest,
  type OfflineManifestFile
} from './protocol.ts';

export {
  DOWNLOAD_MARKER,
  DOWNLOAD_RECORDS_KEY,
  OfflineError,
  contentCacheName,
  isContentCache,
  isDownloadRequest,
  parseManifest
};
export type { DownloadRecord, OfflineManifest, OfflineManifestFile };

export type DownloadStatus = 'absent' | 'ready' | 'stale' | 'evicted';

export interface DownloadState {
  status: DownloadStatus;
  record?: DownloadRecord;
}

export function offlineSupported(): boolean {
  return typeof caches !== 'undefined' && typeof fetch !== 'undefined';
}

export function loadDownloadRecords(): Record<string, DownloadRecord> {
  try {
    const raw = window.localStorage.getItem(DOWNLOAD_RECORDS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: Record<string, DownloadRecord> = {};
    for (const [slug, value] of Object.entries(parsed)) {
      const record = value as Partial<DownloadRecord>;
      if (
        typeof record.academyId === 'string' &&
        typeof record.academySlug === 'string' &&
        typeof record.contentHash === 'string' &&
        typeof record.cacheName === 'string' &&
        isContentCache(record.cacheName) &&
        typeof record.totalBytes === 'number' &&
        typeof record.downloadedAt === 'number'
      ) {
        result[slug] = record as DownloadRecord;
      }
    }
    return result;
  } catch {
    return {};
  }
}

function writeDownloadRecords(records: Record<string, DownloadRecord>): void {
  try {
    window.localStorage.setItem(DOWNLOAD_RECORDS_KEY, JSON.stringify(records));
  } catch {
    throw new OfflineError('storage', 'وضعیت دانلود ذخیره نشد؛ فضای ذخیره‌سازی را بررسی کن.');
  }
}

export async function fetchOfflineManifest(
  base: string,
  academySlug: string
): Promise<OfflineManifest> {
  const response = await fetch(`${base}offline-manifests/${academySlug}.json`, {
    cache: 'no-cache'
  });
  if (!response.ok) {
    throw new OfflineError('network', 'فهرست دانلود این آکادمی در دسترس نیست.');
  }
  return parseManifest(await response.json(), academySlug);
}

export async function downloadAcademy(
  manifest: OfflineManifest,
  options: {
    onProgress?: (done: number, total: number, bytes: number) => void;
    signal?: AbortSignal;
  } = {}
): Promise<DownloadRecord> {
  if (!offlineSupported()) {
    throw new OfflineError(
      'unsupported',
      'این مرورگر از حافظهٔ آفلاین پشتیبانی نمی‌کند. مرورگر به‌روزتری را در حالت عادی امتحان کن.'
    );
  }
  if (!navigator.onLine) {
    throw new OfflineError('network', 'برای دانلود اولیه، اتصال اینترنت لازم است.');
  }

  const base = manifest.base || '/';
  const cacheName = contentCacheName(manifest.contentHash, manifest.academySlug);
  const unique = new Map<string, OfflineManifestFile>();
  for (const file of manifest.files) {
    if (file && typeof file.url === 'string') unique.set(file.url, file);
  }
  const files = [...unique.values()];
  if (files.length === 0) {
    throw new OfflineError('incomplete', 'فهرست دانلود خالی است.');
  }

  const cache = await caches.open(cacheName);
  let bytes = 0;
  let done = 0;
  const downloadController = new AbortController();
  const abortDownload = () => downloadController.abort();
  options.signal?.addEventListener('abort', abortDownload, { once: true });
  let workers: Array<Promise<void>> = [];

  try {
    const queue = [...files];
    const workerCount = Math.min(4, queue.length);
    workers = Array.from({ length: workerCount }, async () => {
      while (queue.length > 0) {
        if (options.signal?.aborted || downloadController.signal.aborted) {
          throw new DOMException('Aborted', 'AbortError');
        }
        const file = queue.shift();
        if (!file) return;
        const canonicalUrl = new URL(file.url, new URL(base, window.location.origin));
        const downloadUrl = new URL(canonicalUrl);
        downloadUrl.searchParams.set(DOWNLOAD_MARKER, '1');
        const response = await fetch(downloadUrl, {
          cache: 'no-store',
          signal: downloadController.signal
        });
        if (!response.ok) {
          throw new OfflineError(
            'incomplete',
            `یکی از فایل‌های آکادمی دریافت نشد (${response.status}).`
          );
        }
        // Verify the downloaded body against the manifest before it can count
        // as a completed file. The clone is read; the original response is the
        // one stored so the cache keeps the real headers and body intact.
        const body = await response.clone().arrayBuffer();
        if (body.byteLength !== file.bytes) {
          throw new OfflineError('incomplete', 'یکی از فایل‌های آکادمی کامل دریافت نشد.');
        }
        await cache.put(canonicalUrl.toString(), response);
        bytes += file.bytes;
        done += 1;
        options.onProgress?.(done, files.length, bytes);
      }
    });
    await Promise.all(workers);

    // Completeness is verified before the download is ever reported as ready.
    for (const file of files) {
      const url = new URL(file.url, new URL(base, window.location.origin)).toString();
      if (!(await cache.match(url))) {
        throw new OfflineError('incomplete', 'دانلود ناقص ماند؛ نسخهٔ قبلی حفظ شد.');
      }
    }
  } catch (error) {
    abortDownload();
    await Promise.allSettled(workers);
    await caches.delete(cacheName);
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new OfflineError('aborted', 'دانلود لغو شد؛ نسخهٔ قبلی حفظ شده است.');
    }
    if (error instanceof OfflineError) throw error;
    throw new OfflineError('network', 'دانلود کامل نشد؛ نسخهٔ قبلی حفظ شده است.');
  } finally {
    options.signal?.removeEventListener('abort', abortDownload);
  }

  const record: DownloadRecord = {
    academyId: manifest.academyId,
    academySlug: manifest.academySlug,
    contentHash: manifest.contentHash,
    cacheName,
    totalBytes: bytes,
    downloadedAt: Date.now()
  };
  const records = loadDownloadRecords();
  records[manifest.academySlug] = record;
  writeDownloadRecords(records);

  // Only after the new cache is verified and recorded do we remove older
  // versions for this academy. A failed update never touches the old version.
  const keys = await caches.keys();
  for (const key of keys) {
    if (isContentCache(key) && key.endsWith(`:${manifest.academySlug}`) && key !== cacheName) {
      await caches.delete(key);
    }
  }

  return record;
}

/**
 * One derivation of the durable download state: record, cache name grammar,
 * and the ready/stale/evicted distinction. The island renders this result.
 */
export async function storedDownloadState(academySlug: string): Promise<DownloadState> {
  const record = loadDownloadRecords()[academySlug];
  if (!record) return { status: 'absent' };
  if (!offlineSupported()) return { status: 'absent' };

  const exists = await caches.has(record.cacheName).catch(() => false);
  if (!exists) {
    await deleteAcademyDownload(academySlug).catch(() => undefined);
    return { status: 'evicted' };
  }
  return { status: 'ready', record };
}

/** Combines the stored record/cache state with the manifest's content hash. */
export async function downloadStatus(manifest: OfflineManifest): Promise<DownloadState> {
  const state = await storedDownloadState(manifest.academySlug);
  if (state.status !== 'ready' || !state.record) return state;
  const record = state.record;
  if (record.contentHash !== manifest.contentHash) {
    return { status: 'stale', record };
  }

  // A ready state must mean the complete manifest is present, not only that a
  // cache with the right name exists. Presence is checked without re-reading
  // every body; bytes were verified when the record was written.
  const cache = await caches.open(record.cacheName).catch(() => undefined);
  if (!cache) {
    await deleteAcademyDownload(manifest.academySlug).catch(() => undefined);
    return { status: 'evicted' };
  }
  for (const file of manifest.files) {
    const url = new URL(file.url, new URL(manifest.base, window.location.origin)).toString();
    if (!(await cache.match(url))) {
      await deleteAcademyDownload(manifest.academySlug).catch(() => undefined);
      return { status: 'evicted' };
    }
  }
  return { status: 'ready', record };
}

export async function deleteAcademyDownload(academySlug: string): Promise<void> {
  if (!offlineSupported()) return;
  const records = loadDownloadRecords();
  const record = records[academySlug];
  const keys = await caches.keys();
  const targets = new Set(
    keys.filter((key) => isContentCache(key) && key.endsWith(`:${academySlug}`))
  );
  if (record) targets.add(record.cacheName);
  for (const key of targets) await caches.delete(key);
  delete records[academySlug];
  writeDownloadRecords(records);
}

export function getDownloadSize(record: DownloadRecord | undefined): number {
  return record?.totalBytes ?? 0;
}
