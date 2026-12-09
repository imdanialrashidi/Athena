import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { detectBuiltBase, normalizeBase } from './lib/base.mjs';
import { readAcademyConfigs } from './lib/academy-config.mjs';

const root = process.cwd();
const dist = path.join(root, 'dist');
const failures = [];

if (!existsSync(path.join(dist, 'index.html'))) {
  console.error('Public build verification: dist/index.html is missing. Run pnpm build first.');
  process.exit(1);
}

const base = normalizeBase(process.env.BASE_PATH ?? detectBuiltBase(dist));
const basePath = base === '/' ? '/' : `${base}/`;

function check(condition, message) {
  if (condition) console.log(`  ok  ${message}`);
  else {
    console.error(`  fail ${message}`);
    failures.push(message);
  }
}

function readJson(relative) {
  return JSON.parse(readFileSync(path.join(dist, relative), 'utf8'));
}

function listHtml(directory) {
  const files = [];
  if (!existsSync(directory)) return files;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...listHtml(absolute));
    else if (entry.name.endsWith('.html')) files.push(absolute);
  }
  return files;
}

console.log(`Public build verification (base ${base})`);

const configs = await readAcademyConfigs(root);
const publicConfigs = configs.filter((config) => config.release === 'public');
const qaConfigs = configs.filter((config) => config.release === 'qa');
const publicSlugs = publicConfigs.map((config) => config.slug).sort();
const qaSlugs = qaConfigs.map((config) => config.slug).sort();

check(existsSync(path.join(dist, 'index.html')), 'root index exists');
check(existsSync(path.join(dist, 'sw.js')), 'service worker exists');
check(existsSync(path.join(dist, 'manifest.webmanifest')), 'PWA manifest exists');
check(existsSync(path.join(dist, 'pagefind', 'pagefind.js')), 'Pagefind index exists');
check(!existsSync(path.join(dist, 'design')), 'design gallery is not in the public build');
check(
  publicSlugs.length > 0,
  `at least one public academy is configured (${publicSlugs.join(', ')})`
);

const manifestNames = existsSync(path.join(dist, 'offline-manifests'))
  ? readdirSync(path.join(dist, 'offline-manifests'))
      .filter((name) => name.endsWith('.json'))
      .map((name) => name.slice(0, -'.json'.length))
      .sort()
  : [];
check(
  JSON.stringify(manifestNames) === JSON.stringify(publicSlugs),
  `offline manifests match the public set exactly (${manifestNames.join(', ') || 'none'})`
);

for (const slug of publicSlugs) {
  check(existsSync(path.join(dist, slug, 'index.html')), `${slug}: Today route exists`);
  check(existsSync(path.join(dist, 'data', slug, 'review.json')), `${slug}: review data exists`);
  check(
    existsSync(path.join(dist, 'data', slug, 'practice.json')),
    `${slug}: practice data exists`
  );
  check(
    existsSync(path.join(dist, 'data', slug, 'progress.json')),
    `${slug}: progress projection exists`
  );
  check(existsSync(path.join(dist, 'data', slug, 'catalog.json')), `${slug}: catalog shard exists`);
  const manifestPath = path.join(dist, 'offline-manifests', `${slug}.json`);
  if (!existsSync(manifestPath)) continue;
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  check(manifest.academySlug === slug, `${slug}: manifest is scoped to the academy`);
  check(manifest.base === basePath, `${slug}: manifest base matches the artifact base`);
  check(
    Array.isArray(manifest.files) &&
      manifest.files.length > 0 &&
      manifest.files.every(
        (file) =>
          typeof file.url === 'string' &&
          !/^[a-z][a-z0-9+.-]*:/i.test(file.url) &&
          !file.url.startsWith('//') &&
          Number.isSafeInteger(file.bytes) &&
          typeof file.sha256 === 'string' &&
          /^[a-f0-9]{64}$/.test(file.sha256)
      ),
    `${slug}: manifest rows are in-base, safe-integer and digest-pinned`
  );
}

if (existsSync(path.join(dist, 'data', 'catalog.json'))) {
  const catalog = readJson('data/catalog.json');
  const entries = Array.isArray(catalog.entries) ? catalog.entries : [];
  const ids = new Set(entries.map((entry) => entry.academyId));
  check(
    [...ids].sort().join(',') === publicSlugs.join(','),
    `global catalog contains exactly the public set (${[...ids].sort().join(', ') || 'none'})`
  );
  check(
    entries.every(
      (entry) =>
        typeof entry.url === 'string' &&
        entry.url.startsWith('/') &&
        (basePath === '/' || entry.url.startsWith(basePath))
    ),
    'catalog URLs stay inside the configured base path'
  );
} else {
  check(false, 'global catalog exists');
}

const html = readFileSync(path.join(dist, 'index.html'), 'utf8');
if (base !== '/') {
  check(
    html.includes(`${base}/_astro/`) || html.includes(`${base}/manifest.webmanifest`),
    'root HTML uses the configured base path'
  );
}
check(
  !html.includes('lorem ipsum') && !html.includes('TODO'),
  'root HTML contains no placeholder text'
);

if (qaSlugs.length > 0) {
  const htmlFiles = listHtml(dist);
  for (const slug of qaSlugs) {
    check(!existsSync(path.join(dist, slug)), `QA academy ${slug} has no public route`);
    check(!existsSync(path.join(dist, 'data', slug)), `QA academy ${slug} has no data namespace`);
    check(
      !existsSync(path.join(dist, 'offline-manifests', `${slug}.json`)),
      `QA academy ${slug} has no public offline manifest`
    );
    const catalogLeak = JSON.stringify(
      existsSync(path.join(dist, 'data', 'catalog.json')) ? readJson('data/catalog.json') : {}
    ).includes(`"${slug}"`);
    check(!catalogLeak, `QA academy ${slug} has no catalog entries`);
    const htmlLeak = htmlFiles.some((file) =>
      readFileSync(file, 'utf8').includes(`${basePath}${slug}/`)
    );
    check(!htmlLeak, `no public HTML links to QA academy ${slug}`);
  }
}

const escapedRootLinks = base === '/' ? [] : findEscapedRootLinks(dist, base);
check(
  escapedRootLinks.length === 0,
  `all HTML links stay inside the base path (${escapedRootLinks.length} escaped)`
);

const manifest = readJson('manifest.webmanifest');
check(manifest.lang === 'fa' && manifest.dir === 'rtl', 'PWA manifest is Persian and RTL');
check(manifest.scope === basePath, 'PWA scope includes the deployed base');
check(
  Array.isArray(manifest.icons) && manifest.icons.length >= 3,
  'PWA manifest has install icons'
);

function findEscapedRootLinks(directory, basePathValue) {
  const escaped = [];
  const walk = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const absolute = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(absolute);
        continue;
      }
      if (!entry.name.endsWith('.html')) continue;
      const source = readFileSync(absolute, 'utf8');
      for (const match of source.matchAll(/(?:href|src)="(\/(?!\/)[^"]*)"/g)) {
        const url = match[1];
        if (url !== basePathValue.replace(/\/$/, '') && !url.startsWith(basePathValue)) {
          escaped.push(`${path.relative(directory, absolute)}: ${url}`);
        }
      }
    }
  };
  walk(directory);
  return escaped;
}

if (failures.length > 0) {
  console.error(`\npublic build verification failed: ${failures.length} check(s)`);
  process.exit(1);
}
console.log('\npublic build verification passed.');
