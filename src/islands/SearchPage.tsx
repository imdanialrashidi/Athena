import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../components/ui/Icon';
import { fa } from '../lib/format';
import { exerciseTypeLabels, evidenceTypeLabels } from '../lib/labels';
import { academyUrl, stripBase, withBase } from '../lib/url';
import {
  classifySearchQuery,
  matchCatalogEntries,
  mergeSearchResults,
  type CatalogLookupEntry
} from '../lib/search';

interface AcademyOption {
  id: string;
  slug: string;
  name: string;
}

interface Props {
  academyId: string;
  academySlug: string;
  academyName: string;
  academies: AcademyOption[];
}

interface Result {
  url: string;
  title: string;
  excerpt: string;
  academyName: string;
  kind: string;
  /** Offline only: the destination academy has no verified downloaded pack. */
  offlineUnavailable?: boolean;
}

type Source = 'pagefind' | 'catalog' | 'mixed' | 'none';
type Status = 'idle' | 'short' | 'loading' | 'done' | 'error';
type CatalogEntry = CatalogLookupEntry & {
  type: string;
  academyName: string;
};

interface PagefindModule {
  search: (query: string) => Promise<{
    results: Array<{
      data: () => Promise<{
        url: string;
        excerpt?: string;
        plain_excerpt?: string;
        meta?: { title?: string };
      }>;
    }>;
  }>;
  options: (options: { bundlePath: string }) => Promise<void> | void;
  init: () => Promise<void> | void;
}

const TYPE_LABELS: Record<string, string> = {
  concept: 'مفهوم',
  evidence: 'منبع',
  playbook: 'تاکتیک',
  comparison: 'مقایسه',
  path: 'مسیر',
  scenario: 'سناریو',
  challenge: 'چالش',
  dossier: 'پروندهٔ مناظره',
  category: 'دسته'
};

const SHORT_QUERY_MESSAGE = 'برای جست‌وجو دست‌کم دو نویسه لازم است.';

function toSiteUrl(value: string): string {
  try {
    const url = new URL(value, window.location.origin);
    return `${withBase(stripBase(url.pathname))}${url.search}${url.hash}`;
  } catch {
    return value;
  }
}

function academySlugFromUrl(value: string): string {
  const path = pathWithoutBase(value);
  return path.split('/').filter(Boolean)[0] ?? '';
}

function pathWithoutBase(value: string): string {
  try {
    const url = new URL(value, window.location.origin);
    return stripBase(url.pathname);
  } catch {
    return value;
  }
}

