export interface OfflineManifestFile {
  url: string;
  bytes: number;
}

export interface OfflineManifest {
  formatVersion: 1;
  appId: 'athena';
  academyId: string;
  academySlug: string;
  contentHash: string;
  generatedAt: string;
  base: string;
  files: OfflineManifestFile[];
  totalBytes: number;
}

export interface DownloadRecord {
  academyId: string;
  academySlug: string;
  contentHash: string;
  cacheName: string;
  totalBytes: number;
  downloadedAt: number;
}

export const DOWNLOAD_RECORDS_KEY = 'athena:offline-downloads:v1';
export const DOWNLOAD_MARKER = 'athena-download';
export const CONTENT_CACHE_PREFIX = 'athena-content-';

export class OfflineError extends Error {
  code: 'unsupported' | 'network' | 'incomplete' | 'aborted' | 'storage';

  constructor(code: OfflineError['code'], message: string) {
    super(message);
    this.name = 'OfflineError';
    this.code = code;
  }
}

export function contentCacheName(contentHash: string, academySlug: string): string {
  return `${CONTENT_CACHE_PREFIX}${contentHash}:${academySlug}`;
}

export function isContentCache(name: string): boolean {
  return name.startsWith(CONTENT_CACHE_PREFIX);
}

export function isDownloadRequest(input: URL | string): boolean {
  const url = typeof input === 'string' ? new URL(input, 'https://example.invalid') : input;
  return url.searchParams.has(DOWNLOAD_MARKER);
}

function fail(): never {
  throw new OfflineError('network', 'فهرست دانلود معتبر نیست.');
}

/**
 * Strict manifest reader shared by the browser and its tests. Every field the
 * producer writes is checked here, including per-file byte sizes.
 */
export function parseManifest(raw: unknown, academySlug: string): OfflineManifest {
  if (!raw || typeof raw !== 'object') fail();
  const data = raw as Partial<OfflineManifest>;
  if (
    data.formatVersion !== 1 ||
    data.appId !== 'athena' ||
    data.academySlug !== academySlug ||
    typeof data.academyId !== 'string' ||
    data.academyId.length === 0 ||
    typeof data.contentHash !== 'string' ||
    data.contentHash.length === 0 ||
    typeof data.generatedAt !== 'string' ||
    typeof data.base !== 'string' ||
    !data.base.startsWith('/') ||
    !data.base.endsWith('/') ||
    !Array.isArray(data.files) ||
    data.files.length === 0 ||
    typeof data.totalBytes !== 'number'
  ) {
    fail();
  }

  let sum = 0;
  for (const file of data.files) {
    if (
      !file ||
      typeof file !== 'object' ||
      typeof file.url !== 'string' ||
      file.url.startsWith('//') ||
      /^[a-z][a-z0-9+.-]*:/i.test(file.url) ||
      typeof file.bytes !== 'number' ||
      !Number.isFinite(file.bytes) ||
      file.bytes < 0
    ) {
      fail();
    }
    sum += file.bytes;
  }
  // `totalBytes` is informational: derive it from the verified file rows so a
  // stale producer value cannot block a valid update or overstate readiness.
  return { ...data, totalBytes: sum } as OfflineManifest;
}
