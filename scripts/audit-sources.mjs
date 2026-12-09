/**
 * Read-only citation reachability audit. It verifies that every published
 * evidence entry in the public artifact's academies has a resolvable URL/DOI
 * and records the access outcome per source:
 *
 *   live / live-verified  — the URL answered and (if present) Crossref matched
 *   metadata-only         — the URL is access-limited, but DOI metadata verified
 *   blocked / gone / unreachable / error-status / doi-unverified — blocking
 *
 * It cannot prove that a source supports every sentence in a lesson; that
 * remains an editorial review responsibility.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { readAcademyConfigs } from './lib/academy-config.mjs';
import { classifySource } from './lib/source-status.mjs';

const root = process.cwd();
const includeQa = process.argv.includes('--all');
const failures = [];
const rows = [];

async function fetchWithRetry(url, options = {}) {
  let lastError;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      return await fetch(url, { ...options, signal: AbortSignal.timeout(25_000) });
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

function listMarkdown(directory) {
  let entries;
  try {
    entries = readdirSync(directory, { withFileTypes: true });
  } catch {
    return [];
  }
  const files = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...listMarkdown(absolute));
    else if (entry.isFile() && entry.name.endsWith('.md')) files.push(absolute);
  }
  return files;
}

const configs = await readAcademyConfigs(root);
for (const config of configs) {
  if (!includeQa && config.release !== 'public') continue;
  const directory = path.join(root, 'academies', config.folder, 'content', 'evidence');
  for (const absolute of listMarkdown(directory)) {
    const raw = readFileSync(absolute, 'utf8');
    const frontmatter = raw.match(/^---\n([\s\S]*?)\n---/)?.[1];
    if (!frontmatter) {
      failures.push(`${absolute}: missing frontmatter`);
      continue;
    }
    const data = parse(frontmatter);
    if (data?.status !== 'published') continue;
    if (!data?.url) {
      failures.push(`${absolute}: missing url`);
      continue;
    }
    let status;
    let fetchError;
    try {
      const response = await fetchWithRetry(data.url, {
        redirect: 'follow',
        headers: { 'User-Agent': 'Athena source audit' }
      });
      status = response.status;
    } catch (error) {
      fetchError = error instanceof Error ? error.message : String(error);
    }

    let crossref = '';
    let crossrefOk = false;
    if (data.doi) {
      try {
        const response = await fetchWithRetry(
          `https://api.crossref.org/works/${encodeURIComponent(data.doi)}`
        );
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const payload = await response.json();
        const message = payload.message;
        crossref = `${message.title?.[0] ?? 'untitled'} — ${message.DOI}`;
        crossrefOk = message.DOI === data.doi;
        if (!crossrefOk) fetchError = 'Crossref DOI mismatch';
      } catch (error) {
        fetchError = `Crossref lookup failed (${error instanceof Error ? error.message : error})`;
      }
    }

    const classification = classifySource({
      status,
      doi: data.doi,
      crossrefOk,
      fetchError: fetchError && !data.doi ? `URL request failed (${fetchError})` : fetchError
    });
    // A live URL with a Crossref mismatch must still block.
    const blocking =
      data.doi && crossref && classification.outcome === 'live' && crossrefOk === false
        ? true
        : classification.blocking;
    if (blocking) {
      failures.push(`${data.id}: ${classification.outcome} (${classification.reason})`);
    }
    rows.push({
      academy: config.slug,
      id: data.id,
      url: data.url,
      http: status ?? null,
      doi: data.doi ?? '',
      crossref,
      outcome: classification.outcome,
      blocking
    });
    console.log(
      `${data.id} | ${classification.outcome} | HTTP ${status ?? 'n/a'}${crossref ? ` | Crossref ${crossref}` : ''}`
    );
  }
}

const counts = rows.reduce((result, row) => {
  result[row.outcome] = (result[row.outcome] ?? 0) + 1;
  return result;
}, {});

mkdirSync('artifacts', { recursive: true });
writeFileSync(
  'artifacts/source-audit.json',
  `${JSON.stringify({ checkedAt: new Date().toISOString(), includeQa, counts, rows }, null, 2)}\n`
);

console.log(`\n${rows.length} published sources checked; ${failures.length} blocking failure(s).`);
for (const [outcome, count] of Object.entries(counts)) {
  console.log(`  ${outcome}: ${count}`);
}
if (failures.length > 0) {
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log('Every audited source is reachable, metadata-verified, or explicitly metadata-only.');
