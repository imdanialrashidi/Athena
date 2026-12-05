import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { detectBuiltBase, normalizeBase } from './lib/base.mjs';

const root = process.cwd();
const dist = path.join(root, 'dist');
const failures = [];

if (!existsSync(path.join(dist, 'index.html'))) {
  console.error('Public build verification: dist/index.html is missing. Run pnpm build first.');
  process.exit(1);
}

const base = normalizeBase(process.env.BASE_PATH ?? detectBuiltBase(dist));

function check(condition, message) {
  if (condition) console.log(`  ok  ${message}`);
  else {
    console.error(`  fail ${message}`);
    failures.push(message);
  }
}

console.log(`Public build verification (base ${base})`);
check(existsSync(path.join(dist, 'index.html')), 'root index exists');
check(existsSync(path.join(dist, 'sw.js')), 'service worker exists');
check(existsSync(path.join(dist, 'manifest.webmanifest')), 'PWA manifest exists');
check(existsSync(path.join(dist, 'pagefind', 'pagefind.js')), 'Pagefind index exists');
check(!existsSync(path.join(dist, 'design')), 'design gallery is not in the public build');

const manifests = existsSync(path.join(dist, 'offline-manifests'))
  ? readdirSync(path.join(dist, 'offline-manifests')).filter((name) => name.endsWith('.json'))
  : [];
const expectedPublicSlugs = readdirSync(path.join(root, 'academies'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .filter((entry) => {
    const configPath = path.join(root, 'academies', entry.name, 'config.ts');
    return existsSync(configPath) && /release:\s*'public'/.test(readFileSync(configPath, 'utf8'));
  })
  .map((entry) => entry.name)
  .sort();
check(
  manifests.length === expectedPublicSlugs.length,
  `one public offline manifest per public academy (found ${manifests.length}, expected ${expectedPublicSlugs.length})`
);
const publicSlugs = manifests.map((name) => name.slice(0, -'.json'.length)).sort();
check(
  JSON.stringify(publicSlugs) === JSON.stringify(expectedPublicSlugs),
  `public manifests match public academies (${publicSlugs.join(', ') || 'none'})`
);
for (const slug of publicSlugs) {
  check(existsSync(path.join(dist, slug, 'index.html')), `${slug} Today exists`);
}

if (existsSync(path.join(dist, 'data', 'catalog.json'))) {
  const catalog = readFileSync(path.join(dist, 'data', 'catalog.json'), 'utf8');
  check(!catalog.includes('sample/'), 'catalog contains no retired academy entries');
  for (const slug of expectedPublicSlugs) {
    check(catalog.includes(`"academyId":"${slug}"`), `catalog contains ${slug} entries`);
  }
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
const escapedRootLinks = base === '/' ? [] : findEscapedRootLinks(dist, base);
check(
  escapedRootLinks.length === 0,
  `all HTML links stay inside the base path (${escapedRootLinks.length} escaped)`
);

const manifest = JSON.parse(readFileSync(path.join(dist, 'manifest.webmanifest'), 'utf8'));
check(manifest.lang === 'fa' && manifest.dir === 'rtl', 'PWA manifest is Persian and RTL');
check(manifest.scope === (base === '/' ? '/' : `${base}/`), 'PWA scope includes the deployed base');
check(
  Array.isArray(manifest.icons) && manifest.icons.length >= 3,
  'PWA manifest has install icons'
);

function findEscapedRootLinks(directory, basePath) {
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
        if (url !== basePath && !url.startsWith(`${basePath}/`)) {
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
