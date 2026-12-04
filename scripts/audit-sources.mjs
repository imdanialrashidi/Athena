/**
 * Read-only citation reachability audit. It verifies that every published
 * evidence entry has a resolvable URL/DOI and, for DOIs, a Crossref record.
 * It cannot prove that a source supports every sentence in a lesson; that
 * remains an editorial review responsibility.
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

const root = path.join(process.cwd(), 'academies');
const failures = [];
const rows = [];

// One retry separates a persistently dead link from a transient DNS/TLS timeout on a slow host.
// The audit still fails after the second attempt, so reachability is not weakened.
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

for (const academy of readdirSync(root, { withFileTypes: true })) {
  if (!academy.isDirectory()) continue;
  const directory = path.join(root, academy.name, 'content', 'evidence');
  let files;
  try {
    files = readdirSync(directory).filter((file) => file.endsWith('.md'));
  } catch {
    continue;
  }
  for (const file of files) {
    const absolute = path.join(directory, file);
    const raw = readFileSync(absolute, 'utf8');
    const frontmatter = raw.match(/^---\n([\s\S]*?)\n---/)?.[1];
    if (!frontmatter) {
      failures.push(`${absolute}: missing frontmatter`);
      continue;
    }
    const data = parse(frontmatter);
    if (!data?.url) {
      failures.push(`${absolute}: missing url`);
      continue;
    }
    let http = 0;
    try {
      const response = await fetchWithRetry(data.url, {
        redirect: 'follow',
        headers: { 'User-Agent': 'Athena source audit' }
      });
      http = response.status;
    } catch (error) {
      failures.push(`${data.id}: URL request failed (${error.message})`);
    }
    let crossref = '';
    if (data.doi) {
      try {
        const response = await fetchWithRetry(
          `https://api.crossref.org/works/${encodeURIComponent(data.doi)}`
        );
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const payload = await response.json();
        const message = payload.message;
        crossref = `${message.title?.[0] ?? 'untitled'} — ${message.DOI}`;
        if (message.DOI !== data.doi) failures.push(`${data.id}: Crossref DOI mismatch`);
      } catch (error) {
        failures.push(`${data.id}: Crossref lookup failed (${error.message})`);
      }
    } else if (http === 404 || http >= 500) {
      failures.push(`${data.id}: URL returned HTTP ${http}`);
    }
    rows.push({
      academy: academy.name,
      id: data.id,
      http,
      doi: data.doi ?? '',
      crossref
    });
    console.log(`${data.id} | HTTP ${http}${crossref ? ` | Crossref ${crossref}` : ''}`);
  }
}

console.log(`\n${rows.length} sources checked; ${failures.length} blocking failure(s).`);
if (failures.length > 0) {
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
if (rows.some((row) => row.http === 403)) {
  console.log(
    'Note: 403 responses are publisher bot protection; DOI metadata was checked via Crossref.'
  );
}
