/// <reference lib="webworker" />
import {
  cleanupOutdatedCaches,
  matchPrecache,
  precacheAndRoute
} from '@vite-pwa/workbox-swkit/precaching';
import { clientsClaim } from '@vite-pwa/workbox-swkit/core';
import {
  POINTER_CACHE_NAME,
  defaultPointerUrlFor,
  isDownloadRequest,
  parsePointer,
  pointerUrlFor,
  type OfflinePointer
} from './engine/offline/protocol.ts';

/**
 * Athena's service worker intentionally precaches only the application shell.
 * Academy content is downloaded explicitly and published through a verified
 * pointer: the worker never enumerates caches, so a partial download can never
 * be served and two downloads cannot delete each other's active version.
 */

const sw = self as unknown as ServiceWorkerGlobalScope;

sw.addEventListener('message', (event) => {
  const data = event.data as { type?: string } | null;
  if (data?.type === 'SKIP_WAITING') {
    void sw.skipWaiting();
  }
});

// @ts-expect-error Workbox injects the revisioned manifest at build time.
precacheAndRoute(self.__WB_MANIFEST);
// Both helpers register their own `activate` listeners, so they must be called
// at module scope: listeners added during dispatch would miss the current
// event. A waiting worker stays intentional until the page asks to update.
cleanupOutdatedCaches();
clientsClaim();

sw.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== sw.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;
  // Explicit downloads must always reach the network. A normal fetch from a
  // published pack would re-save the previous version under the new download.
  if (isDownloadRequest(url)) {
    event.respondWith(fetch(request));
    return;
  }
  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request));
    return;
  }
  event.respondWith(handleAsset(request));
});

const NETWORK_TIMEOUT_MS = 4000;

function basePath(): string {
  return new URL(sw.registration.scope).pathname;
}

function academyFromPath(pathname: string): string | undefined {
  const base = basePath();
  if (!pathname.startsWith(base)) return undefined;
  const rest = pathname.slice(base.length);
  const segment = rest.split('/')[0];
  return segment && !segment.startsWith('_') && segment !== 'data' ? segment : undefined;
}

function refererAcademy(request: Request): string | undefined {
  const referer = request.referrer;
  if (!referer) return undefined;
  try {
    return academyFromPath(new URL(referer).pathname);
  } catch {
    return undefined;
  }
}

/**
 * Reads the committed pointer for one academy from the dedicated pointer
 * cache. Only a published pointer can make a pack servable.
 */
async function readPointer(academySlug: string): Promise<OfflinePointer | undefined> {
  try {
    const cache = await caches.open(POINTER_CACHE_NAME);
    const response = await cache.match(pointerUrlFor(sw.registration.scope, academySlug));
    if (!response) return undefined;
    return parsePointer(await response.json());
  } catch {
    return undefined;
  }
}

async function readDefaultPointer(): Promise<OfflinePointer | undefined> {
  try {
    const cache = await caches.open(POINTER_CACHE_NAME);
    const response = await cache.match(defaultPointerUrlFor(sw.registration.scope));
    if (!response) return undefined;
    const body = (await response.json()) as { academySlug?: unknown };
    if (typeof body.academySlug !== 'string') return undefined;
    return readPointer(body.academySlug);
  } catch {
    return undefined;
  }
}

async function matchInPointerPack(
  request: Request,
  slug: string | undefined
): Promise<Response | undefined> {
  const pointer = slug ? await readPointer(slug) : await readDefaultPointer();
  if (!pointer) return undefined;
  try {
    // Opening a missing cache would create an empty one and turn a genuinely
    // evicted pack into a confusing "corrupt" state. Never create it here.
    if (!(await caches.has(pointer.cacheName))) return undefined;
    const cache = await caches.open(pointer.cacheName);
    const response = await cache.match(request, { ignoreSearch: true });
    return response ?? undefined;
  } catch {
    return undefined;
  }
}

async function handleNavigation(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const slug = academyFromPath(url.pathname);
  // Any HTTP response — including 404 and 5xx — belongs to the network and is
  // returned untouched. Only a rejection or a network timeout falls back to
  // downloaded content or the offline page.
  const network = await fetchWithTimeout(request);
  if (network) return network;
  const exact = await matchInPointerPack(request, slug);
  if (exact) return exact;

  const withoutQuery = new Request(`${url.origin}${url.pathname}`, { headers: request.headers });
  const cached = await matchInPointerPack(withoutQuery, slug);
  if (cached) return cached;

  try {
    const offline = await matchPrecache(new URL('offline/', sw.registration.scope).href);
    if (offline) return offline;
  } catch {
    /* Fall through to the inline fallback. */
  }

  const scope = sw.registration.scope;
  return new Response(
    `<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>آفلاین · آتنا</title><body style="font-family:system-ui,sans-serif;background:#f7f6f2;color:#1a1c21;padding:2rem;line-height:1.9"><h1 style="font-size:1.3rem">این صفحه آفلاین در دسترس نیست.</h1><p>اتصال را بررسی کن یا به بخش دانلودشدهٔ آکادمی برگرد.</p><p><a href="${scope}" style="color:#3d3ab8">بازگشت به آتنا</a></p></body></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

async function fetchWithTimeout(request: Request): Promise<Response | undefined> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NETWORK_TIMEOUT_MS);
  try {
    return await fetch(request, { signal: controller.signal });
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

function isMutableData(pathname: string): boolean {
  const base = basePath();
  if (!pathname.startsWith(base)) return false;
  const rest = pathname.slice(base.length);
  return rest.startsWith('data/') || rest.startsWith('pagefind/');
}

async function handleAsset(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (isMutableData(url.pathname)) {
    // Release data and the search index are mutable under stable URLs. A
    // current online page must not read an older pack's copy, so these are
    // network-first with a bounded fallback to the pointer-selected pack. The
    // pack itself is never rewritten: its HTML, data and index stay one
    // internally compatible release.
    const network = await fetchWithTimeout(request);
    if (network) return network;
    const fallback = await matchInPointerPack(request, refererAcademy(request));
    if (fallback) return fallback;
    return new Response('', { status: 504, statusText: 'Offline' });
  }

  const cachedAsset = await matchInPointerPack(request, refererAcademy(request));
  if (cachedAsset) return cachedAsset;
  try {
    return await fetch(request);
  } catch {
    return new Response('', { status: 504, statusText: 'Offline' });
  }
}
