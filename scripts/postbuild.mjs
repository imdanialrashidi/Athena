import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { detectBuiltBase } from './lib/base.mjs';

const root = process.cwd();
// The browser test suite builds each release into its own directory so two
// versions never overwrite one another while a test compares them.
const dist = path.resolve(root, process.env.DIST_DIR ?? 'dist');

function normalizeBase(value) {
  if (!value || value === '/') return '/';
  return `/${value.replace(/^\/+|\/+$/g, '')}/`;
}

if (!existsSync(dist)) {
  console.error('postbuild: dist does not exist. Run astro build first.');
  process.exit(1);
}

const base = normalizeBase(process.env.BASE_PATH ?? detectBuiltBase(dist));

await runPagefind();
await assertPagefindIndex();
const manifests = await generateOfflineManifests();
if (manifests.length === 0) {
  console.error(
    'postbuild: no offline manifests generated; refusing to ship an offline-less build.'
  );
  process.exit(1);
}
const catalogResult = await checkCatalogLinks();
const linkResult = await checkInternalLinks();

console.log(
  `postbuild: ${manifests.length} offline manifests generated, ${catalogResult.checked} catalog links checked, ${linkResult.checked} internal links checked.`
);

async function runPagefind() {
  const binary = path.join(root, 'node_modules', '.bin', 'pagefind');
  if (!existsSync(binary)) {
    console.error('postbuild: pagefind binary not found.');
    process.exit(1);
  }
  try {
    execFileSync(
      binary,
      ['--site', dist, '--force-language', 'fa', '--output-subdir', 'pagefind', '--quiet'],
      { cwd: root, stdio: 'inherit' }
    );
  } catch (error) {
    console.error('postbuild: Pagefind indexing failed.');
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

async function assertPagefindIndex() {
  const entryPath = path.join(dist, 'pagefind', 'pagefind-entry.json');
  let entry;
  try {
    entry = JSON.parse(await readFile(entryPath, 'utf8'));
  } catch (error) {
    console.error('postbuild: Pagefind entry file is missing or unreadable.');
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
  const languages = Object.values(entry?.languages ?? {});
  const pageCount = languages.reduce(
    (sum, language) => sum + (Number(language?.page_count) || 0),
    0
  );
  if (pageCount === 0) {
    console.error('postbuild: Pagefind indexed 0 pages; refusing to ship an empty search index.');
    process.exit(1);
  }
  console.log(`  pagefind: ${pageCount} pages indexed.`);
}

async function checkCatalogLinks() {
  const catalogPath = path.join(dist, 'data', 'catalog.json');
  if (!existsSync(catalogPath)) {
    console.error('postbuild: catalog.json is missing; cannot verify content links.');
    process.exit(1);
  }
  let entries;
  try {
    entries = JSON.parse(await readFile(catalogPath, 'utf8')).entries;
  } catch (error) {
    console.error('postbuild: catalog.json is unreadable.');
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
  if (!Array.isArray(entries) || entries.length === 0) {
    console.error('postbuild: catalog.json has no entries.');
    process.exit(1);
  }

  const missing = [];
  for (const entry of entries) {
    if (!entry || typeof entry.url !== 'string' || !entry.url.startsWith('/')) {
      missing.push(`${entry?.title ?? 'unknown'}: not a site-absolute URL`);
      continue;
    }
    let pathname;
    try {
      pathname = new URL(entry.url, 'https://example.invalid').pathname;
    } catch {
      missing.push(`${entry.title}: invalid URL`);
      continue;
    }
    if (base !== '/') {
      if (!pathname.startsWith(base)) {
        missing.push(`${entry.title}: outside the base path`);
        continue;
      }
      pathname = pathname.slice(base.length - 1);
    }
    let relative;
    try {
      relative = decodeURIComponent(pathname).replace(/^\/+/, '');
    } catch {
      missing.push(`${entry.title}: invalid encoding`);
      continue;
    }
    const file = path.join(dist, relative, 'index.html');
    if (!existsSync(file)) missing.push(`${entry.title}: ${entry.url}`);
  }
  if (missing.length > 0) {
    console.error(`postbuild: ${missing.length} catalog link(s) do not resolve:`);
    for (const item of missing.slice(0, 10)) console.error(`  - ${item}`);
    process.exit(1);
  }
  return { checked: entries.length };
}

async function generateOfflineManifests() {
  const entries = await readdir(dist, { withFileTypes: true });
  const academySlugs = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (['offline', 'data', 'pagefind', '_astro', 'icons', 'brand', 'design'].includes(entry.name))
      continue;
    if (existsSync(path.join(dist, entry.name, 'index.html'))) academySlugs.push(entry.name);
  }
  academySlugs.sort();

  const pagefindFiles = await listFiles(path.join(dist, 'pagefind'));
  const sharedAssetFiles = [
    ...(await listFiles(path.join(dist, '_astro'))),
    ...(await listFiles(path.join(dist, 'icons'))),
    ...(await listFiles(path.join(dist, 'brand')))
  ];
  const manifestPath = path.join(dist, 'manifest.webmanifest');
  if (existsSync(manifestPath)) sharedAssetFiles.push(manifestPath);

  const outputDir = path.join(dist, 'offline-manifests');
  await rm(outputDir, { recursive: true, force: true });
  await mkdir(outputDir, { recursive: true });

  const summaries = [];
  const digestCache = new Map();
  for (const slug of academySlugs) {
    const files = new Map();
    const addFile = async (absolutePath, urlOverride, bytesOverride) => {
      const bytes = bytesOverride ?? (await stat(absolutePath)).size;
      const url = urlOverride ?? path.relative(dist, absolutePath).split(path.sep).join('/');
      if (files.has(url)) return;
      let sha256 = digestCache.get(absolutePath);
      if (!sha256) {
        sha256 = createHash('sha256')
          .update(await readFile(absolutePath))
          .digest('hex');
        digestCache.set(absolutePath, sha256);
      }
      files.set(url, { url, absolutePath, bytes, sha256 });
    };

    await addFile(path.join(dist, 'index.html'), '');
    await addFile(path.join(dist, 'offline', 'index.html'), 'offline/');
    for (const absolutePath of sharedAssetFiles) await addFile(absolutePath);
    for (const absolutePath of pagefindFiles) await addFile(absolutePath);

    const academyFiles = await listFiles(path.join(dist, slug));
    for (const absolutePath of academyFiles) {
      if (absolutePath.endsWith(`${path.sep}index.html`)) {
        const relative = path.relative(dist, absolutePath).split(path.sep).join('/');
        const directory = relative.slice(0, -'index.html'.length);
        const size = (await stat(absolutePath)).size;
        await addFile(absolutePath, directory, size);
      } else if (absolutePath.endsWith('.html')) {
        await addFile(absolutePath);
      }
    }

    const dataFiles = await listFiles(path.join(dist, 'data', slug));
    for (const absolutePath of dataFiles) await addFile(absolutePath);
    const catalog = path.join(dist, 'data', 'catalog.json');
    if (existsSync(catalog)) await addFile(catalog);

    const sorted = [...files.values()].sort((a, b) => a.url.localeCompare(b.url, 'en'));
    const hash = createHash('sha256');
    for (const file of sorted) {
      hash.update(file.url);
      hash.update('\0');
      hash.update(file.sha256);
    }
    const contentHash = hash.digest('hex').slice(0, 16);
    const totalBytes = sorted.reduce((sum, file) => sum + file.bytes, 0);
    const manifest = {
      formatVersion: 2,
      appId: 'athena',
      academyId: slug,
      academySlug: slug,
      contentHash,
      generatedAt: new Date().toISOString(),
      base,
      files: sorted.map((file) => ({ url: file.url, bytes: file.bytes, sha256: file.sha256 })),
      totalBytes
    };
    await writeFile(path.join(outputDir, `${slug}.json`), `${JSON.stringify(manifest)}\n`);
    summaries.push({ slug, files: sorted.length, totalBytes, contentHash });
  }

  for (const summary of summaries) {
    console.log(
      `  offline ${summary.slug}: ${summary.files} files, ${(summary.totalBytes / 1024 / 1024).toFixed(2)} MiB, hash ${summary.contentHash}`
    );
  }
  return summaries;
}

async function listFiles(directory) {
  if (!existsSync(directory)) return [];
  const result = [];
  const items = await readdir(directory, { withFileTypes: true });
  for (const item of items) {
    const absolute = path.join(directory, item.name);
    if (item.isDirectory()) result.push(...(await listFiles(absolute)));
    else if (item.isFile()) result.push(absolute);
  }
  return result.sort();
}

async function checkInternalLinks() {
  const htmlFiles = (await listFiles(dist)).filter((file) => file.endsWith('.html'));
  const allFiles = new Set(
    (await listFiles(dist)).map((file) => path.relative(dist, file).split(path.sep).join('/'))
  );
  const missing = new Map();
  let checked = 0;
  const ignored = /^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i;

  for (const htmlFile of htmlFiles) {
    const relative = path.relative(dist, htmlFile).split(path.sep).join('/');
    const source = await readFile(htmlFile, 'utf8');
    const pageDir = path.posix.dirname(relative) === '.' ? '' : path.posix.dirname(relative);
    const attributes = source.matchAll(/\b(href|src)="([^"]*)"/gi);
    for (const match of attributes) {
      let value = decodeHtml(match[2] ?? '');
      if (!value || ignored.test(value)) continue;
      const hashIndex = value.indexOf('#');
      if (hashIndex >= 0) value = value.slice(0, hashIndex);
      const queryIndex = value.indexOf('?');
      if (queryIndex >= 0) value = value.slice(0, queryIndex);
      if (!value) continue;

      const wasRoot = value.startsWith('/');
      if (base !== '/') {
        const baseNoSlash = base.slice(0, -1);
        if (value.startsWith(base)) {
          value = value.slice(base.length);
        } else if (value === baseNoSlash) {
          value = '';
        } else if (value.startsWith(`${baseNoSlash}/`)) {
          value = value.slice(baseNoSlash.length + 1);
        } else if (wasRoot) {
          // A root-relative URL outside the configured base is still resolved
          // from the site root so the checker can report a truly broken link.
          value = value.replace(/^\/+/, '');
        }
      } else if (wasRoot) {
        value = value.replace(/^\/+/, '');
      }

      let target;
      if (wasRoot) target = value;
      else target = path.posix.normalize(path.posix.join(pageDir, value));
      if (target === '.' || target === './') target = '';
      target = target.replace(/^\.\//, '');
      const candidates = [];
      if (!target) candidates.push('index.html');
      else if (target.endsWith('/')) candidates.push(`${target}index.html`);
      else {
        candidates.push(target);
        if (!path.posix.extname(target)) candidates.push(`${target}/index.html`, `${target}.html`);
      }
      checked += 1;
      if (!candidates.some((candidate) => allFiles.has(candidate))) {
        const current = missing.get(relative) ?? [];
        current.push({ value, candidates });
        missing.set(relative, current);
      }
    }
  }

  if (missing.size > 0) {
    console.error('postbuild: broken internal links:');
    for (const [page, items] of missing) {
      for (const item of items) {
        console.error(`  ${page}: ${item.value} (looked for ${item.candidates.join(', ')})`);
      }
    }
    process.exit(1);
  }
  return { checked };
}
function decodeHtml(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}
