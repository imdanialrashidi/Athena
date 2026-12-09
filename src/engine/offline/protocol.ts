/**
 * The offline publication protocol shared by the downloader, the service
 * worker and the tests. Nothing here imports the DOM at module scope.
 *
 * A download writes into a uniquely named *stage* cache. Only after every file
 * is present, correctly sized and digest-verified does it publish a *pointer*
 * (a tiny JSON entry in a dedicated pointer cache) that names the cache the
 * worker may serve. The worker never enumerates caches; it follows the pointer
 * for the requested academy. That makes partial downloads unservable and lets
 * two tabs race without deleting each other's verified pack.
 */
export interface OfflineManifestFile {
  url: string;
  bytes: number;
  /** Lower-case hex SHA-256 of the exact response body. */
  sha256: string;
}

export interface OfflineManifest {
  formatVersion: 2;
  appId: 'athena';
  academyId: string;
  academySlug: string;
  contentHash: string;
  generatedAt: string;
  base: string;
  files: OfflineManifestFile[];
  totalBytes: number;
}

/** Durable, worker-readable publication record for one academy and base. */
export interface OfflinePointer {
  formatVersion: 1;
  appId: 'athena';
  academyId: string;
  academySlug: string;
  contentHash: string;
  cacheName: string;
  base: string;
  fileCount: number;
  totalBytes: number;
  downloadedAt: number;
  verifiedAt: number;
}

/** The page-facing mirror of the pointer; display data only. */
export interface DownloadRecord {
  academyId: string;
  academySlug: string;
  contentHash: string;
  cacheName: string;
  totalBytes: number;
  fileCount: number;
  base: string;
  downloadedAt: number;
  verifiedAt: number;
}

export const DOWNLOAD_RECORDS_KEY = 'athena:offline-downloads:v1';
export const STAGE_RECORDS_KEY = 'athena:offline-stages:v1';
export const DOWNLOAD_MARKER = 'athena-download';

export const POINTER_CACHE_NAME = 'athena-offline-pointers-v1';
export const PACK_CACHE_PREFIX = 'athena-pack-';
/** Legacy release-named content caches from before the pointer protocol. */
export const CONTENT_CACHE_PREFIX = 'athena-content-';

const POINTER_KEY_PREFIX = '__athena/offline/';
const DEFAULT_POINTER_KEY = '__athena/offline/_default';
const HEX_64 = /^[a-f0-9]{64}$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

export class OfflineError extends Error {
  code: 'unsupported' | 'network' | 'incomplete' | 'aborted' | 'storage' | 'corrupt';

  constructor(code: OfflineError['code'], message: string) {
    super(message);
    this.name = 'OfflineError';
    this.code = code;
  }
}

export function newDownloadId(): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return random.replace(/[^a-z0-9-]/gi, '').slice(0, 40);
}

/**
 * A cache unique to one download attempt and scoped to one academy. It is
 * unservable until a pointer names it, and two attempts never share a name.
 */
export function packCacheName(academySlug: string, downloadId: string, startedAt: number): string {
  return `${PACK_CACHE_PREFIX}${academySlug}-${startedAt}-${downloadId}`;
}

export function packCachePrefix(academySlug: string): string {
  return `${PACK_CACHE_PREFIX}${academySlug}-`;
}

export function isPackCache(name: string): boolean {
  return name.startsWith(PACK_CACHE_PREFIX);
}

export function isContentCache(name: string): boolean {
  return name.startsWith(CONTENT_CACHE_PREFIX);
}

export function isManagedCache(name: string): boolean {
  return isPackCache(name) || isContentCache(name);
}

