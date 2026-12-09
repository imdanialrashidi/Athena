import {
  DOWNLOAD_MARKER,
  DOWNLOAD_RECORDS_KEY,
  OfflineError,
  POINTER_CACHE_NAME,
  STAGE_RECORDS_KEY,
  defaultPointerUrlFor,
  isContentCache,
  isManagedCache,
  isPackCache,
  newDownloadId,
  normalizeBase,
  packCacheName,
  packCacheStartedAt,
  parseManifest,
  parsePointer,
  parsePointerFiles,
  pointerFilesUrlFor,
  pointerUrlFor,
  toDownloadRecord,
  type DownloadRecord,
  type OfflineManifest,
  type OfflineManifestFile,
  type OfflinePointer
} from './protocol.ts';
import { heldOfflineLocks, withOfflineLock } from './lock.ts';
import { sha256HexFromBuffer } from '../../lib/sha256.ts';

export {
  DOWNLOAD_MARKER,
  DOWNLOAD_RECORDS_KEY,
  OfflineError,
  isContentCache,
  isDownloadRequest,
  parseManifest
} from './protocol.ts';
export type { DownloadRecord, OfflineManifest, OfflineManifestFile, OfflinePointer };
export { POINTER_CACHE_NAME };

export type DownloadStatus = 'absent' | 'ready' | 'stale' | 'evicted' | 'corrupt' | 'unknown';
export type WorkerControl = 'unsupported' | 'uncontrolled' | 'controlled';

export interface DownloadState {
  status: DownloadStatus;
  record?: DownloadRecord;
  pointer?: OfflinePointer;
  error?: string;
}

export interface OfflineReadiness extends DownloadState {
  worker: WorkerControl;
  /** Only a controlled worker plus a verified committed pack can serve offline. */
  canServeOffline: boolean;
}

interface StageEntry {
  cacheName: string;
  academySlug: string;
  startedAt: number;
}

const MAX_ABANDONED_AGE_MS = 60 * 60 * 1000;

export function offlineSupported(): boolean {
  return typeof caches !== 'undefined' && typeof fetch !== 'undefined';
}

export function appBasePath(): string {
  const base = import.meta.env?.BASE_URL ?? '/';
  return normalizeBase(base);
}

function scopeHref(base: string): string {
  return new URL(normalizeBase(base), window.location.origin).href;
}

