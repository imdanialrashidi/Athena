// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  downloadAcademy,
  downloadStatus,
  deleteAcademyDownload,
  listOfflineReadiness,
  storedDownloadState,
  type OfflineManifest
} from '../../src/engine/offline/manifest';
import {
  DOWNLOAD_RECORDS_KEY,
  OfflineError,
  POINTER_CACHE_NAME,
  isContentCache,
  isDownloadRequest,
  isPackCache,
  packCacheName,
  parseManifest,
  parsePointer,
  pointerUrlFor
} from '../../src/engine/offline/protocol';
import { sha256Hex } from '../../src/lib/sha256';

const RECORDS_KEY = DOWNLOAD_RECORDS_KEY;

function digest(value: string): string {
  return sha256Hex(new TextEncoder().encode(value));
}

function row(url: string, body = 'abc'): { url: string; bytes: number; sha256: string } {
  return { url, bytes: new TextEncoder().encode(body).byteLength, sha256: digest(body) };
}

class FakeCache {
  readonly entries = new Map<string, Response>();

  async put(request: RequestInfo | URL, response: Response): Promise<void> {
    // Capture the body once so repeated reads never clone a consumed Response.
    const buffer = await response.arrayBuffer();
    this.entries.set(
      String(request),
      new Response(buffer, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers
      })
    );
  }

  async match(request: RequestInfo | URL): Promise<Response | undefined> {
    return this.entries.get(String(request))?.clone();
  }

  async keys(): Promise<Request[]> {
    return [...this.entries.keys()].map((url) => new Request(url));
  }

  async delete(request: RequestInfo | URL): Promise<boolean> {
    return this.entries.delete(String(request));
  }
}

class FakeCacheStorage {
  readonly caches = new Map<string, FakeCache>();

  async open(name: string): Promise<FakeCache> {
    let cache = this.caches.get(name);
    if (!cache) {
      cache = new FakeCache();
      this.caches.set(name, cache);
    }
    return cache;
  }

  async keys(): Promise<string[]> {
    return [...this.caches.keys()];
  }

  async has(name: string): Promise<boolean> {
    return this.caches.has(name);
  }

  async delete(name: string): Promise<boolean> {
    return this.caches.delete(name);
  }

  async match(request: RequestInfo | URL): Promise<Response | undefined> {
    for (const cache of this.caches.values()) {
      const hit = await cache.match(request);
      if (hit) return hit;
    }
    return undefined;
  }
}

function installFakeCaches(): FakeCacheStorage {
  const storage = new FakeCacheStorage();
  vi.stubGlobal('caches', storage);
  return storage;
}

function manifest(overrides: Partial<OfflineManifest> = {}): OfflineManifest {
  return {
    formatVersion: 2,
    appId: 'athena',
    academyId: 'logos',
    academySlug: 'logos',
    contentHash: 'test-hash',
    generatedAt: '2026-12-02T00:00:00.000Z',
    base: '/',
    files: [row('file.txt')],
    totalBytes: 3,
    ...overrides
  };
}

function bodyFor(url: string): Response {
  if (new URL(url, window.location.origin).pathname.endsWith('other.txt')) {
    return new Response('xyz');
  }
  return new Response('abc');
}

function stubFetch(
  handler: (url: URL) => Promise<Response> | Response = (url) => bodyFor(url.toString())
): void {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) => {
      const url = new URL(String(input), window.location.origin);
      return Promise.resolve(handler(url));
    })
  );
}

function stubWorker(controlled: boolean, scope = '/'): void {
  const origin = window.location.origin;
  Object.defineProperty(window.navigator, 'serviceWorker', {
    configurable: true,
    value: {
      controller: controlled ? { scriptURL: `${origin}${scope}sw.js` } : null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    }
  });
}

beforeEach(() => {
  window.localStorage.clear();
  stubFetch();
  stubWorker(true);
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete (window.navigator as unknown as { serviceWorker?: unknown }).serviceWorker;
  window.localStorage.clear();
});

