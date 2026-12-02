import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const dist = path.join(process.cwd(), 'dist');
const base = normalizeBase(process.env.BASE_PATH ?? detectBase());

function detectBase() {
  try {
    const html = readFileSync(path.join(dist, 'index.html'), 'utf8');
    const match = html.match(/"([^"]*)\/_astro\//);
    return match?.[1] || '/';
  } catch {
    return '/';
  }
}

function normalizeBase(value) {
  if (!value || value === '/') return '/';
  return `/${value.replace(/^\/+|\/+$/g, '')}`;
}

function assetPath(url) {
  let value = url;
  if (base !== '/' && value.startsWith(`${base}/`)) value = value.slice(base.length + 1);
  else if (value.startsWith('/')) value = value.slice(1);
  return value;
}

function discoverPages() {
  const pages = [];
  const manifestDir = path.join(dist, 'offline-manifests');
  const slugs = existsSync(manifestDir)
    ? readdirSync(manifestDir)
        .filter((name) => name.endsWith('.json'))
        .map((name) => name.slice(0, -'.json'.length))
        .sort()
    : [];
  for (const slug of slugs) {
    pages.push({ label: `${slug} Today`, file: `${slug}/index.html` });
    pages.push({ label: `${slug} settings`, file: `${slug}/settings/index.html`, budget: 90 });
    pages.push({ label: `${slug} review`, file: `${slug}/review/index.html`, budget: 75 });
    pages.push({ label: `${slug} practice`, file: `${slug}/practice/index.html`, budget: 65 });
  }

  const catalogPath = path.join(dist, 'data', 'catalog.json');
  if (existsSync(catalogPath)) {
    let entries = [];
    try {
      entries = JSON.parse(readFileSync(catalogPath, 'utf8')).entries ?? [];
    } catch (error) {
      console.error(`unreadable catalog: ${error instanceof Error ? error.message : error}`);
    }
    const concept = entries.find((entry) => entry?.type === 'concept' && entry.url);
    const pathEntry = entries.find((entry) => entry?.type === 'path' && entry.url);
    if (concept)
      pages.push({ label: 'first concept', file: catalogPageFile(concept.url), budget: 40 });
    if (pathEntry)
      pages.push({ label: 'first path', file: catalogPageFile(pathEntry.url), budget: 40 });
  }

  if (pages.length === 0) {
    console.error('no pages discovered (missing offline manifests and catalog?)');
    process.exit(1);
  }
  return pages;
}

function catalogPageFile(url) {
  let value = String(url);
  if (base !== '/' && value.startsWith(`${base}/`)) value = value.slice(base.length + 1);
  else if (value.startsWith('/')) value = value.slice(1);
  if (!value.endsWith('/')) value += '/';
  return `${value}index.html`;
}

const pages = discoverPages();
const results = [];
let failed = false;

for (const page of pages) {
  const absolute = path.join(dist, page.file);
  if (!existsSync(absolute)) {
    console.error(`missing build page: ${page.file}`);
    failed = true;
    continue;
  }
  const html = readFileSync(absolute, 'utf8');
  const roots = new Set();
  for (const match of html.matchAll(/(?:src|href|component-url|renderer-url)="([^"]+\.js)"/g)) {
    const url = match[1];
    if (!url.includes('/_astro/')) continue;
    roots.add(assetPath(url));
  }
  if (roots.size === 0) {
    console.error(`${page.label}: no JavaScript roots found (base mismatch?)`);
    failed = true;
    continue;
  }
  for (const root of roots) {
    if (!existsSync(path.join(dist, root))) {
      console.error(`${page.label}: missing root asset ${root} (base mismatch?)`);
      failed = true;
    }
  }
  const seen = new Set();
  const queue = [...roots];
  while (queue.length > 0) {
    const file = queue.shift();
    if (!file || seen.has(file)) continue;
    seen.add(file);
    let content;
    try {
      content = readFileSync(path.join(dist, file), 'utf8');
    } catch {
      continue;
    }
    for (const match of content.matchAll(/from"\.\/([^"]+\.js)"/g))
      queue.push(`_astro/${match[1]}`);
    for (const match of content.matchAll(/import\("\.\/([^"]+\.js)"\)/g))
      queue.push(`_astro/${match[1]}`);
  }
  let bytes = 0;
  const assets = [];
  for (const file of seen) {
    try {
      const raw = readFileSync(path.join(dist, file));
      const gzip = gzipSync(raw, { level: 9 }).length;
      bytes += gzip;
      assets.push({ file: path.basename(file), gzipBytes: gzip, rawBytes: raw.length });
    } catch {
      /* ignore missing optional asset */
    }
  }
  const gzipKiB = bytes / 1024;
  const budget = page.budget ?? null;
  const pass = budget === null || gzipKiB <= budget;
  if (!pass) failed = true;
  results.push({
    ...page,
    files: seen.size,
    gzipKiB: Number(gzipKiB.toFixed(1)),
    budgetKiB: budget,
    pass,
    assets
  });
  console.log(
    `base ${base} — ${page.label}: ${seen.size} JS files, ${gzipKiB.toFixed(1)} KiB gzip${budget ? ` (budget ${budget} KiB)` : ''} ${pass ? 'ok' : 'FAIL'}`
  );
}

mkdirSync('artifacts', { recursive: true });
writeFileSync('artifacts/bundle-budget.json', `${JSON.stringify(results, null, 2)}\n`);
if (failed) {
  console.error('bundle budget failed');
  process.exit(1);
}
console.log('bundle budget passed.');
