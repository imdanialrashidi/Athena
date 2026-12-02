/**
 * All links go through this module so a non-root GitHub Pages base works in
 * development, QA builds and production without route-specific special cases.
 */
export function withBase(path = ''): string {
  const base = import.meta.env.BASE_URL || '/';
  const clean = path.replace(/^\/+/, '');
  return clean ? `${base}${clean}` : base;
}

export function academyUrl(slug: string, section = ''): string {
  const clean = section.replace(/^\/+/, '');
  return withBase(`${slug}/${clean ? `${clean}/` : ''}`);
}

/** Removes the configured base prefix from a same-origin path; otherwise returns it unchanged. */
export function stripBase(path: string): string {
  const rawBase = import.meta.env.BASE_URL || '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  if (base === '/' || !path.startsWith(base)) return path;
  return path.slice(base.length - 1);
}

export function canonicalUrl(path: string): string {
  const site = import.meta.env.SITE ?? 'https://example.invalid';
  return new URL(withBase(path), site).toString();
}

export function isActivePath(current: string, href: string, exact = false): boolean {
  const currentPath = current.replace(/\/+$/, '') || '/';
  const target = href.replace(/\/+$/, '') || '/';
  if (exact) return currentPath === target;
  return currentPath === target || currentPath.startsWith(`${target}/`);
}