export default function SearchPage({ academyId, academySlug, academyName, academies }: Props) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<'current' | 'all'>('current');
  const [results, setResults] = useState<Result[]>([]);
  const [source, setSource] = useState<Source>('none');
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState('');
  const [pagefindState, setPagefindState] = useState<'idle' | 'loading' | 'ready' | 'failed'>(
    'idle'
  );
  const pagefindRef = useRef<PagefindModule | null>(null);
  const pagefindPromise = useRef<Promise<PagefindModule | null> | null>(null);
  const catalogCache = useRef(new Map<string, CatalogEntry[]>());
  const inputRef = useRef<HTMLInputElement | null>(null);
  const requestId = useRef(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q') ?? '';
    const initialScope = params.get('scope') === 'all' ? 'all' : 'current';
    setQuery(q);
    setScope(initialScope);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (query) params.set('q', query);
    else params.delete('q');
    if (scope === 'all') params.set('scope', 'all');
    else params.delete('scope');
    const next = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
    window.history.replaceState(null, '', next);
  }, [query, scope]);

  async function ensurePagefind(): Promise<PagefindModule | null> {
    if (pagefindRef.current) return pagefindRef.current;
    if (pagefindPromise.current) return pagefindPromise.current;
    setPagefindState('loading');
    pagefindPromise.current = (async () => {
      try {
        const module = (await import(
          /* @vite-ignore */ withBase('pagefind/pagefind.js')
        )) as unknown as PagefindModule;
        await module.options({ bundlePath: withBase('pagefind/') });
        await module.init();
        pagefindRef.current = module;
        setPagefindState('ready');
        return module;
      } catch {
        setPagefindState('failed');
        return null;
      }
    })();
    return pagefindPromise.current;
  }

  async function loadCatalog(): Promise<CatalogEntry[]> {
    // The default scope only needs this academy's shard; the global catalog is
    // fetched only when the user explicitly chooses all academies.
    const url = scope === 'current' ? `data/${academySlug}/catalog.json` : 'data/catalog.json';
    const cached = catalogCache.current.get(url);
    if (cached) return cached;
    const response = await fetch(withBase(url));
    if (!response.ok) throw new Error('catalog unavailable');
    const data = (await response.json()) as { entries: CatalogEntry[] };
    catalogCache.current.set(url, data.entries);
    return data.entries;
  }

  function clearResults(nextStatus: Status, nextMessage = ''): void {
    setResults([]);
    setSource('none');
    setStatus(nextStatus);
    setMessage(nextMessage);
  }

  async function runSearch(rawQuery = query) {
    const classification = classifySearchQuery(rawQuery);
    const id = ++requestId.current;
    if (classification.kind !== 'search') {
      clearResults(
        classification.kind === 'short' ? 'short' : 'idle',
        classification.kind === 'short' ? SHORT_QUERY_MESSAGE : ''
      );
      return;
    }

    setStatus('loading');
    setResults([]);
    setSource('none');
    setMessage('');

    const pagefind = await ensurePagefind();
    if (requestId.current !== id) return;

    const fullText: Result[] = [];
    let fullTextFailed = pagefind === null;
    if (pagefind) {
      try {
        const search = await pagefind.search(classification.value);
        // Filter by scope while walking the ranked results. Nothing is cut at
        // a global 200-hit window, so a scoped hit below the former cutoff is
        // still reached; fragments are hydrated only until the display cap.
        for (const hit of search.results) {
          if (requestId.current !== id) return;
          const data = await hit.data();
          if (requestId.current !== id) return;
          const path = pathWithoutBase(data.url);
          if (scope === 'current' && !path.startsWith(`/${academySlug}/`)) continue;
          const slug = path.split('/').filter(Boolean)[0] ?? '';
          const academy = academies.find((candidate) => candidate.slug === slug);
          fullText.push({
            url: toSiteUrl(data.url),
            title: data.meta?.title ?? 'بدون عنوان',
            excerpt: data.plain_excerpt ?? '',
            academyName: academy?.name ?? '',
            kind: ''
          });
          if (fullText.length >= 24) break;
        }
      } catch {
        fullTextFailed = true;
      }
    }
    if (requestId.current !== id) return;

    let catalogMatches: Result[] = [];
    let catalogFailed = false;
    try {
      const catalog = await loadCatalog();
      if (requestId.current !== id) return;
      catalogMatches = matchCatalogEntries(catalog, classification.normalized, {
        academyId: scope === 'current' ? academyId : undefined
      }).map((entry) => ({
        url: toSiteUrl(entry.url),
        title: entry.title,
        excerpt: entry.summary ?? '',
        academyName: entry.academyName,
        kind:
          TYPE_LABELS[entry.type] ??
          evidenceTypeLabels[entry.type as keyof typeof evidenceTypeLabels] ??
          exerciseTypeLabels[entry.type as keyof typeof exerciseTypeLabels] ??
          ''
      }));
    } catch {
      catalogFailed = true;
    }
    if (requestId.current !== id) return;

    if (fullText.length === 0 && catalogMatches.length === 0 && fullTextFailed && catalogFailed) {
      setResults([]);
      setSource('none');
      setStatus('error');
      setMessage('جست‌وجو در دسترس نیست. اگر آفلاین هستی، آکادمی را کامل دانلود کن.');
      return;
    }

    const merged = mergeSearchResults(fullText, catalogMatches, 24);
    let items = merged.items;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      // Offline cross-academy results are explicit: a destination the user has
      // not downloaded is marked instead of opening a dead route.
      const { loadDownloadRecords } = await import('../engine/offline/manifest');
      const downloaded = new Set(Object.keys(loadDownloadRecords()));
      items = items.map((item) => ({
        ...item,
        offlineUnavailable: !downloaded.has(academySlugFromUrl(item.url))
      }));
    }
    setResults(items);
    setSource(
      fullText.length === 0
        ? catalogMatches.length > 0
          ? 'catalog'
          : 'none'
        : merged.addedFallback
          ? 'mixed'
          : 'pagefind'
    );
    setStatus('done');
    setMessage(
      fullTextFailed
        ? 'جست‌وجوی تمام‌متن در دسترس نیست؛ نتایج بر اساس عنوان، معادل‌ها و خلاصهٔ کاتالوگ محلی است.'
        : fullText.length === 0
          ? 'در ایندکس تمام‌متن نتیجهٔ منطبقی برای این محدوده نبود؛ نتایج بر اساس عنوان، معادل‌ها و خلاصهٔ کاتالوگ محلی است.'
          : merged.addedFallback
            ? 'نتایج تمام‌متن با معادل‌های عنوان و کاتالوگ ترکیب شد.'
            : ''
    );
  }

  useEffect(() => {
    const classification = classifySearchQuery(query);
    // Every query or scope change invalidates the in-flight request at once;
    // stale results and a stale spinner can never describe the new text.
    requestId.current += 1;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (classification.kind !== 'search') {
      clearResults(
        classification.kind === 'short' ? 'short' : 'idle',
        classification.kind === 'short' ? SHORT_QUERY_MESSAGE : ''
      );
      return;
    }
    clearResults('loading');
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      void runSearch(query);
    }, 350);
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
    // `runSearch` and the state setters are stable for this component's life.
  }, [query, scope]);

  function onSubmit(event: Event) {
    event.preventDefault();
    if (classifySearchQuery(query).kind !== 'search') {
      clearResults('short', SHORT_QUERY_MESSAGE);
      return;
    }
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    requestId.current += 1;
    void runSearch();
  }

  const announcement =
    status === 'loading'
      ? 'در حال جست‌وجو…'
      : status === 'short'
        ? message
        : status === 'done'
          ? `${fa(results.length)} نتیجه`
          : status === 'error'
            ? message
            : '';
  const sourceLabel =
    source === 'mixed'
      ? 'ترکیب تمام‌متن و کاتالوگ'
      : source === 'pagefind'
        ? 'جست‌وجوی تمام‌متن'
        : source === 'catalog'
          ? 'کاتالوگ محلی'
          : pagefindState === 'ready'
            ? 'ایندکس تمام‌متن'
            : pagefindState === 'failed'
              ? 'کاتالوگ محلی'
              : 'جست‌وجوی ترکیبی';
  const canSubmit = classifySearchQuery(query).kind === 'search';

  return (
    <div class="search-page">
      <p class="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      <form class="search-form" role="search" onSubmit={onSubmit}>
        <label class="sr-only" for="search-input">
          عبارت جست‌وجو
        </label>
        <div class="search-input-wrap">
          <Icon name="search" size={20} />
          <input
            id="search-input"
            ref={inputRef}
            type="search"
            value={query}
            autocomplete="off"
            placeholder="مفهوم، منبع، تاکتیک، پرونده یا نام انگلیسی…"
            aria-describedby="search-help"
            onInput={(event) => setQuery((event.target as HTMLInputElement).value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                requestId.current += 1;
                setQuery('');
                clearResults('idle');
              }
            }}
          />
          <button type="submit" class="btn btn-primary btn-sm" disabled={!canSubmit}>
            جست‌وجو
          </button>
        </div>
        <p id="search-help" class="sr-only">
          حداقل دو نویسه لازم است. تغییر هر عبارت، نتایج قبلی را کنار می‌گذارد.
        </p>
        <div class="search-scope" role="group" aria-label="محدودهٔ جست‌وجو">
          {academies.length > 1 ? (
            <>
              <button
                type="button"
                class="chip"
                aria-pressed={scope === 'current'}
                onClick={() => {
                  setScope('current');
                }}
              >
                {academyName}
              </button>
              <button
                type="button"
                class="chip"
                aria-pressed={scope === 'all'}
                onClick={() => {
                  setScope('all');
                }}
              >
                همهٔ آکادمی‌ها
              </button>
            </>
          ) : (
            <span class="search-scope-label">{academyName}</span>
          )}
          <span class="search-source">{sourceLabel}</span>
        </div>
      </form>

      {status === 'idle' && (
        <div class="search-idle">
          <p class="eyebrow">جست‌وجوی استاتیک</p>
          <h2>در کتابخانه دنبال چه می‌گردی؟</h2>
          <p>
            جست‌وجو در عنوان، اصطلاح انگلیسی، ادعا و نام منابع انجام می‌شود. تفاوت حروف عربی و فارسی
            مانند «ي / ی» و «ك / ک» و نیم‌فاصله نادیده گرفته می‌شود.
          </p>
          <div class="search-suggestions">
            {['استدلال', 'اعتراض', 'منبع', 'تصمیم'].map((suggestion) => (
              <button
                type="button"
                class="chip"
                onClick={() => {
                  setQuery(suggestion);
                }}
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
      )}

      {status === 'short' && (
        <div class="search-short">
          <Icon name="info" size={16} />
          <p>{message}</p>
        </div>
      )}

      {status === 'loading' && (
        <div class="search-loading" aria-busy="true">
          <span class="spinner" aria-hidden="true"></span>
          <span>در حال جست‌وجو…</span>
        </div>
      )}

      {status === 'error' && (
        <div class="empty-state">
          <span class="empty-icon">
            <Icon name="alert" size={18} />
          </span>
          <h2>جست‌وجو انجام نشد.</h2>
          <p>{message}</p>
          <button type="button" class="btn btn-secondary btn-sm" onClick={() => runSearch()}>
            تلاش دوباره
          </button>
        </div>
      )}

      {status === 'done' && (
        <section class="search-results" aria-labelledby="results-title">
          <div class="results-head">
            <h2 id="results-title">
              {results.length > 0 ? `${fa(results.length)} نتیجه` : 'نتیجه‌ای پیدا نشد'}
            </h2>
            <span class="search-source">{sourceLabel}</span>
          </div>
          {message && <p class="search-message">{message}</p>}
          {results.length === 0 ? (
            <div class="empty-state">
              <span class="empty-icon">
                <Icon name="search" size={18} />
              </span>
              <h2>با این عبارت چیزی نیست.</h2>
              <p>
                املا یا اصطلاح انگلیسی را امتحان کن، دامنه را روی «همهٔ آکادمی‌ها» بگذار، یا از فهرست
                کتابخانه شروع کن.
              </p>
              <div class="search-empty-actions">
                <button type="button" class="btn btn-secondary btn-sm" onClick={() => setQuery('')}>
                  پاک کردن عبارت
                </button>
                <a class="btn btn-ghost btn-sm" href={academyUrl(academySlug, 'learn')}>
                  رفتن به کتابخانه
                </a>
              </div>
            </div>
          ) : (
            <ul class="results-list">
              {results.map((result) => (
                <li>
                  <a href={result.url}>
                    <span class="result-title">{result.title}</span>
                    {result.excerpt && <span class="result-excerpt">{result.excerpt}</span>}
                    <span class="result-meta">
                      {scope === 'all' && result.academyName && <span>{result.academyName}</span>}
                      {result.kind && <span>{result.kind}</span>}
                      {result.offlineUnavailable && <span class="badge">آفلاین در دسترس نیست</span>}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
