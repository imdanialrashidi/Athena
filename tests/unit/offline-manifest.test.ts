// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  downloadAcademy,
  downloadStatus,
  type OfflineManifest,
  OfflineError
} from '../../src/engine/offline/manifest';
import {
  DOWNLOAD_RECORDS_KEY,
  contentCacheName,
  isContentCache,
  isDownloadRequest,
  parseManifest
} from '../../src/engine/offline/protocol';

const RECORDS_KEY = DOWNLOAD_RECORDS_KEY;
const CACHE_NAME = contentCacheName('test-hash', 'logos');

class FakeCache {
  readonly entries = new Map<string, Response>();

  async put(request: RequestInfo | URL, response: Response): Promise<void> {
    this.entries.set(String(request), response);
  }

  async match(request: RequestInfo | URL): Promise<Response | undefined> {
    return this.entries.get(String(request))?.clone();
  }
}

function installFakeCaches(): {
  cache: FakeCache;
  open: ReturnType<typeof vi.fn>;
  keys: ReturnType<typeof vi.fn>;
  remove: ReturnType<typeof vi.fn>;
} {
  const cache = new FakeCache();
  const open = vi.fn(async (_name: string) => cache);
  const keys = vi.fn(async () => [...(cache.entries.size > 0 ? [CACHE_NAME] : [])]);
  const remove = vi.fn(async (_name: string) => {
    cache.entries.clear();
    return true;
  });
  const has = vi.fn(async (_name: string) => cache.entries.size > 0);
  vi.stubGlobal('caches', { open, keys, delete: remove, has });
  return { cache, open, keys, remove };
}

function manifest(overrides: Partial<OfflineManifest> = {}): OfflineManifest {
  return {
    formatVersion: 1,
    appId: 'athena',
    academyId: 'logos',
    academySlug: 'logos',
    contentHash: 'test-hash',
    generatedAt: '2026-12-02T00:00:00.000Z',
    base: '/',
    files: [{ url: 'file.txt', bytes: 3 }],
    totalBytes: 3,
    ...overrides
  };
}

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('downloadAcademy byte verification', () => {
  it('rejects a body whose size does not match the manifest and deletes the staged cache', async () => {
    const { remove, open } = installFakeCaches();
    vi.mocked(fetch).mockResolvedValue(new Response(new Uint8Array([1, 2, 3, 4])));

    await expect(downloadAcademy(manifest())).rejects.toMatchObject({
      name: 'OfflineError',
      code: 'incomplete',
      message: 'یکی از فایل‌های آکادمی کامل دریافت نشد.'
    });

    expect(open).toHaveBeenCalledWith(CACHE_NAME);
    expect(remove).toHaveBeenCalledWith(CACHE_NAME);
    expect(window.localStorage.getItem(RECORDS_KEY)).toBeNull();
  });

  it('accepts a matching body and records the download', async () => {
    const { cache } = installFakeCaches();
    vi.mocked(fetch).mockResolvedValue(new Response(new Uint8Array([1, 2, 3])));
    const progress = vi.fn();

    const record = await downloadAcademy(manifest(), { onProgress: progress });

    expect(record.cacheName).toBe(CACHE_NAME);
    expect(record.academySlug).toBe('logos');
    expect(record.contentHash).toBe('test-hash');
    expect(record.totalBytes).toBe(3);
    expect(progress).toHaveBeenCalledWith(1, 1, 3);
    expect(await cache.match(new URL('file.txt', window.location.origin).toString())).toBeDefined();

    const stored = JSON.parse(window.localStorage.getItem(RECORDS_KEY) ?? '{}') as Record<
      string,
      { cacheName: string; contentHash: string }
    >;
    expect(stored.logos).toMatchObject({ cacheName: CACHE_NAME, contentHash: 'test-hash' });
  });

  it('keeps the incomplete error type for a wrong-sized body', async () => {
    installFakeCaches();
    vi.mocked(fetch).mockResolvedValue(new Response(new Uint8Array([1, 2, 3, 4])));
    await expect(downloadAcademy(manifest())).rejects.toBeInstanceOf(OfflineError);
  });
});

describe('offline protocol', () => {
  const valid = {
    ...manifest(),
    files: [
      { url: '/file.txt', bytes: 3 },
      { url: '/logos/index.html', bytes: 5 }
    ],
    totalBytes: 8
  };

  it('reads a complete manifest and rejects malformed fields', () => {
    expect(parseManifest(valid, 'logos')).toMatchObject({ academySlug: 'logos', totalBytes: 8 });
    expect(() => parseManifest(valid, 'beta')).toThrow(OfflineError);
    expect(
      parseManifest({ ...valid, files: [{ url: '/file.txt', bytes: 3 }], totalBytes: 8 }, 'logos')
        .totalBytes
    ).toBe(3);
    expect(
      parseManifest({ ...valid, files: [{ url: 'file.txt', bytes: 3 }], totalBytes: 3 }, 'logos')
        .files[0]?.url
    ).toBe('file.txt');
    expect(parseManifest({ ...valid, totalBytes: 9 }, 'logos').totalBytes).toBe(8);
    expect(() =>
      parseManifest(
        { ...valid, files: [{ url: 'https://example.com/file', bytes: 1 }], totalBytes: 1 },
        'logos'
      )
    ).toThrow(OfflineError);
    expect(() =>
      parseManifest({ ...valid, files: [{ url: '/x', bytes: -1 }], totalBytes: -1 }, 'logos')
    ).toThrow(OfflineError);
    expect(() =>
      parseManifest({ ...valid, files: [{ url: '/x' }], totalBytes: 1 }, 'logos')
    ).toThrow(OfflineError);
  });

  it('owns cache names, cache membership, and the download marker', () => {
    expect(CACHE_NAME).toBe('athena-content-test-hash:logos');
    expect(isContentCache(CACHE_NAME)).toBe(true);
    expect(isContentCache('pagefind')).toBe(false);
    expect(isDownloadRequest('https://example.com/file.txt?athena-download=1')).toBe(true);
    expect(isDownloadRequest('https://example.com/file.txt')).toBe(false);
  });

  it('derives ready, stale, and evicted download states', async () => {
    const { cache } = installFakeCaches();
    vi.mocked(fetch).mockResolvedValue(new Response(new Uint8Array([1, 2, 3])));
    await downloadAcademy(manifest());

    expect((await downloadStatus(manifest())).status).toBe('ready');
    expect((await downloadStatus(manifest({ contentHash: 'new-hash' }))).status).toBe('stale');

    cache.entries.clear();
    expect((await downloadStatus(manifest())).status).toBe('evicted');
    expect(window.localStorage.getItem(RECORDS_KEY)).toBe('{}');
  });
});
