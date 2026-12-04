import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../components/ui/Icon';
import { normalizeFa } from '../lib/normalize';
import { fa } from '../lib/format';
import { exerciseTypeLabels, evidenceTypeLabels } from '../lib/labels';
import { academyUrl, stripBase, withBase } from '../lib/url';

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
}

type Source = 'pagefind' | 'catalog' | 'none';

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

function toSiteUrl(value: string): string {
  try {
    const url = new URL(value, window.location.origin);
    return `${withBase(stripBase(url.pathname))}${url.search}${url.hash}`;
  } catch {
    return value;
  }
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
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [pagefindReady, setPagefindReady] = useState(false);
  const pagefindRef = useRef<{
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
  } | null>(null);
  const catalogRef = useRef<Array<{
    academyId: string;
    academyName: string;
    type: string;
    title: string;
    titleEn?: string;
    summary?: string;
    url: string;
    aliases?: string[];
  }> | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const requestId = useRef(0);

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

  async function ensurePagefind() {
    if (pagefindRef.current) return pagefindRef.current;
    try {
      const module = (await import(
        /* @vite-ignore */ withBase('pagefind/pagefind.js')
      )) as unknown as {
        search: (q: string) => Promise<{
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
      };
      await module.options({ bundlePath: withBase('pagefind/') });
      await module.init();
      pagefindRef.current = module;
      setPagefindReady(true);
      return module;
    } catch {
      return null;
    }
  }

  async function loadCatalog() {
    if (catalogRef.current) return catalogRef.current;
    const response = await fetch(withBase('data/catalog.json'));
    if (!response.ok) throw new Error('catalog unavailable');
    const data = (await response.json()) as {
      entries: Array<{
        academyId: string;
        academyName: string;
        type: string;
        title: string;
        titleEn?: string;
        summary?: string;
        url: string;
        aliases?: string[];
      }>;
    };
    catalogRef.current = data.entries;
    return data.entries;
  }

  async function runSearch(rawQuery = query) {
    const id = ++requestId.current;
    const trimmed = rawQuery.trim();
    if (!trimmed) {
      setResults([]);
      setStatus('idle');
      setMessage('');
      return;
    }
    setStatus('loading');
    setMessage('');
    const pagefind = await ensurePagefind();
    if (requestId.current !== id) return;
    if (pagefind) {
      try {
        const search = await pagefind.search(trimmed);
        if (requestId.current !== id) return;
        const data = await Promise.all(search.results.slice(0, 200).map((result) => result.data()));
        if (requestId.current !== id) return;
        const normalized = data
          .map((item) => {
            const path = pathWithoutBase(item.url);
            const slug = path.split('/').filter(Boolean)[0] ?? '';
            const academy = academies.find((candidate) => candidate.slug === slug);
            return {
              url: toSiteUrl(item.url),
              title: item.meta?.title ?? 'بدون عنوان',
              excerpt: item.plain_excerpt ?? '',
              academyName: academy?.name ?? '',
              kind: ''
            };
          })
          .filter((item) => {
            if (scope === 'current')
              return pathWithoutBase(item.url).startsWith(`/${academySlug}/`);
            return true;
          })
          .slice(0, 24);
        if (normalized.length > 0) {
          setResults(normalized);
          setSource('pagefind');
          setStatus('done');
          return;
        }
        // Pagefind can return nothing for a scope/variant query even when the
        // local normalized catalog has a relevant entry. Fall through.
      } catch {
        if (requestId.current !== id) return;
        /* Fall back to the local catalog. */
      }
    }

    try {
      const catalog = await loadCatalog();
      if (requestId.current !== id) return;
      const normalizedQuery = normalizeFa(trimmed);
      const mapped = catalog
        .filter((entry) => {
          if (scope === 'current' && entry.academyId !== academyId) return false;
          const haystack = normalizeFa(
            [entry.title, entry.titleEn ?? '', entry.summary ?? '', ...(entry.aliases ?? [])].join(
              ' '
            )
          );
          return haystack.includes(normalizedQuery);
        })
        .slice(0, 24)
        .map((entry) => ({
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
      if (requestId.current !== id) return;
      setResults(mapped);
      setSource('catalog');
      setStatus('done');
      setMessage(
        'جست‌وجوی تمام‌متن در دسترس نبود؛ نتایج بر اساس عنوان، معادل‌ها و خلاصهٔ کاتالوگ محلی است.'
      );
    } catch {
      if (requestId.current !== id) return;
      setStatus('error');
      setMessage('جست‌وجو در دسترس نیست. اگر آفلاین هستی، آکادمی را کامل دانلود کن.');
    }
  }

  useEffect(() => {
    // Any in-flight search is stale as soon as the query or scope changes.
    requestId.current += 1;
    const timer = window.setTimeout(() => {
      if (query.trim().length >= 2) void runSearch(query);
      else if (!query.trim()) {
        setResults([]);
        setStatus('idle');
        setMessage('');
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [query, scope]);

  function onSubmit(event: Event) {
    event.preventDefault();
    void runSearch();
  }

  const announcement =
    status === 'loading'
      ? 'در حال جست‌وجو…'
      : status === 'done'
        ? `${fa(results.length)} نتیجه`
        : status === 'error'
          ? message
          : '';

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
            onInput={(event) => setQuery((event.target as HTMLInputElement).value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setQuery('');
                setResults([]);
                setStatus('idle');
              }
            }}
          />
          <button type="submit" class="btn btn-primary btn-sm" disabled={status === 'loading'}>
            جست‌وجو
          </button>
        </div>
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
          <span class="search-source">{pagefindReady ? 'ایندکس تمام‌متن' : 'کاتالوگ محلی'}</span>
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
                  void runSearch(suggestion);
                }}
              >
                {suggestion}
              </button>
            ))}
          </div>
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
            <span class="search-source">
              {source === 'pagefind' ? 'جست‌وجوی تمام‌متن' : 'کاتالوگ محلی'}
            </span>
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
