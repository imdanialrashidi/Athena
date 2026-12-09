import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import path from 'node:path';
import { detectBuiltBase, normalizeBase } from './lib/base.mjs';
import { evaluatePerformanceGates, summarizeRuns } from './lib/stats.mjs';

const dist = path.join(process.cwd(), 'dist');
const base = normalizeBase(
  process.env.AUDIT_BASE ?? process.env.BASE_PATH ?? detectBuiltBase(dist)
);
const pages = discoverPages();
const runs = 3;
const results = [];
const lighthouseCli = path.join(process.cwd(), 'node_modules', 'lighthouse', 'cli', 'index.js');

if (!existsSync(lighthouseCli)) {
  console.error('lighthouse is not installed');
  process.exit(1);
}

const port = await findFreePort();
const server = spawn(
  process.execPath,
  ['scripts/serve-static.mjs', 'dist', '--base', base, '--port', String(port)],
  { cwd: process.cwd(), stdio: 'ignore' }
);

let serverError;
server.on('error', (error) => {
  serverError = error;
  console.error(`static server failed: ${error.message}`);
});

let failed = false;

try {
  await waitForServer(port, base, () => serverError);
  mkdirSync('artifacts/lighthouse', { recursive: true });
  for (const page of pages) {
    if (serverError) {
      console.error(`static server error before auditing ${page.name}: ${serverError.message}`);
      failed = true;
      break;
    }
    const url = pageUrl(port, base, page.path);
    if (!(await assertReachable(url))) {
      failed = true;
      break;
    }
    const values = [];
    for (let index = 0; index < runs; index += 1) {
      const output = path.join('artifacts', 'lighthouse', `${page.name}-${index + 1}.json`);
      execFileSync(
        process.execPath,
        [
          lighthouseCli,
          url,
          '--quiet',
          '--chrome-flags=--headless=new --no-sandbox --disable-gpu',
          '--form-factor=mobile',
          '--output=json',
          `--output-path=${output}`
        ],
        { cwd: process.cwd(), stdio: 'pipe', timeout: 180_000 }
      );
      const report = JSON.parse(await readFile(output, 'utf8'));
      values.push({
        performance: report.categories.performance.score * 100,
        accessibility: report.categories.accessibility.score * 100,
        lcp: report.audits['largest-contentful-paint'].numericValue,
        cls: report.audits['cumulative-layout-shift'].numericValue,
        tbt: report.audits['total-blocking-time'].numericValue
      });
    }
    const summary = summarizeRuns(values);
    const pagePass = evaluatePerformanceGates(summary);
    if (!pagePass) failed = true;
    // Raw samples are preserved; each gated metric carries its own median.
    results.push({
      page: page.name,
      runs: values,
      medians: summary,
      pass: pagePass
    });
    console.log(
      `${page.name}: median perf ${summary.performance.toFixed(0)}, LCP ${(summary.lcp / 1000).toFixed(2)}s, CLS ${summary.cls.toFixed(3)}, TBT ${summary.tbt.toFixed(0)}ms — ${pagePass ? 'passed' : 'failed'}`
    );
  }
  const { writeFile } = await import('node:fs/promises');
  await writeFile('artifacts/performance.json', `${JSON.stringify(results, null, 2)}\n`);
  if (failed) {
    console.error('performance budget failed (targets: perf >= 95, LCP <= 2.5s, CLS <= 0.1)');
    process.exitCode = 1;
  } else {
    console.log('performance budgets passed. INP field data is not available from a lab run.');
  }
} catch (error) {
  console.error(`performance audit aborted: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
} finally {
  server.kill('SIGTERM');
}

function discoverPages() {
  let entries;
  try {
    const catalog = JSON.parse(readFileSync(path.join(dist, 'data', 'catalog.json'), 'utf8'));
    entries = Array.isArray(catalog.entries) ? catalog.entries : [];
  } catch {
    entries = [];
  }
  const pages = [];
  const academySlug =
    entries.find((entry) => typeof entry?.academyId === 'string' && entry.academyId)?.academyId ??
    firstManifestSlug();
  if (academySlug) pages.push({ name: 'today', path: `${academySlug}/` });
  const concept = entries.find(
    (entry) =>
      entry?.type === 'concept' && typeof entry.url === 'string' && entry.url.trim().length > 0
  );
  if (concept) pages.push({ name: 'concept', path: concept.url });
  if (pages.length === 0) {
    console.error('no academy or concept page could be discovered from dist/data/catalog.json');
    process.exit(1);
  }
  return pages;
}

function firstManifestSlug() {
  const manifestDir = path.join(dist, 'offline-manifests');
  if (!existsSync(manifestDir)) return undefined;
  const [first] = readdirSync(manifestDir)
    .filter((name) => name.endsWith('.json'))
    .sort();
  return first ? first.slice(0, -'.json'.length) : undefined;
}

function pageUrl(serverPort, serverBase, pagePath) {
  const prefix = serverBase === '/' ? '' : serverBase;
  let value = String(pagePath);
  if (serverBase !== '/' && value.startsWith(serverBase)) value = value.slice(serverBase.length);
  value = value.replace(/^\/+/, '');
  return `http://127.0.0.1:${serverPort}${prefix}/${value}`;
}

async function assertReachable(url) {
  let response;
  try {
    response = await fetch(url);
  } catch (error) {
    console.error(
      `${url}: unreachable before Lighthouse (${error instanceof Error ? error.message : error})`
    );
    return false;
  }
  if (response.status !== 200) {
    console.error(`${url}: HTTP ${response.status} before Lighthouse; refusing to audit it.`);
    return false;
  }
  return true;
}

function findFreePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.unref();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      const freePort = typeof address === 'object' && address ? address.port : 0;
      probe.close((error) => {
        if (error) reject(error);
        else if (freePort) resolve(freePort);
        else reject(new Error('could not determine a free port'));
      });
    });
  });
}

async function waitForServer(serverPort, serverBase, getServerError) {
  const url = `http://127.0.0.1:${serverPort}${serverBase === '/' ? '/' : `${serverBase}/`}`;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const error = getServerError();
    if (error) throw new Error(`static server failed to start: ${error.message}`);
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      /* retry */
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`static server did not start at ${url}`);
}
