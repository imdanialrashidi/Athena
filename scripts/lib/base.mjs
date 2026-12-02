import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

/** Normalizes a site base to either "/" or "/name" (no trailing slash). */
export function normalizeBase(value) {
  if (!value || value === '/') return '/';
  return `/${value.replace(/^\/+|\/+$/g, '')}`;
}

/**
 * Reads the base path that the built artifact was generated for.
 *
 * Offline manifests are the authoritative record: postbuild stores the base it
 * verified. Older or partial artifacts fall back to the hashed asset URL in the
 * root HTML, which is written by Astro with the configured base.
 */
export function detectBuiltBase(dist) {
  const manifestDir = path.join(dist, 'offline-manifests');
  if (existsSync(manifestDir)) {
    const manifestName = readdirSync(manifestDir)
      .filter((name) => name.endsWith('.json'))
      .sort()[0];
    if (manifestName) {
      try {
        const manifest = JSON.parse(readFileSync(path.join(manifestDir, manifestName), 'utf8'));
        if (typeof manifest.base === 'string') return normalizeBase(manifest.base);
      } catch {
        /* A malformed manifest is a verification failure; try the HTML fallback. */
      }
    }
  }

  try {
    const html = readFileSync(path.join(dist, 'index.html'), 'utf8');
    const match = html.match(/"((?:\/[^"]*)?)\/_astro\//);
    return normalizeBase(match?.[1] ?? '/');
  } catch {
    return '/';
  }
}