export function workerControl(base = appBasePath()): WorkerControl {
  const container = (globalThis.navigator as Navigator | undefined)?.serviceWorker;
  if (typeof navigator === 'undefined' || !container) return 'unsupported';
  const controller = container.controller;
  if (!controller) return 'uncontrolled';
  try {
    const scope = new URL(normalizeBase(base), window.location.origin);
    const script = new URL(controller.scriptURL);
    if (script.origin !== scope.origin || !script.pathname.startsWith(scope.pathname)) {
      return 'uncontrolled';
    }
  } catch {
    return 'uncontrolled';
  }
  return 'controlled';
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
        (isPackCache(record.cacheName) || isContentCache(record.cacheName)) &&
        typeof record.totalBytes === 'number' &&
        typeof record.downloadedAt === 'number'
      ) {
        result[slug] = {
          ...(record as DownloadRecord),
          fileCount: typeof record.fileCount === 'number' ? record.fileCount : 0,
          base: typeof record.base === 'string' ? record.base : appBasePath(),
          verifiedAt:
            typeof record.verifiedAt === 'number' ? record.verifiedAt : record.downloadedAt
        };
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

function loadStageEntries(): Record<string, StageEntry> {
  try {
    const raw = window.localStorage.getItem(STAGE_RECORDS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: Record<string, StageEntry> = {};
    for (const [id, value] of Object.entries(parsed)) {
      const entry = value as Partial<StageEntry>;
      if (
        typeof entry.cacheName === 'string' &&
        isPackCache(entry.cacheName) &&
        typeof entry.academySlug === 'string' &&
        typeof entry.startedAt === 'number'
      ) {
        result[id] = entry as StageEntry;
      }
    }
    return result;
  } catch {
    return {};
  }
}

function writeStageEntries(entries: Record<string, StageEntry>): void {
  try {
    window.localStorage.setItem(STAGE_RECORDS_KEY, JSON.stringify(entries));
  } catch {
    /* Stage bookkeeping is best effort; the cache deletion on failure still runs. */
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

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}

async function readPointer(
  rawBase: string,
  academySlug: string
): Promise<OfflinePointer | undefined> {
  try {
    const cache = await caches.open(POINTER_CACHE_NAME);
    const response = await cache.match(pointerUrlFor(scopeHref(rawBase), academySlug));
    if (!response) return undefined;
    return parsePointer(await response.json());
  } catch {
    return undefined;
  }
}

async function readPointerFiles(
  rawBase: string,
  academySlug: string
): Promise<OfflineManifestFile[]> {
  try {
    const cache = await caches.open(POINTER_CACHE_NAME);
    const response = await cache.match(pointerFilesUrlFor(scopeHref(rawBase), academySlug));
    if (!response) return [];
    return parsePointerFiles(await response.json());
  } catch {
    return [];
  }
}

async function writePointer(
  rawBase: string,
  pointer: OfflinePointer,
  files: OfflineManifestFile[]
): Promise<void> {
  const cache = await caches.open(POINTER_CACHE_NAME);
  const scope = scopeHref(rawBase);
  await cache.put(pointerUrlFor(scope, pointer.academySlug), jsonResponse(pointer));
  await cache.put(
    pointerFilesUrlFor(scope, pointer.academySlug),
    jsonResponse({
      files: files.map((file) => ({ url: file.url, bytes: file.bytes, sha256: file.sha256 }))
    })
  );
  await cache.put(
    defaultPointerUrlFor(scope),
    jsonResponse({
      academySlug: pointer.academySlug,
      contentHash: pointer.contentHash,
      cacheName: pointer.cacheName,
      base: pointer.base
    })
  );
}

async function deletePointer(rawBase: string, academySlug: string): Promise<void> {
  try {
    const cache = await caches.open(POINTER_CACHE_NAME);
    const scope = scopeHref(rawBase);
    await cache.delete(pointerUrlFor(scope, academySlug));
    await cache.delete(pointerFilesUrlFor(scope, academySlug));
    const fallback = await cache.match(defaultPointerUrlFor(scope));
    if (fallback) {
      const value = (await fallback.json().catch(() => null)) as { academySlug?: string } | null;
      if (value?.academySlug === academySlug) await cache.delete(defaultPointerUrlFor(scope));
    }
  } catch {
    /* No pointer store means nothing to forget. */
  }
}

function canonicalFileUrl(base: string, relative: string): string {
  return new URL(relative, new URL(normalizeBase(base), window.location.origin)).toString();
}

type PackVerification = 'ok' | 'missing-cache' | 'incomplete' | 'unreadable';

async function verifyPack(
  pointer: OfflinePointer,
  rawBase: string,
  files?: OfflineManifestFile[]
): Promise<PackVerification> {
  let cache: Cache;
  try {
    if (!(await caches.has(pointer.cacheName))) return 'missing-cache';
    cache = await caches.open(pointer.cacheName);
  } catch {
    return 'unreadable';
  }
  try {
    const keys = await cache.keys();
    if (keys.length !== pointer.fileCount) return 'incomplete';
    const rows = files ?? (await readPointerFiles(rawBase, pointer.academySlug));
    if (rows.length === 0) {
      // Without a file list the exact count is the completeness witness.
      return keys.length === pointer.fileCount ? 'ok' : 'incomplete';
    }
    if (rows.length !== pointer.fileCount) return 'incomplete';
    for (const file of rows) {
      const url = canonicalFileUrl(pointer.base, file.url);
      if (!(await cache.match(url))) return 'incomplete';
    }
    return 'ok';
  } catch {
    return 'unreadable';
  }
}

async function stateFromPointer(
  pointer: OfflinePointer,
  rawBase: string,
  manifest?: OfflineManifest
): Promise<DownloadState> {
  const record = toDownloadRecord(pointer);
  const verification = await verifyPack(pointer, rawBase);
  if (verification === 'missing-cache') return { status: 'evicted', pointer, record };
  if (verification === 'incomplete') return { status: 'corrupt', pointer, record };
  if (verification === 'unreadable') {
    return {
      status: 'unknown',
      pointer,
      record,
      error: 'خواندن حافظهٔ آفلاین ممکن نشد؛ وضعیت «آماده» نشان داده نمی‌شود.'
    };
  }
  if (manifest) {
    if (pointer.base !== manifest.base) return { status: 'evicted', pointer, record };
    if (pointer.contentHash !== manifest.contentHash) return { status: 'stale', pointer, record };
  }
  return { status: 'ready', pointer, record };
}

/**
 * One derivation of the durable download state: committed pointer + verified
 * pack contents. It never deletes data because of a transient cache error.
 */
export async function storedDownloadState(
  academySlug: string,
  rawBase?: string
): Promise<DownloadState> {
  const base = rawBase ?? appBasePath();
  if (!offlineSupported()) return { status: 'absent' };
  const pointer = await readPointer(base, academySlug);
  if (!pointer) {
    const legacy = loadDownloadRecords()[academySlug];
    // A legacy record without a pointer cannot be served by the current
    // protocol. Keep the record so the UI can explain what happened.
    return legacy ? { status: 'evicted', record: legacy } : { status: 'absent' };
  }
  return stateFromPointer(pointer, base);
}

/** Combines the stored pointer/cache state with the manifest's content hash. */
export async function downloadStatus(
  manifest: OfflineManifest,
  rawBase?: string
): Promise<DownloadState> {
  const base = rawBase ?? manifest.base;
  if (!offlineSupported()) return { status: 'absent' };
  let pointer = await readPointer(base, manifest.academySlug);
  if (!pointer) {
    pointer = await adoptLegacyPack(manifest, base);
    if (!pointer) {
      const legacy = loadDownloadRecords()[manifest.academySlug];
      return legacy ? { status: 'evicted', record: legacy } : { status: 'absent' };
    }
  }
  return stateFromPointer(pointer, base, manifest);
}

/**
 * A pre-pointer build wrote a release-named cache and a record. If that cache
 * still matches the current manifest, adopt it by publishing a pointer instead
 * of forcing a re-download.
 */
async function adoptLegacyPack(
  manifest: OfflineManifest,
  base: string
): Promise<OfflinePointer | undefined> {
  const legacy = loadDownloadRecords()[manifest.academySlug];
  if (!legacy || !isContentCache(legacy.cacheName)) return undefined;
  if (legacy.contentHash !== manifest.contentHash || legacy.base !== manifest.base)
    return undefined;
  const pointer: OfflinePointer = {
    formatVersion: 1,
    appId: 'athena',
    academyId: manifest.academyId,
    academySlug: manifest.academySlug,
    contentHash: manifest.contentHash,
    cacheName: legacy.cacheName,
    base: normalizeBase(base),
    fileCount: manifest.files.length,
    totalBytes: manifest.totalBytes,
    downloadedAt: legacy.downloadedAt,
    verifiedAt: Date.now()
  };
  // parsePointer intentionally accepts legacy content cache names via adoption.
  if (await verifyLegacy(pointer, base, manifest.files)) {
    await withOfflineLock(`athena-offline:${manifest.academySlug}`, async () => {
      await writePointer(base, pointer, manifest.files);
      writeDownloadRecords({
        ...loadDownloadRecords(),
        [manifest.academySlug]: toDownloadRecord(pointer)
      });
    });
    return pointer;
  }
  return undefined;
}

async function verifyLegacy(
  pointer: OfflinePointer,
  base: string,
  files: OfflineManifestFile[]
): Promise<boolean> {
  try {
    if (!(await caches.has(pointer.cacheName))) return false;
    const cache = await caches.open(pointer.cacheName);
    const keys = await cache.keys();
    if (keys.length !== files.length) return false;
    for (const file of files) {
      if (!(await cache.match(canonicalFileUrl(base, file.url)))) return false;
    }
    return true;
  } catch {
    return false;
  }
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
  if (manifest.base !== appBasePath()) {
    throw new OfflineError(
      'corrupt',
      'فهرست دانلود برای این مسیر انتشار ساخته نشده است؛ دانلود انجام نشد.'
    );
  }

  const base = manifest.base;
  const unique = new Map<string, OfflineManifestFile>();
  for (const file of manifest.files) unique.set(file.url, file);
  const files = [...unique.values()];
  if (files.length === 0) {
    throw new OfflineError('incomplete', 'فهرست دانلود خالی است.');
  }

  const startedAt = Date.now();
  const downloadId = newDownloadId();
  const cacheName = packCacheName(manifest.academySlug, downloadId, startedAt);
  const stages = loadStageEntries();
  stages[downloadId] = { cacheName, academySlug: manifest.academySlug, startedAt };
  writeStageEntries(stages);

  const cache = await caches.open(cacheName);
  let bytes = 0;
  let done = 0;
  const downloadController = new AbortController();
  const abortDownload = () => downloadController.abort();
  options.signal?.addEventListener('abort', abortDownload, { once: true });
  let workers: Array<Promise<void>> = [];
  const aborted = () => Boolean(options.signal?.aborted || downloadController.signal.aborted);

  try {
    const queue = [...files];
    const workerCount = Math.min(4, queue.length);
    workers = Array.from({ length: workerCount }, async () => {
      while (queue.length > 0) {
        if (aborted()) throw new DOMException('Aborted', 'AbortError');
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
        // Both the advertised length and the SHA-256 digest must match before
        // the body can count as a completed file.
        const body = await response.clone().arrayBuffer();
        if (body.byteLength !== file.bytes) {
          throw new OfflineError('incomplete', 'یکی از فایل‌های آکادمی کامل دریافت نشد.');
        }
        if (sha256HexFromBuffer(body) !== file.sha256) {
          throw new OfflineError(
            'incomplete',
            'یکی از فایل‌های آکادمی با نسخهٔ منتشرشده هم‌خوان نیست.'
          );
        }
        await cache.put(canonicalUrl.toString(), response);
        bytes += file.bytes;
        done += 1;
        options.onProgress?.(done, files.length, bytes);
      }
    });
    await Promise.all(workers);

    if (aborted()) throw new DOMException('Aborted', 'AbortError');

    // Completeness is verified before the download is ever published.
    for (const file of files) {
      const url = new URL(file.url, new URL(base, window.location.origin)).toString();
      if (!(await cache.match(url))) {
        throw new OfflineError('incomplete', 'دانلود ناقص ماند؛ نسخهٔ قبلی حفظ شد.');
      }
    }

    const pointer: OfflinePointer = {
      formatVersion: 1,
      appId: 'athena',
      academyId: manifest.academyId,
      academySlug: manifest.academySlug,
      contentHash: manifest.contentHash,
      cacheName,
      base,
      fileCount: files.length,
      totalBytes: bytes,
      downloadedAt: Date.now(),
      verifiedAt: Date.now()
    };

    await withOfflineLock(`athena-offline:${manifest.academySlug}`, async () => {
      if (aborted()) throw new DOMException('Aborted', 'AbortError');
      // The pointer is the commit point: until it is written, the pack is
      // invisible to the worker and to every other tab.
      await writePointer(base, pointer, files);
      try {
        const records = loadDownloadRecords();
        records[manifest.academySlug] = toDownloadRecord(pointer);
        writeDownloadRecords(records);
      } catch {
        // The pointer is authoritative; a display mirror that cannot be
        // written must not invalidate a verified pack.
      }
      await evictUnreferencedPacks(manifest.academySlug, base, cacheName).catch(() => undefined);
    });

    return toDownloadRecord(pointer);
  } catch (error) {
    abortDownload();
    await Promise.allSettled(workers);
    await caches.delete(cacheName).catch(() => undefined);
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new OfflineError('aborted', 'دانلود لغو شد؛ نسخهٔ قبلی حفظ شده است.');
    }
    if (error instanceof OfflineError) throw error;
    throw new OfflineError('network', 'دانلود کامل نشد؛ نسخهٔ قبلی حفظ شده است.');
  } finally {
    options.signal?.removeEventListener('abort', abortDownload);
    const remaining = loadStageEntries();
    delete remaining[downloadId];
    writeStageEntries(remaining);
  }
}

async function evictUnreferencedPacks(
  academySlug: string,
  base: string,
  keep: string
): Promise<void> {
  const active = new Set<string>([keep]);
  // A concurrent attempt in another tab is registered but not yet published;
  // it must survive this promotion and publish (or fail) on its own.
  for (const entry of Object.values(loadStageEntries())) active.add(entry.cacheName);
  const pointer = await readPointer(base, academySlug);
  if (pointer) active.add(pointer.cacheName);
  let keys: string[];
  try {
    keys = await caches.keys();
  } catch {
    return;
  }
  for (const key of keys) {
    if (key === keep || active.has(key)) continue;
    if (!isManagedCache(key)) continue;
    const ownedByAcademy =
      key.startsWith(`athena-pack-${academySlug}-`) ||
      (isContentCache(key) && key.endsWith(`:${academySlug}`));
    if (!ownedByAcademy) continue;
    await caches.delete(key).catch(() => undefined);
  }
}

/**
 * Removes abandoned, unreferenced packs. A pack that is mid-download in another
 * tab is registered (or lock-held) and a freshly promoted pack is referenced by
 * its pointer, so neither is deleted here.
 */
export async function sweepAbandonedDownloads(): Promise<void> {
  if (!offlineSupported()) return;
  const activeStages = new Set(
    Object.values(loadStageEntries())
      .filter((entry) => Date.now() - entry.startedAt < MAX_ABANDONED_AGE_MS)
      .map((entry) => entry.cacheName)
  );
  const held = await heldOfflineLocks();
  let keys: string[];
  try {
    keys = await caches.keys();
  } catch {
    return;
  }
  const records = loadDownloadRecords();
  const allPointers = await listPointers();
  for (const key of keys) {
    if (!isPackCache(key)) continue;
    if (activeStages.has(key)) continue;
    if (held.has('*') || allPointers.has('*')) continue;
    if (allPointers.has(key)) continue;
    const slug = Object.keys(records).find((candidate) =>
      key.startsWith(`athena-pack-${candidate}-`)
    );
    const startedAt = slug ? packCacheStartedAt(key, slug) : null;
    if (startedAt !== null && Date.now() - startedAt < MAX_ABANDONED_AGE_MS) continue;
    await caches.delete(key).catch(() => undefined);
  }
}

async function listPointers(): Promise<Set<string>> {
  const names = new Set<string>();
  try {
    const cache = await caches.open(POINTER_CACHE_NAME);
    const keys = await cache.keys();
    for (const request of keys) {
      const response = await cache.match(request);
      if (!response) continue;
      const body = (await response.json().catch(() => null)) as { cacheName?: string } | null;
      if (body?.cacheName) names.add(body.cacheName);
    }
  } catch {
    /* Unable to read pointers: keep every cache. */
    names.add('*');
  }
  return names;
}

export async function deleteAcademyDownload(academySlug: string, rawBase?: string): Promise<void> {
  if (!offlineSupported()) return;
  const base = rawBase ?? appBasePath();
  await withOfflineLock(`athena-offline:${academySlug}`, async () => {
    await deletePointer(base, academySlug);
    let keys: string[];
    try {
      keys = await caches.keys();
    } catch {
      keys = [];
    }
    for (const key of keys) {
      if (!isManagedCache(key)) continue;
      const owned =
        key.startsWith(`athena-pack-${academySlug}-`) ||
        (isContentCache(key) && key.endsWith(`:${academySlug}`));
      if (owned) await caches.delete(key).catch(() => undefined);
    }
    const records = loadDownloadRecords();
    delete records[academySlug];
    writeDownloadRecords(records);
  });
}

export async function listOfflineReadiness(
  academySlug: string,
  options: { base?: string; manifest?: OfflineManifest } = {}
): Promise<OfflineReadiness> {
  const base = options.base ?? appBasePath();
  const worker = workerControl(base);
  const state = options.manifest
    ? await downloadStatus(options.manifest, base)
    : await storedDownloadState(academySlug, base);
  return {
    ...state,
    worker,
    canServeOffline: worker === 'controlled' && state.status === 'ready'
  };
}

export function getDownloadSize(record: DownloadRecord | undefined): number {
  return record?.totalBytes ?? 0;
}
