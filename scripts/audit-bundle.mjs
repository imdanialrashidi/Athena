import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { detectBuiltBase, normalizeBase } from './lib/base.mjs';

const dist = path.join(process.cwd(), 'dist');
const base = normalizeBase(process.env.BASE_PATH ?? detectBuiltBase(dist));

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
  // The audit reports two distinct measures: eager entry cost (static import
  // edges only) and the interaction-inclusive estimate (static + dynamic
  // imports). The budget is enforced on the stricter interaction-inclusive
  // measure, and the eager number is reported separately.
  const eager = walkModules(roots, false);
  const interactive = walkModules(roots, true);
  const eagerKiB = gzipBytes(eager) / 1024;
  const gzipKiB = gzipBytes(interactive) / 1024;
  const budget = page.budget ?? null;
  const pass = budget === null || gzipKiB <= budget;
  if (!pass) failed = true;
  results.push({
    ...page,
    files: interactive.size,
    eagerFiles: eager.size,
    eagerGzipKiB: Number(eagerKiB.toFixed(1)),
    gzipKiB: Number(gzipKiB.toFixed(1)),
    budgetKiB: budget,
    measure: 'transitively reachable estimate (static + dynamic imports), not measured transfer',
    pass,
    assets: [...interactive].map((file) => {
      const raw = readFileSync(path.join(dist, file));
      return {
        file: path.basename(file),
        gzipBytes: gzipSync(raw, { level: 9 }).length,
        rawBytes: raw.length
      };
    })
  });
  console.log(
    `base ${base} — ${page.label}: ${eager.size} eager / ${interactive.size} reachable JS files, ${eagerKiB.toFixed(1)} KiB eager, ${gzipKiB.toFixed(1)} KiB interaction-inclusive gzip${budget ? ` (budget ${budget} KiB)` : ''} ${pass ? 'ok' : 'FAIL'}`
  );
}

function walkModules(roots, includeDynamic) {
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
    if (includeDynamic) {
      for (const match of content.matchAll(/import\("\.\/([^"]+\.js)"/g))
        queue.push(`_astro/${match[1]}`);
    }
  }
  return seen;
}

function gzipBytes(files) {
  let bytes = 0;
  for (const file of files) {
    try {
      bytes += gzipSync(readFileSync(path.join(dist, file)), { level: 9 }).length;
    } catch {
      /* ignore optional asset */
    }
  }
  return bytes;
}

const dataBudgets = [];
const manifestDir = path.join(dist, 'offline-manifests');
const academySlugs = existsSync(manifestDir)
  ? readdirSync(manifestDir)
      .filter((name) => name.endsWith('.json'))
      .map((name) => name.slice(0, -'.json'.length))
      .sort()
  : [];
for (const slug of academySlugs) {
  dataBudgets.push({ file: `data/${slug}/progress.json`, budgetKiB: 512 });
  dataBudgets.push({ file: `data/${slug}/catalog.json`, budgetKiB: 1024 });
  dataBudgets.push({ file: `data/${slug}/review.json`, budgetKiB: 1536 });
  dataBudgets.push({ file: `data/${slug}/practice.json`, budgetKiB: 1536 });
}
dataBudgets.push({ file: 'data/catalog.json', budgetKiB: 1536 });

const dataResults = [];
for (const entry of dataBudgets) {
  const absolute = path.join(dist, entry.file);
  if (!existsSync(absolute)) {
    console.error(`missing runtime data file: ${entry.file}`);
    failed = true;
    continue;
  }
  const raw = readFileSync(absolute);
  const gzip = gzipSync(raw, { level: 9 }).length;
  const sizeKiB = raw.length / 1024;
  const pass = sizeKiB <= entry.budgetKiB;
  if (!pass) failed = true;
  dataResults.push({
    file: entry.file,
    rawKiB: Number(sizeKiB.toFixed(1)),
    gzipKiB: Number((gzip / 1024).toFixed(1)),
    budgetKiB: entry.budgetKiB,
    pass
  });
  console.log(
    `runtime data ${entry.file}: ${sizeKiB.toFixed(1)} KiB raw / ${(gzip / 1024).toFixed(1)} KiB gzip (budget ${entry.budgetKiB} KiB) ${pass ? 'ok' : 'FAIL'}`
  );
}

// Shared immutable bytes are intentionally duplicated per academy pack so a
// single academy can be deleted without breaking the other. Report the cost
// instead of deduplicating ownership across caches.
const manifests = academySlugs
  .map((slug) => {
    try {
      return {
        slug,
        manifest: JSON.parse(readFileSync(path.join(manifestDir, `${slug}.json`), 'utf8'))
      };
    } catch {
      return undefined;
    }
  })
  .filter(Boolean);
let sharedBytes = 0;
if (manifests.length > 1) {
  const [first, ...rest] = manifests;
  const otherUrls = rest.map((entry) => new Set(entry.manifest.files.map((file) => file.url)));
  for (const file of first.manifest.files) {
    if (otherUrls.every((urls) => urls.has(file.url))) sharedBytes += file.bytes;
  }
}
if (manifests.length > 1) {
  console.log(
    `shared offline bytes: ${(sharedBytes / 1024 / 1024).toFixed(2)} MiB are included in every pack by design`
  );
}

mkdirSync('artifacts', { recursive: true });
writeFileSync(
  'artifacts/bundle-budget.json',
  `${JSON.stringify({ pages: results, data: dataResults, sharedOfflineBytes: sharedBytes }, null, 2)}\n`
);
if (failed) {
  console.error('bundle and runtime-data budgets failed');
  process.exit(1);
}
console.log('bundle and runtime-data budgets passed.');