/** Start time encoded in a pack cache name, or null for a legacy cache. */
export function packCacheStartedAt(name: string, academySlug: string): number | null {
  const prefix = packCachePrefix(academySlug);
  if (!name.startsWith(prefix)) return null;
  const rest = name.slice(prefix.length);
  const stamp = rest.split('-')[0];
  const value = Number(stamp);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function isDownloadRequest(input: URL | string): boolean {
  const url = typeof input === 'string' ? new URL(input, 'https://example.invalid') : input;
  return url.searchParams.has(DOWNLOAD_MARKER);
}

function normalizeScope(scopeHref: string): string {
  const url = new URL(scopeHref, 'https://example.invalid');
  const clean = url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/`;
  return new URL(clean, url.origin).href;
}

export function pointerUrlFor(scopeHref: string, academySlug: string): string {
  return new URL(
    `${POINTER_KEY_PREFIX}${encodeURIComponent(academySlug)}`,
    normalizeScope(scopeHref)
  ).href;
}

export function pointerFilesUrlFor(scopeHref: string, academySlug: string): string {
  return new URL(
    `${POINTER_KEY_PREFIX}${encodeURIComponent(academySlug)}/files`,
    normalizeScope(scopeHref)
  ).href;
}

export function defaultPointerUrlFor(scopeHref: string): string {
  return new URL(DEFAULT_POINTER_KEY, normalizeScope(scopeHref)).href;
}

/** Parses the app base ("/", "/athena/") into a normalized path. */
export function normalizeBase(base: string): string {
  if (!base || base === '/') return '/';
  return `/${base.replace(/^\/+|\/+$/g, '')}/`;
}

/**
 * Resolves a manifest row to the canonical URL the downloader stores and the
 * page requests. Rows are app-relative (never absolute, never escaping the
 * base). The empty string means the base document itself.
 */
export function resolveManifestUrl(base: string, relative: string): URL {
  const root = new URL(normalizeBase(base), 'https://athena.invalid');
  const resolved = new URL(relative, root);
  if (resolved.origin !== root.origin) {
    throw new OfflineError('corrupt', 'مسیر یکی از فایل‌های دانلود به دامنهٔ دیگری اشاره می‌کند.');
  }
  if (!resolved.pathname.startsWith(root.pathname)) {
    throw new OfflineError('corrupt', 'مسیر یکی از فایل‌های دانلود بیرون از محدودهٔ برنامه است.');
  }
  if (resolved.search || resolved.hash) {
    throw new OfflineError('corrupt', 'مسیر یکی از فایل‌های دانلود پارامتر یا لنگر دارد.');
  }
  return resolved;
}

function fail(message = 'فهرست دانلود معتبر نیست.'): never {
  throw new OfflineError('corrupt', message);
}

function isCanonicalInstant(value: string): boolean {
  return INSTANT.test(value) && !Number.isNaN(Date.parse(value));
}

/**
 * Strict manifest reader. Every field the producer writes is checked here,
 * including canonical in-base URLs, unique rows, safe-integer bytes and the
 * per-file SHA-256 digest.
 */
export function parseManifest(raw: unknown, academySlug: string): OfflineManifest {
  if (!raw || typeof raw !== 'object') fail();
  const data = raw as Partial<OfflineManifest>;
  if (
    data.formatVersion !== 2 ||
    data.appId !== 'athena' ||
    data.academySlug !== academySlug ||
    typeof data.academyId !== 'string' ||
    data.academyId.length === 0 ||
    typeof data.contentHash !== 'string' ||
    data.contentHash.length === 0 ||
    typeof data.generatedAt !== 'string' ||
    !isCanonicalInstant(data.generatedAt) ||
    typeof data.base !== 'string' ||
    data.base !== normalizeBase(data.base) ||
    !Array.isArray(data.files) ||
    data.files.length === 0
  ) {
    fail();
  }

  const seen = new Set<string>();
  let sum = 0;
  const files: OfflineManifestFile[] = [];
  for (const file of data.files) {
    if (
      !file ||
      typeof file !== 'object' ||
      typeof file.url !== 'string' ||
      file.url.startsWith('//') ||
      /^[a-z][a-z0-9+.-]*:/i.test(file.url) ||
      typeof file.bytes !== 'number' ||
      !Number.isSafeInteger(file.bytes) ||
      file.bytes < 0 ||
      typeof file.sha256 !== 'string' ||
      !HEX_64.test(file.sha256)
    ) {
      fail();
    }
    const resolved = resolveManifestUrl(data.base, file.url);
    if (seen.has(resolved.href)) fail('فهرست دانلود یک فایل را دو بار دارد.');
    seen.add(resolved.href);
    files.push({ url: file.url, bytes: file.bytes, sha256: file.sha256 });
    sum += file.bytes;
  }

  // `totalBytes` is informational: derive it from the verified rows so a stale
  // producer value cannot block a valid update or overstate readiness.
  return {
    formatVersion: 2,
    appId: 'athena',
    academyId: data.academyId,
    academySlug: data.academySlug,
    contentHash: data.contentHash,
    generatedAt: data.generatedAt,
    base: data.base,
    files,
    totalBytes: sum
  };
}

export function parsePointer(raw: unknown): OfflinePointer {
  if (!raw || typeof raw !== 'object') fail('وضعیت دانلود معتبر نیست.');
  const data = raw as Partial<OfflinePointer>;
  if (
    data.formatVersion !== 1 ||
    data.appId !== 'athena' ||
    typeof data.academyId !== 'string' ||
    data.academyId.length === 0 ||
    typeof data.academySlug !== 'string' ||
    data.academySlug.length === 0 ||
    typeof data.contentHash !== 'string' ||
    data.contentHash.length === 0 ||
    typeof data.cacheName !== 'string' ||
    !(isPackCache(data.cacheName) || isContentCache(data.cacheName)) ||
    typeof data.base !== 'string' ||
    data.base !== normalizeBase(data.base) ||
    typeof data.fileCount !== 'number' ||
    !Number.isSafeInteger(data.fileCount) ||
    data.fileCount <= 0 ||
    typeof data.totalBytes !== 'number' ||
    !Number.isSafeInteger(data.totalBytes) ||
    data.totalBytes < 0 ||
    typeof data.downloadedAt !== 'number' ||
    !Number.isFinite(data.downloadedAt) ||
    typeof data.verifiedAt !== 'number' ||
    !Number.isFinite(data.verifiedAt)
  ) {
    fail('وضعیت دانلود معتبر نیست.');
  }
  return data as OfflinePointer;
}

export function parsePointerFiles(raw: unknown): OfflineManifestFile[] {
  if (!raw || typeof raw !== 'object') fail('فهرست فایل‌های دانلود معتبر نیست.');
  const files = (raw as { files?: unknown }).files;
  if (!Array.isArray(files) || files.length === 0) fail('فهرست فایل‌های دانلود معتبر نیست.');
  const seen = new Set<string>();
  const result: OfflineManifestFile[] = [];
  for (const file of files) {
    if (
      !file ||
      typeof file !== 'object' ||
      typeof file.url !== 'string' ||
      typeof file.bytes !== 'number' ||
      !Number.isSafeInteger(file.bytes) ||
      file.bytes < 0 ||
      typeof file.sha256 !== 'string' ||
      !HEX_64.test(file.sha256)
    ) {
      fail('فهرست فایل‌های دانلود معتبر نیست.');
    }
    const key = `${file.url}\u0000${file.bytes}`;
    if (seen.has(key)) fail('فهرست فایل‌های دانلود یک ردیف تکراری دارد.');
    seen.add(key);
    result.push({ url: file.url, bytes: file.bytes, sha256: file.sha256 });
  }
  return result;
}

export function toDownloadRecord(pointer: OfflinePointer): DownloadRecord {
  return {
    academyId: pointer.academyId,
    academySlug: pointer.academySlug,
    contentHash: pointer.contentHash,
    cacheName: pointer.cacheName,
    totalBytes: pointer.totalBytes,
    fileCount: pointer.fileCount,
    base: pointer.base,
    downloadedAt: pointer.downloadedAt,
    verifiedAt: pointer.verifiedAt
  };
}
