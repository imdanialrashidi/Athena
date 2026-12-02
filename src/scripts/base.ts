/**
 * Pre-hydration UI behaviour: theme, network status and the native details
 * menus that do not need an island. Everything here is progressive.
 */
const THEME_KEY = 'athena:theme';
const root = document.documentElement;

function resolvedTheme(): 'light' | 'dark' {
  const stored = readTheme();
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readTheme(): string | null {
  try {
    return window.localStorage.getItem(THEME_KEY);
  } catch {
    return null;
  }
}

function writeTheme(value: 'light' | 'dark' | 'system'): void {
  try {
    if (value === 'system') window.localStorage.removeItem(THEME_KEY);
    else window.localStorage.setItem(THEME_KEY, value);
  } catch {
    /* Storage can be unavailable; the visual switch still applies for this page. */
  }
}

function applyTheme(theme: 'light' | 'dark', announce = false): void {
  root.dataset.theme = theme;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = theme === 'dark' ? '#0f1013' : '#f7f6f2';
  const label = theme === 'dark' ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک';
  document.querySelectorAll<HTMLElement>('[data-theme-toggle]').forEach((toggle) => {
    toggle.setAttribute('aria-label', label);
    toggle.setAttribute('title', label);
  });
  if (announce) {
    window.dispatchEvent(
      new CustomEvent('athena:themechange', { detail: { theme, source: 'toggle' } })
    );
  }
}

// The settings panel writes the theme too; reflect it on every toggle button
// without letting that panel's own event overwrite its "system" choice.
window.addEventListener('athena:themechange', (event) => {
  const detail = (event as CustomEvent<{ theme?: string; source?: string }>).detail;
  if (detail?.source !== 'settings') return;
  if (detail.theme === 'light' || detail.theme === 'dark') applyTheme(detail.theme);
});

function syncFromSystem(): void {
  const stored = readTheme();
  if (stored === 'light' || stored === 'dark') {
    applyTheme(stored);
    return;
  }
  applyTheme(resolvedTheme());
}

document.addEventListener('click', (event) => {
  const target = event.target as HTMLElement | null;
  const toggle = target?.closest<HTMLElement>('[data-theme-toggle]');
  if (toggle) {
    event.preventDefault();
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    writeTheme(next);
    applyTheme(next, true);
    closeMenus();
    return;
  }
  const command = target?.closest<HTMLElement>('[data-command-open]');
  if (command) {
    event.preventDefault();
    document.dispatchEvent(new CustomEvent('athena:command-open'));
    closeMenus();
    return;
  }
  const menuLink = target?.closest<HTMLElement>('.menu-panel a, .menu-panel button');
  if (menuLink) closeMenus();
});

function closeMenus(): void {
  document.querySelectorAll<HTMLDetailsElement>('details[data-menu]').forEach((details) => {
    details.open = false;
  });
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMenus();
});

document.addEventListener('click', (event) => {
  document.querySelectorAll<HTMLDetailsElement>('details[data-menu][open]').forEach((details) => {
    if (!details.contains(event.target as Node)) details.open = false;
  });
});

// The shell no longer prints a connectivity label; the flag stays for any
// surface that needs to react to connectivity without hydrating a component.
function updateNetworkStatus(): void {
  root.dataset.online = navigator.onLine ? 'true' : 'false';
}
window.addEventListener('online', updateNetworkStatus);
window.addEventListener('offline', updateNetworkStatus);

window.addEventListener('storage', (event) => {
  if (event.key === THEME_KEY) syncFromSystem();
});

const media = window.matchMedia('(prefers-color-scheme: dark)');
media.addEventListener('change', () => {
  if (!readTheme()) syncFromSystem();
});

syncFromSystem();
updateNetworkStatus();

window.dispatchEvent(new CustomEvent('athena:base-ready'));

function setupResume(): void {
  const strip = document.querySelector<HTMLElement>('[data-resume-strip]');
  if (!strip) return;
  let slug: string | null;
  try {
    slug = window.localStorage.getItem('athena:last-academy');
  } catch {
    return;
  }
  if (!slug) return;
  const link = strip.querySelector<HTMLAnchorElement>(`[data-resume-for="${CSS.escape(slug)}"]`);
  if (!link) return;
  link.hidden = false;
  strip.hidden = false;
}

setupResume();