describe('offline publication', () => {
  it('rejects a body whose size does not match the manifest and deletes only its own pack', async () => {
    const storage = installFakeCaches();
    stubFetch(() => new Response('abcd'));

    await expect(downloadAcademy(manifest())).rejects.toMatchObject({
      name: 'OfflineError',
      code: 'incomplete',
      message: 'یکی از فایل‌های آکادمی کامل دریافت نشد.'
    });

    expect(storage.caches.size).toBe(0);
    expect(window.localStorage.getItem(RECORDS_KEY)).toBeNull();
  });

  it('rejects a same-length body with a different digest', async () => {
    installFakeCaches();
    stubFetch(() => new Response('abd'));
    await expect(downloadAcademy(manifest())).rejects.toMatchObject({
      code: 'incomplete',
      message: 'یکی از فایل‌های آکادمی با نسخهٔ منتشرشده هم‌خوان نیست.'
    });
  });

  it('publishes a verified pointer after a matching download', async () => {
    const storage = installFakeCaches();
    const progress = vi.fn();

    const record = await downloadAcademy(manifest(), { onProgress: progress });

    expect(isPackCache(record.cacheName)).toBe(true);
    expect(record.academySlug).toBe('logos');
    expect(record.contentHash).toBe('test-hash');
    expect(record.totalBytes).toBe(3);
    expect(progress).toHaveBeenCalledWith(1, 1, 3);

    const pointerCache = storage.caches.get(POINTER_CACHE_NAME);
    expect(pointerCache).toBeDefined();
    const pointerResponse = await pointerCache!.match(
      pointerUrlFor(`${window.location.origin}/`, 'logos')
    );
    expect(pointerResponse).toBeDefined();
    const pointer = parsePointer(await pointerResponse!.json());
    expect(pointer.cacheName).toBe(record.cacheName);

    const stored = JSON.parse(window.localStorage.getItem(RECORDS_KEY) ?? '{}') as Record<
      string,
      { cacheName: string; contentHash: string }
    >;
    expect(stored.logos).toMatchObject({ cacheName: record.cacheName, contentHash: 'test-hash' });

    const state = await storedDownloadState('logos', '/');
    expect(state.status).toBe('ready');
  });

  it('publishes only the winner of a same-version race and keeps a prior complete pack', async () => {
    const storage = installFakeCaches();
    // First complete download.
    await downloadAcademy(manifest());
    const oldRecord = JSON.parse(window.localStorage.getItem(RECORDS_KEY)!) as Record<
      string,
      { cacheName: string }
    >;

    // Two new attempts for the same manifest: one aborts after its only file,
    // the other completes. The aborted attempt must not delete the winner.
    const second = manifest({ files: [row('file.txt', 'abc'), row('other.txt', 'xyz')] });
    const gate: { release: () => void } = { release: () => undefined };
    const winnerDone = new Promise<void>((resolve) => {
      gate.release = resolve;
    });
    let fetchCall = 0;
    stubFetch(async (url) => {
      fetchCall += 1;
      // The first attempt's second file waits until the second attempt has
      // published, so the abort provably happens after a winning promotion.
      if (fetchCall === 2) await winnerDone;
      return bodyFor(url.toString());
    });

    const controller = new AbortController();
    const aborted = downloadAcademy(second, {
      signal: controller.signal,
      onProgress: (done) => {
        if (done === 2) controller.abort();
      }
    });
    await Promise.resolve();
    await Promise.resolve();
    const winner = downloadAcademy(second);
    const winnerRecord = await winner;
    gate.release();
    await expect(aborted).rejects.toMatchObject({ code: 'aborted' });

    const pointerCache = storage.caches.get(POINTER_CACHE_NAME);
    const pointer = parsePointer(
      await (await pointerCache!.match(
        pointerUrlFor(`${window.location.origin}/`, 'logos')
      ))!.json()
    );
    expect(pointer.cacheName).toBe(winnerRecord.cacheName);
    // Exactly one pack survives for this academy; the loser's cache is gone.
    const packs = [...storage.caches.keys()].filter((name) => isPackCache(name));
    expect(packs).toEqual([winnerRecord.cacheName]);
    expect(storage.caches.has(oldRecord.logos!.cacheName)).toBe(false);
  });

  it('treats an aborted download during verification as aborted and keeps the previous pack', async () => {
    const storage = installFakeCaches();
    await downloadAcademy(manifest());
    const previous = parsePointer(
      await (await storage.caches
        .get(POINTER_CACHE_NAME)!
        .match(pointerUrlFor(`${window.location.origin}/`, 'logos')))!.json()
    );

    const controller = new AbortController();
    const next = manifest({ contentHash: 'next-hash', files: [row('file.txt', 'abcd')] });
    stubFetch(() => new Response('abcd'));
    await expect(
      downloadAcademy(next, {
        signal: controller.signal,
        onProgress: () => controller.abort()
      })
    ).rejects.toMatchObject({ code: 'aborted' });

    const current = parsePointer(
      await (await storage.caches
        .get(POINTER_CACHE_NAME)!
        .match(pointerUrlFor(`${window.location.origin}/`, 'logos')))!.json()
    );
    expect(current.cacheName).toBe(previous.cacheName);
    expect((await downloadStatus(manifest())).status).toBe('ready');
  });

  it('deleting one academy never removes the other pack or records', async () => {
    const storage = installFakeCaches();
    await downloadAcademy(manifest());
    await downloadAcademy(
      manifest({
        academyId: 'midas',
        academySlug: 'midas',
        contentHash: 'midas-hash',
        files: [row('midas.txt')]
      })
    );
    expect([...storage.caches.keys()].filter(isPackCache)).toHaveLength(2);

    await deleteAcademyDownload('logos', '/');

    const packs = [...storage.caches.keys()].filter(isPackCache);
    expect(packs).toHaveLength(1);
    expect(packs[0]).toContain('midas');
    expect((await storedDownloadState('logos', '/')).status).toBe('absent');
    expect((await storedDownloadState('midas', '/')).status).toBe('ready');
    const records = JSON.parse(window.localStorage.getItem(RECORDS_KEY)!) as Record<
      string,
      unknown
    >;
    expect(Object.keys(records)).toEqual(['midas']);
  });

  it('reports stale, corrupt, and evicted packs without deleting a transient error', async () => {
    const storage = installFakeCaches();
    await downloadAcademy(manifest());
    expect((await downloadStatus(manifest())).status).toBe('ready');
    expect((await downloadStatus(manifest({ contentHash: 'new-hash' }))).status).toBe('stale');

    // One missing file means the pack is corrupt, and the pointer is retained
    // so the UI can explain and re-download instead of silently forgetting it.
    const packKey = [...storage.caches.keys()].find((key) => isPackCache(key))!;
    storage.caches.get(packKey)!.entries.clear();
    expect((await downloadStatus(manifest())).status).toBe('corrupt');
    expect((await storedDownloadState('logos', '/')).status).toBe('corrupt');

    // A missing cache is evicted.
    for (const key of [...storage.caches.keys()]) {
      if (isPackCache(key)) storage.caches.delete(key);
    }
    expect((await storedDownloadState('logos', '/')).status).toBe('evicted');
  });

  it('reports an unknown state instead of ready when the cache API fails', async () => {
    const storage = installFakeCaches();
    await downloadAcademy(manifest());
    storage.has = async () => {
      throw new Error('simulated cache read failure');
    };
    const state = await storedDownloadState('logos', '/');
    expect(state.status).toBe('unknown');
    const readiness = await listOfflineReadiness('logos', { base: '/' });
    expect(readiness.canServeOffline).toBe(false);
    // The pointer and pack are retained for a later retry.
    expect(storage.caches.has(POINTER_CACHE_NAME)).toBe(true);
    expect([...storage.caches.keys()].some((name) => isPackCache(name))).toBe(true);
  });

  it('requires a controlling worker before offline readiness is claimed', async () => {
    installFakeCaches();
    await downloadAcademy(manifest());
    const uncontrolled = await listOfflineReadiness('logos', { base: '/' });
    expect(uncontrolled.status).toBe('ready');
    expect(uncontrolled.worker).toBe('controlled');
    expect(uncontrolled.canServeOffline).toBe(true);

    stubWorker(false);
    const blocked = await listOfflineReadiness('logos', { base: '/' });
    expect(blocked.status).toBe('ready');
    expect(blocked.worker).toBe('uncontrolled');
    expect(blocked.canServeOffline).toBe(false);
  });
});

