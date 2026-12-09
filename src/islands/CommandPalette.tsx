import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Icon } from '../components/ui/Icon';
import { normalizeFa } from '../lib/normalize';
import { academyUrl, withBase } from '../lib/url';

type CatalogEntry = {
  academyId: string;
  academyName: string;
  type: string;
  title: string;
  titleEn?: string;
  summary?: string;
  url: string;
  aliases?: string[];
};

type Catalog = {
  entries: CatalogEntry[];
};

type AcademyOption = {
  slug: string;
  name: string;
  titleFa: string;
};

interface Props {
  currentAcademySlug?: string;
  currentAcademyName?: string;
  academies: AcademyOption[];
}

type QuickLink = { title: string; hint: string; url: string };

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

export default function CommandPalette({
  currentAcademySlug,
  currentAcademyName,
  academies
}: Props) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const catalogCache = useRef(new Map<string, Catalog>());
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<'current' | 'all'>('current');
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogError, setCatalogError] = useState(false);
  const [active, setActive] = useState(0);

  const quickLinks = useMemo<QuickLink[]>(() => {
    if (currentAcademySlug) {
      return [
        { title: 'امروز', hint: 'برنامهٔ روزانه', url: academyUrl(currentAcademySlug) },
        { title: 'کتابخانه', hint: 'همهٔ مفاهیم', url: academyUrl(currentAcademySlug, 'learn') },
        {
          title: 'مرور',
          hint: 'کارت‌های موعددار',
          url: academyUrl(currentAcademySlug, 'review')
        },
        {
          title: 'تمرین',
          hint: 'تمرین و سناریو',
          url: academyUrl(currentAcademySlug, 'practice')
        },
        {
          title: 'پیشرفت',
          hint: 'داده و یادداشت‌ها',
          url: academyUrl(currentAcademySlug, 'progress')
        },
        {
          title: 'جست‌وجوی کامل',
          hint: 'Pagefind',
          url: academyUrl(currentAcademySlug, 'search')
        }
      ];
    }
    return academies.map((academy) => ({
      title: academy.name,
      hint: academy.titleFa,
      url: academyUrl(academy.slug)
    }));
  }, [academies, currentAcademySlug]);

  const results = useMemo(() => {
    const normalized = normalizeFa(query);
    if (!normalized) return [];
    if (!catalog) return [];
    return catalog.entries
      .filter((entry) => {
        if (scope === 'current' && currentAcademySlug && entry.academyId !== currentAcademySlug) {
          return false;
        }
        const haystack = [
          entry.title,
          entry.titleEn ?? '',
          entry.summary ?? '',
          ...(entry.aliases ?? [])
        ]
          .map(normalizeFa)
          .join(' ');
        return haystack.includes(normalized);
      })
      .slice(0, 14);
  }, [catalog, currentAcademySlug, query, scope]);

  const visible = useMemo(() => {
    if (!query.trim()) {
      return quickLinks.map((link) => ({
        key: link.url,
        title: link.title,
        subtitle: link.hint,
        url: link.url,
        badge: ''
      }));
    }
    return results.map((result) => ({
      key: result.url,
      title: result.title,
      subtitle: result.titleEn || result.summary || '',
      url: result.url,
      badge:
        scope === 'all' && result.academyId !== currentAcademySlug
          ? result.academyName
          : TYPE_LABELS[result.type] || ''
    }));
  }, [currentAcademySlug, query, quickLinks, results, scope]);

  useEffect(() => {
    setActive(0);
  }, [query, scope, open]);

  useEffect(() => {
    function onOpenRequest() {
      const dialog = dialogRef.current;
      if (!dialog || dialog.open) return;
      returnFocus.current = document.activeElement as HTMLElement | null;
      dialog.showModal();
      document.documentElement.classList.add('has-dialog');
      setOpen(true);
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }

    function onKeydown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        onOpenRequest();
      }
    }

    document.addEventListener('athena:command-open', onOpenRequest as EventListener);
    document.addEventListener('keydown', onKeydown);
    return () => {
      document.removeEventListener('athena:command-open', onOpenRequest as EventListener);
      document.removeEventListener('keydown', onKeydown);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    // The default scope loads only this academy's shard; the global catalog is
    // fetched only for an explicit all-academy search.
    const url =
      scope === 'current' && currentAcademySlug
        ? `data/${currentAcademySlug}/catalog.json`
        : 'data/catalog.json';
    const cached = catalogCache.current.get(url);
    if (cached) {
      setCatalog(cached);
      setCatalogError(false);
      return;
    }
    let cancelled = false;
    setCatalog(null);
    fetch(withBase(url))
      .then((response) => {
        if (!response.ok) throw new Error('catalog unavailable');
        return response.json() as Promise<Catalog>;
      })
      .then((data) => {
        catalogCache.current.set(url, data);
        if (!cancelled) {
          setCatalog(data);
          setCatalogError(false);
        }
      })
      .catch(() => {
        if (!cancelled) setCatalogError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [currentAcademySlug, open, scope]);

  useEffect(() => {
    if (!open) return;
    const list = listRef.current;
    const activeNode = list?.querySelector<HTMLElement>('[data-active="true"]');
    activeNode?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  function close() {
    dialogRef.current?.close();
  }

  function navigate(link: string) {
    window.location.href = link;
  }

  function onDialogClose() {
    setOpen(false);
    document.documentElement.classList.remove('has-dialog');
    returnFocus.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (!visible.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => (index + 1) % visible.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => (index - 1 + visible.length) % visible.length);
    } else if (event.key === 'Enter') {
      // Enter on a result or the close button must trigger that control, not
      // the active option; only the search input is a result navigator.
      if (event.target !== inputRef.current) return;
      const target = visible[active];
      if (target) {
        event.preventDefault();
        navigate(target.url);
      }
    }
  }

  return (
    <dialog
      ref={dialogRef}
      class="palette-dialog"
      aria-labelledby="palette-title"
      onClose={onDialogClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) close();
      }}
    >
      <div class="palette-shell" onKeyDown={onKeyDown}>
        <h2 id="palette-title" class="sr-only">
          جست‌وجوی سریع و ناوبری
        </h2>
        <div class="palette-input-row">
          <Icon name="search" size={19} />
          <input
            ref={inputRef}
            type="search"
            value={query}
            placeholder="جست‌وجوی مفهوم، منبع یا بخش…"
            aria-label="جست‌وجو"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-results"
            aria-autocomplete="list"
            aria-activedescendant={visible.length > 0 ? `palette-option-${active}` : undefined}
            autocomplete="off"
            spellcheck={false}
            onInput={(event) => setQuery((event.target as HTMLInputElement).value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                close();
              }
            }}
          />
          <button type="button" class="palette-close" onClick={close} aria-label="بستن جست‌وجو">
            <Icon name="x" size={18} />
          </button>
        </div>

        {currentAcademySlug && academies.length > 1 && (
          <div class="palette-scope" role="group" aria-label="دامنهٔ جست‌وجو">
            <button
              type="button"
              class="chip"
              aria-pressed={scope === 'current'}
              onClick={() => setScope('current')}
            >
              {currentAcademyName ?? 'این آکادمی'}
            </button>
            <button
              type="button"
              class="chip"
              aria-pressed={scope === 'all'}
              onClick={() => setScope('all')}
            >
              همهٔ آکادمی‌ها
            </button>
          </div>
        )}

        <div
          class="palette-list"
          id="palette-results"
          ref={listRef}
          role="listbox"
          aria-label="نتایج"
        >
          {visible.length === 0 ? (
            <div class="palette-empty">
              <p>
                {query.trim()
                  ? catalogError
                    ? 'کاتالوگ محلی در دسترس نیست. از کلمهٔ کوتاه‌تری استفاده کن یا صفحهٔ جست‌وجو را باز کن.'
                    : 'چیزی پیدا نشد. املای دیگر، عنوان انگلیسی یا نام دسته را امتحان کن.'
                  : 'عبارتی بنویس تا در مفاهیم، منابع و بخش‌ها جست‌وجو شود.'}
              </p>
              {query.trim() && currentAcademySlug && (
                <a
                  class="link"
                  href={`${academyUrl(currentAcademySlug, 'search')}?q=${encodeURIComponent(query)}`}
                >
                  جست‌وجوی کامل در آکادمی
                </a>
              )}
            </div>
          ) : (
            visible.map((item, index) => (
              <a
                href={item.url}
                id={`palette-option-${index}`}
                role="option"
                aria-selected={index === active}
                data-active={index === active ? 'true' : 'false'}
                class="palette-item"
                onMouseEnter={() => setActive(index)}
                onClick={() => close()}
              >
                <span class="palette-item-main">
                  <span class="palette-item-title">{item.title}</span>
                  {item.subtitle && (
                    <span class="palette-item-sub">
                      <bdi>{item.subtitle}</bdi>
                    </span>
                  )}
                </span>
                {item.badge && <span class="badge">{item.badge}</span>}
                <Icon name="arrow-left" size={16} />
              </a>
            ))
          )}
        </div>

        <div class="palette-foot">
          <span>
            <span class="kbd">↑</span>
            <span class="kbd">↓</span> حرکت
          </span>
          <span>
            <span class="kbd">↵</span> باز کردن
          </span>
          <span>
            <span class="kbd">Esc</span> بستن
          </span>
          <span class="palette-brand">Athena</span>
        </div>
      </div>
    </dialog>
  );
}
