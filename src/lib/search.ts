import { normalizeFa } from './normalize.ts';

export type QueryClass = 'empty' | 'short' | 'search';

export interface ClassifiedQuery {
  kind: QueryClass;
  /** Trimmed original, used for Pagefind (which handles its own stemming). */
  value: string;
  /** Normalized lookup key for the local catalog. */
  normalized: string;
}

const MIN_LOOKUP_CHARACTERS = 2;

/**
 * One policy for 0, 1 and 2+ normalized characters. A one-character query is
 * never sent to the index; the UI explains the minimum instead of spinning.
 */
export function classifySearchQuery(raw: string): ClassifiedQuery {
  const value = raw.trim();
  const normalized = normalizeFa(value);
  const letters = normalized.replace(/\s+/g, '');
  if (letters.length === 0) return { kind: 'empty', value, normalized };
  if (letters.length < MIN_LOOKUP_CHARACTERS) return { kind: 'short', value, normalized };
  return { kind: 'search', value, normalized };
}

export interface SearchCandidate {
  url: string;
  title: string;
  excerpt?: string;
  academyId?: string;
  academyName?: string;
  kind?: string;
}

function resultKey(url: string): string {
  try {
    const parsed = new URL(url, 'https://athena.invalid');
    const path = decodeURIComponent(parsed.pathname).replace(/\/+$/, '') || '/';
    return `${path}${parsed.search}`;
  } catch {
    return url;
  }
}

/**
 * Merges ranked full-text hits with normalized title/alias matches. The
 * full-text order wins; catalog-only results are appended once, then the list
 * is truncated to what the UI displays.
 */
export function mergeSearchResults<T extends SearchCandidate>(
  primary: T[],
  fallback: T[],
  limit = 24
): { items: T[]; addedFallback: boolean } {
  const seen = new Set<string>();
  const items: T[] = [];
  let addedFallback = false;
  for (const item of primary) {
    const key = resultKey(item.url);
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(item);
    if (items.length >= limit) return { items, addedFallback };
  }
  for (const item of fallback) {
    const key = resultKey(item.url);
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(item);
    addedFallback = true;
    if (items.length >= limit) break;
  }
  return { items, addedFallback };
}

export interface CatalogLookupEntry {
  academyId: string;
  title: string;
  titleEn?: string;
  summary?: string;
  aliases?: string[];
  url: string;
}

/** Pure local-catalog matcher: normalized text across title, alias and summary. */
export function matchCatalogEntries<T extends CatalogLookupEntry>(
  entries: T[],
  normalizedQuery: string,
  options: { academyId?: string; limit?: number } = {}
): T[] {
  if (!normalizedQuery) return [];
  const limit = options.limit ?? 24;
  const matches: T[] = [];
  for (const entry of entries) {
    if (options.academyId && entry.academyId !== options.academyId) continue;
    const haystack = normalizeFa(
      [entry.title, entry.titleEn ?? '', entry.summary ?? '', ...(entry.aliases ?? [])].join(' ')
    );
    if (!haystack.includes(normalizedQuery)) continue;
    matches.push(entry);
    if (matches.length >= limit) break;
  }
  return matches;
}