describe('offline protocol', () => {
  const valid = {
    ...manifest(),
    files: [row('file.txt'), row('logos/index.html', 'hello')],
    totalBytes: 8
  };

  it('reads a complete manifest and rejects malformed or escaping rows', () => {
    expect(parseManifest(valid, 'logos')).toMatchObject({ academySlug: 'logos', totalBytes: 8 });
    expect(() => parseManifest(valid, 'beta')).toThrow(OfflineError);
    expect(
      parseManifest({ ...valid, files: [row('file.txt')], totalBytes: 8 }, 'logos').totalBytes
    ).toBe(3);
    expect(parseManifest({ ...valid, totalBytes: 99 }, 'logos').totalBytes).toBe(8);
    expect(() =>
      parseManifest(
        { ...valid, files: [{ url: 'https://example.com/file', bytes: 1, sha256: digest('a') }] },
        'logos'
      )
    ).toThrow(OfflineError);
    expect(() =>
      parseManifest(
        {
          ...valid,
          base: '/athena/',
          files: [{ url: '/x', bytes: 1, sha256: digest('a') }]
        },
        'logos'
      )
    ).toThrow(OfflineError);
    expect(() =>
      parseManifest(
        {
          ...valid,
          base: '/athena/',
          files: [{ url: '../escape.txt', bytes: 1, sha256: digest('a') }]
        },
        'logos'
      )
    ).toThrow(OfflineError);
    expect(() =>
      parseManifest(
        { ...valid, files: [{ url: 'file.txt', bytes: 1.5, sha256: digest('a') }] },
        'logos'
      )
    ).toThrow(OfflineError);
    expect(() =>
      parseManifest(
        { ...valid, files: [{ url: 'file.txt', bytes: 1, sha256: 'not-a-digest' }] },
        'logos'
      )
    ).toThrow(OfflineError);
    // Duplicate canonical URLs are rejected.
    expect(() =>
      parseManifest({ ...valid, files: [row('file.txt'), row('./file.txt')] }, 'logos')
    ).toThrow(OfflineError);
    expect(() => parseManifest({ ...valid, formatVersion: 1 }, 'logos')).toThrow(OfflineError);
  });

  it('owns cache names, cache membership, and the download marker', () => {
    expect(packCacheName('logos', 'abc', 123)).toBe('athena-pack-logos-123-abc');
    expect(isPackCache(packCacheName('logos', 'abc', 123))).toBe(true);
    expect(isContentCache('athena-content-old:logos')).toBe(true);
    expect(isDownloadRequest('https://example.com/file.txt?athena-download=1')).toBe(true);
    expect(isDownloadRequest('https://example.com/file.txt')).toBe(false);
  });
});
