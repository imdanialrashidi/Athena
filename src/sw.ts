/// <reference lib="webworker" />
import {
  cleanupOutdatedCaches,
  matchPrecache,
  precacheAndRoute
} from '@vite-pwa/workbox-swkit/precaching';
import { clientsClaim } from '@vite-pwa/workbox-swkit/core';
import { isContentCache, isDownloadRequest } from './engine/offline/protocol.ts';

/**
 * Athena's service worker intentionally precaches only the application shell.
 * Academy content is downloaded explicitly and kept in versioned content
 * caches, so a failed or partial download can never be reported as ready.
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
  // Explicit downloads must always reach the network. A normal fetch is
  // intercepted by the installed content cache first, which would re-save the
  // previous version under the new download's cache name.
  if (isDownloadRequest(url)) {
    event.respondWith(fetch(request));
    return;
  }
  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request));
    return;
  }
  if (url.pathname.endsWith('/sw.js')) return;
  event.respondWith(handleAsset(request));
});

const NAVIGATION_TIMEOUT_MS = 4000;

async function handleNavigation(request: Request): Promise<Response> {
  // Any HTTP response — including 404 and 5xx — belongs to the network and is
  // returned untouched. Only a rejection or a network timeout falls back to
  // downloaded content or the offline page.
  const network = await fetchNavigation(request);
  if (network) return network;
  const exact = await matchContentCache(request);
  if (exact) return exact;

  const url = new URL(request.url);
  const withoutQuery = new Request(`${url.origin}${url.pathname}`, { headers: request.headers });
  const cached = await matchContentCache(withoutQuery);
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

async function fetchNavigation(request: Request): Promise<Response | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), NAVIGATION_TIMEOUT_MS);
  });
  try {
    // The catch stays attached even when the timer wins, so a late network
    // rejection can never become an unhandled rejection.
    return await Promise.race([fetch(request).catch(() => undefined), timeout]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

async function handleAsset(request: Request): Promise<Response> {
  const cached = await matchContentCache(request);
  if (cached) return cached;
  try {
    return await fetch(request);
  } catch {
    return new Response('', { status: 504, statusText: 'Offline' });
  }
}

async function matchContentCache(request: Request): Promise<Response | undefined> {
  const keys = await caches.keys();
  for (const key of keys) {
    if (!isContentCache(key)) continue;
    const cache = await caches.open(key);
    const response = await cache.match(request);
    if (response) return response;
  }
  return undefined;
}
