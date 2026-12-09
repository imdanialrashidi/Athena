# Verification evidence

Latest release verification: **2026-12-08** (Asia/Tehran), engineering-review remediation; the 2026-12-05 MIDAS integration pass and the 2026-12-04 Logos-only section below are retained as historical evidence. Latest deployment run: **2026-12-02** (Asia/Tehran), GitHub Pages deployment pass; the mobile/copy and architecture batches and the deferred-findings batch **W1–W15** remain below as earlier executed evidence. Workspace: `/home/danial/Documents/GitHub/Athena-template`. Node **v26.13.1**, pnpm **12.22.0**, Chrome **158.0.8127.36** (channel `chrome`). Commit `06a8821` was pushed to `main` and deployed by run `46950684349`; the 2026-12-04 final content remains uncommitted and undeployed.

This document records what was actually executed and what remains unproven. The policy is in [`QUALITY.md`](QUALITY.md). Sections marked **historical** are retained for the record; where their counts conflict with the 2026-12-04 evidence, the current section above them wins.

## 2026-12-08 engineering-review remediation

Every finding in [`ENGINEERING-REVIEW.md`](ENGINEERING-REVIEW.md) was addressed; the finding-by-finding
change and test map is [`REMEDIATION-2026-12-08.md`](REMEDIATION-2026-12-08.md). This pass ran against
the uncommitted working tree on baseline `c8d316a`; nothing was committed, pushed, deployed, or
published.

**Changed contracts:** offline publication now uses digest-pinned pack caches plus a worker-readable
pointer; mutable data/search files are network-first; readiness requires a controlling worker and a
verified pack. Backup export is a single read transaction and replacement creates a transactional
restore point plus a concurrency signature; historical single-academy full files use an explicit
extraction flow. Review/attempt transactions enforce session slot, kind, mode, item, cursor and the
day's new-card budget; session start/finish and reconciliation are transactional. Multi-step drafts are
persisted before feedback in a new v3 `drafts` table. Holdout metrics are bounded to the current bank.
Search applies one 0/1/2+ policy and scopes before truncating. Progress reads a lightweight projection
and per-academy catalog shards. The public verifier parses configs independently and checks exact sets,
QA exclusion and manifest digests. Source audit outcomes and Lighthouse medians are now classified and
computed per metric.

| Command (cwd = repository root)                                          | Result                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm content:validate`                                                  | **exit 0**; 3 academies (Logos, Midas, QA fixture), 1,021 concepts, 3,085 cards, 811 exercises, 120 holdouts.                                                                                                                                                                                           |
| `pnpm check`                                                             | **exit 0**; 156 files, 0 errors, 0 warnings, 10 hints.                                                                                                                                                                                                                                                  |
| `pnpm lint`                                                              | **exit 0**.                                                                                                                                                                                                                                                                                             |
| `pnpm format:check`                                                      | **exit 0**.                                                                                                                                                                                                                                                                                             |
| `pnpm test`                                                              | **exit 0**; 176 tests across 27 files, including offline race/abort/eviction, slot and budget invariants, restore point/concurrent write/legacy extraction, writer→schema boundaries, v3 migration repair, search policy, destinations, drafts, keyboard guard, SVG allowlist and source-status matrix. |
| `BASE_PATH=/Athena-template SITE_URL=https://example.invalid pnpm build` | **exit 0**; 1,859 pages, Pagefind 1,727 pages, two offline manifests with SHA-256 rows (Logos 3,052 files/71.87 MiB; Midas 2,636 files/52.37 MiB), 1,872 catalog links and 94,776 internal links checked.                                                                                               |
| `BASE_PATH=/Athena-template pnpm verify:public`                          | **exit 0**; exact public set in routes/data/catalog/manifests; QA academy absent from routes/data/catalog/manifests/HTML; digest-pinned in-base manifest rows; base path and Persian/RTL PWA scope.                                                                                                     |
| `BASE_PATH=/Athena-template pnpm audit:bundle`                           | **exit 0**; interaction-inclusive gzip: settings 63.9/90, review 69.4/75, practice 61.6/65, concept 16.5/40, path 15.9/40; runtime data within new budgets (progress 463.9/512 KiB Logos, 337.3/512 Midas; catalog shards 739/1024 and 502/1024); shared offline bytes 8.54 MiB reported.               |
| `pnpm test:e2e`                                                          | **exit 0**; **84/84 passed in 10.9 min** (journey, interactions, settings, axe/overflow, offline, isolated-artifact update, review recovery, Today/Midas/QA, keyboard, drafts, notes, mistake destinations) on the QA build at `/athena/`.                                                              |

Not executed in this pass: `pnpm audit:perf` (three-run Lighthouse medians), `pnpm audit:sources`
(network source audit), `pnpm audit:visual`, Firefox/Safari, physical devices and screen readers.
Source classification and median math are unit-tested, but the network/profiling claims remain
unproven until those lanes run.

### Residual limitations (2026-12-08)

- **Offline bytes:** shared immutable bytes remain duplicated in each academy pack by design (8.54 MiB
  across the two current packs), measured by `audit:bundle`; refcounted deduplication is an explicit
  deferred decision.
- **Pre-pointer offline packs:** a legacy pack is adopted only when its hash matches and files verify;
  otherwise re-download is required. Partial legacy caches are never served.
- **Holdout evidence:** the bank remains static and presentational; rubric outcomes are self-assessed
  and reported separately. Retiring a bank item is measured against the current bank, but a resumed
  in-flight assessment is not a security boundary.
- **Editorial/device/performance:** native Persian human proof, complete citation reading, real
  devices, screen readers, reduced-motion inspection, field INP and Lighthouse medians were not run in
  this pass.
- **Mixed-version offline:** online pages read current network data while a pack upgrades; offline they
  read one internally compatible pack. Cross-academy offline results mark undownloaded destinations,
  but a link that the user forces from history can still land on the offline fallback. The combined
  Logos-V1 + Midas-V2 disconnected browser script was not executed; pointer selection and network-first
  behavior are unit/artifact-tested.
- **CI lanes:** no browser lane was added to CI; deterministic build/unit gates stay in CI while browser,
  axe, source and Lighthouse lanes remain local release evidence.

## 2026-12-05 MIDAS integration and content release

MIDAS was added as a second public academy and populated against the complete 500-target curriculum. Logos was not edited. This pass ran against the uncommitted working tree; nothing was committed, pushed, opened as a PR, deployed or released.

**Published inventory from `pnpm content:validate`:** Midas has **12 categories, 500 concepts, 1,524 cards, 280 ordinary exercises, 60 holdouts (48 objective + 12 rubric-scored free-response), 50 scenarios, 12 paths, 51 evidence records, 30 comparisons, 24 playbooks, 24 challenges and 30 dossiers**. Logos remains 13/520/1,560/530/60/40/10/467/30/15/14/30.

| Command (cwd = repository root)                                                    | Result                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm content:validate`                                                            | **exit 0**; 2 academies, 1,020 concepts, 3,084 cards, 810 exercises, 120 holdouts; Midas exactly 500/500 manifest concepts, 0 duplicate IDs, 0 broken references, all five card kinds, every comparison linked to a non-holdout practice exercise.                                                                                                                                            |
| `BASE_PATH=/Athena-template SITE_URL=https://imdanialrashidi.github.io pnpm build` | **exit 0**; **1,859 pages**; Pagefind **1,727 pages**; **two offline manifests** — Logos 3,044 files/70.67 MiB/hash `0633f865b3c1b1c9`, Midas 2,628 files/51.48 MiB/hash `9a3cc529fa412733`; 1,872 catalog links and 94,774 internal links checked.                                                                                                                                           |
| `BASE_PATH=/Athena-template node scripts/verify-public-build.mjs`                  | **exit 0**; **18/18 checks**; public manifests match the two public configs; both Today pages, catalog entries, Pagefind, no design gallery, 0 escaped base links, Persian/RTL PWA scope.                                                                                                                                                                                                     |
| `BASE_PATH=/Athena-template node scripts/audit-bundle.mjs`                         | **exit 0**; both academies' Today 15.1 KiB, settings 83.1/90, review 67.3/75, practice 57.6/65; first concept 16.4/40, first path 15.6/40 (KiB gzip).                                                                                                                                                                                                                                         |
| `pnpm check`                                                                       | **exit 0**; 131 files, 0 errors, 0 warnings, 8 hints.                                                                                                                                                                                                                                                                                                                                         |
| `pnpm lint`                                                                        | **exit 0**; no errors/warnings.                                                                                                                                                                                                                                                                                                                                                               |
| `pnpm format:check`                                                                | **exit 0**; all matched files formatted.                                                                                                                                                                                                                                                                                                                                                      |
| `pnpm test`                                                                        | **exit 0**; **110 tests / 17 files passed** in 4.71 s, including the updated two-academy inventory assertion and negative content fixtures.                                                                                                                                                                                                                                                   |
| `pnpm test:e2e`                                                                    | **exit 0**; **66/66 passed** in 5.8 min on the QA build at `/athena/`: axe light/dark, five overflow widths, hub+Logos+MIDAS journeys, review reveal/rating, practice/scenario, search, settings/backup, offline/failed-download/update.                                                                                                                                                      |
| `node artifacts/midas/audit-sources-midas.mjs`                                     | **exit 0**; **51 records checked, 0 blocking failures**; 33 HTTP 200 and 18 publisher 403 access limits; DOI records checked through Crossref where present. This is a MIDAS-scoped audit, not a claim that every interpretation was read.                                                                                                                                                    |
| `node artifacts/midas/negative-checks.ts`                                          | **exit 0**; a temporary copy rejected a duplicate concept ID, a broken card reference, an invalid correct-option ID and a shortened/malformed concept body with the expected validator errors. Live content was not modified.                                                                                                                                                                 |
| Browser check (`artifacts/midas/public-browser-check.mjs`)                         | **exit 0**; hub, both Today pages, library, category, concept, path, review, practice, scenario, comparison, dossier, playbook, challenges, evidence, search and settings all HTTP 200 at 1440; no horizontal overflow at 1440/390; axe on Today/concept/practice 0 violations; 0 console errors; hub shows both academies; search returns MIDAS results; MIDAS offline manifest 2,628 files. |
| Review/practice journey (`artifacts/midas/journey-check.mjs`)                      | **exit 0**; reveal-before-rating holds, rating changes the card and resumes after reload; an objective practice item grades correctly; no console errors.                                                                                                                                                                                                                                     |

**Independent review:** a fresh-context editorial review read 24 concepts, 28 exercises, 2 scenarios, 2 comparisons, 2 dossiers, 2 playbooks, 2 challenges, 2 paths and 32 evidence files. It found two arithmetic/answer-key blockers (income-statement removal logic; clinic dossier payback/pessimistic case), path/holdout coverage gaps, jurisdiction/source-attribution overreach and minor editorial issues. Repairs were applied: income-statement and dossier arithmetic corrected; paths now follow full module sequences after the path contract cap was raised to 120; 12 rubric-scored free-response holdouts were added, replacing one objective item per domain (60 total); UK guidance is now explicitly non-Iranian law; value-creation uses contribution margin; source support for financial statements was strengthened with a verified OpenStax chapter; OPS/WEA/AUT methods are explicitly labelled original practical rules; minor grammar/wording/date/hypothetical-label issues were fixed. The second independent re-review confirmed the blocker fixes and found four remaining issues: P05 included extra FIN-04/05/06 concepts, the holdout bank was 72 rather than the canonical 60, the finance free-response holdout sample had wrong net-need arithmetic, and C13 lacked inflation/TVM evidence IDs. These were repaired: P05 now has exactly the required 60 concepts; the 12 free-response holdouts replaced one objective item per domain so the bank is 60 (48 objective + 12 rubric-scored); the finance sample now computes net needs of 75/180 million and 0.32 months of coverage; C13 cites the inflation and TVM sources. The technical review confirmed the public build, isolation, content contracts and negative controls, but correctly noted that the working `dist/` had been overwritten by the E2E QA build; the public build was rebuilt and re-verified afterwards. Residual items are listed below and in the final report.

### Residual limitations (2026-12-05)

- **No native-human Persian proof.** The editorial passes are independent AI reviews plus automated checks; a native Persian human editor did not read the final corpus.
- **No learner-outcome study.** Completion, retention, transfer and business outcomes were not measured.
- **Holdouts are static and presentational.** Objective items are auto-scored; 12 free-response items use rubric self-assessment and are reported separately. This is not a security boundary.
- **Source depth.** 18 of 51 records are publisher 403 access limits; R04 is abstract-only. Some sources support general principles rather than every detailed technique; this is disclosed in evidence limitations. No fabricated citations or inaccessible full texts are claimed.
- **Delegated authoring.** Isolated content batches were written under a fixed manifest/style contract and assembled by one primary writer; stratified review did not read every sentence.
- **Scope.** Only MIDAS was populated; Logos content and IDs were preserved. Two integration tests and the public verifier were updated for the second public academy; no check was removed.
- **Environment.** Browser checks used Chrome/Chromium; no real device, screen reader, field INP, deployment or commit was made.

## 2026-12-04 final Logos curriculum release (historical Logos-only build)

The counts in this section describe the one-public-academy build at that date; the 2026-12-05 section above supersedes the public-academy count and E2E result.

Final content inventory from the authoritative validator: **13 categories, 520 concepts, 1,560 cards, 530 ordinary exercises, 60 holdouts, 40 scenarios, 30 comparisons, 30 dossiers, 15 playbooks, 14 challenges, 10 paths, and 467 evidence records**. All 520 planned manifest keys are mapped one-to-one to published lessons across the 14 domains. This pass ran against the uncommitted working tree; nothing was committed, pushed, or deployed.

| Command                                 | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm content:validate`                 | **exit 0**; 1 academy, 520 concepts, 1,560 cards, 530 exercises, 60 holdout items; full inventory 13/520/1,560/530/60/40/10/467/30/15/14/30 (categories/concepts/cards/exercises/holdouts/scenarios/paths/evidence/comparisons/playbooks/challenges/dossiers).                                                                                                                                                                                                       |
| `BASE_PATH=/Athena-template pnpm build` | **exit 0**; **1,139 pages**; Pagefind **1,072 pages**; **one offline manifest** (2,353 files, **64.29 MiB**, hash `6456b1226296db10`); **1,139 catalog links** and **52,225 internal links** checked.                                                                                                                                                                                                                                                                |
| `pnpm verify:public`                    | **exit 0**; **14/14 checks**; detected base `/Athena-template`; one public offline manifest; 0 escaped base-path links; no QA gallery or retired academy entries; Persian/RTL PWA scope.                                                                                                                                                                                                                                                                             |
| `pnpm audit:bundle`                     | **exit 0**; Today **15.1 KiB**; settings **83.1/90**; review **67.3/75**; practice **57.6/65**; first concept **16.4/40**; first path **15.6/40** (KiB gzip).                                                                                                                                                                                                                                                                                                        |
| `pnpm test:e2e`                         | **exit 0**; **65/65 passed** in **4.8 min** on the QA build at `/athena/`: 32 axe light/dark checks, 5 overflow widths, 1 library filter, 9 interaction, 7 journey, 1 review recovery, 1 settings, 6 offline, 1 update; 1 worker, Chrome channel.                                                                                                                                                                                                                    |
| `pnpm test`                             | **exit 0**; **110 tests / 17 files passed** in 4.76 s, including dossier schema, content graph, publication, storage, backup, offline-manifest, and negative content fixtures.                                                                                                                                                                                                                                                                                       |
| `pnpm audit:sources`                    | **exit 0**; **467 records checked, 0 blocking failure(s)**; 23 publisher HTTP 403 responses were left as Crossref-verified access limits. Two 404s were fixed by correcting the SEP slug to the canonical live entry (`logos.source.sep-classical-logic`, `logos.source.sep-principle-of-sufficient-reason`); claims unchanged. `logos.source.nist-ai-600-1` had its DOI normalized to Crossref’s lowercase form. Four records use dated Internet Archive snapshots. |
| `pnpm audit:perf`                       | **exit 0**; Today median performance **98**, LCP **1.95 s**, CLS **0.000**, TBT **0 ms**; first concept **99**, LCP **1.65 s**, CLS **0.000**, TBT **0 ms**. Lab medians; field INP unavailable.                                                                                                                                                                                                                                                                     |
| `pnpm format` then `pnpm format:check`  | **exit 0**; repository formatted and check clean after the final documentation edits.                                                                                                                                                                                                                                                                                                                                                                                |

### Residual limitations (2026-12-04)

- **No native-human Persian proof.** The editorial passes were independent AI reviews; a native Persian human editor did not read the final corpus.
- **The static holdout bank is not secret.** All 60 holdouts are objective and shipped in a static JSON asset. The UI excludes them from ordinary practice and search, but the separation is presentational, not a security boundary. Open-response holdouts are not supported.
- **No learner-outcome study.** Completion, retention, transfer, and learning gains were not measured; the release proves content and runtime contracts, not efficacy.
- Publisher full texts behind 403/paywalls were not read end-to-end; reachability and DOI metadata are verified, not every interpretation. Four live pages were unreachable and are inspected through dated archive snapshots.
- Ten guided paths cover 129 of 520 concepts; per-concept prerequisites are not enforced by the app.
- Performance is lab Lighthouse data only. No field INP, real-device/PWA installation, or screen-reader session was run.

## 2026-12-03 Logos curriculum checkpoint (historical)

The local Logos library contains 264 of 520 planned concepts; POL and ECO meet their full quotas. The non-root production build emitted 548 pages and indexed 513. The verified complete offline manifest contains 1,161 files and 29.67 MiB. The 264-lesson QA build passed all 65 Playwright tests. The unit and integration suite passed with 107 tests and pins the 264-lesson inventory. Source reachability covers all 232 records; four blocked pages use dated Internet Archive snapshots and 403 publisher responses are verified through Crossref where applicable. The change remains in the workspace with no commit, push or deploy. Superseded by the 2026-12-04 release entry above; see the [Logos final report](LOGOS-CONTENT-REPORT.md) for the completed evidence.

## 2026-12-02 GitHub Pages deployment pass

Objective: make the default `https://imdanialrashidi.github.io/Athena/` deployment automatic, base-correct, and independent of checks that cannot decide whether the static artifact is deployable. No custom domain or `CNAME` was added.

### Root cause of the previous failures

Runs `46944478398` and `46947485605` failed only at `Lighthouse performance budget`; content validation, type check, lint, formatting, unit/integration tests, Playwright, the production build, public verification, and the bundle budget had already passed. `scripts/audit-performance.mjs` discovered pages from `dist/data/catalog.json`, whose URLs already include the base (`/Athena/logos/...`), and then prepended the base a second time. It requested `http://127.0.0.1:<port>/Athena/Athena/logos/...` (HTTP 404) and exited before auditing the concept page. The audit and public verifier also defaulted to the retired `/Athena-template` base. Separately, the Pages workflow was manual and reused the full CI pipeline, so Chromium and Lighthouse were part of the deploy gate.

### Landed

| Area           | Change                                                                                                                                                                                                                                                                                                           | Evidence                                                                      |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Base detection | `scripts/lib/base.mjs` reads the base recorded in the offline manifest, with the root HTML asset URL as fallback. `postbuild`, `verify:public`, `audit:bundle`, and `audit:perf` use it; `BASE_PATH`/`AUDIT_BASE` still override.                                                                                | No-env verification detected `/Athena`; performance audit reached both pages. |
| Audit fix      | `pageUrl()` strips the discovered page URL's base exactly once before starting the local server.                                                                                                                                                                                                                 | Both Lighthouse pages returned 200 and passed.                                |
| Deploy         | `.github/workflows/pages.yml` deploys on pushes to `main` and manual dispatch. It runs the deterministic gate, builds the Pages artifact, uploads it, deploys with only `pages: write`/`id-token: write`, then probes the live home page, manifest, service worker, and `/logos/`. Docs-only pushes are skipped. | Run `46950684349`: build 52s, publish 14s, conclusion success.                |
| CI             | `.github/workflows/ci.yml` runs the same deterministic checks for pull requests and manual runs, with no Pages permissions and no Playwright/Lighthouse stage. Browser, accessibility, visual, source, and Lighthouse audits remain local release checks.                                                        | Run `46952467533`: 45s, conclusion success.                                   |
| Docs           | README, `ARCHITECTURE.md` §10, and `QUALITY.md` now describe the automatic default-domain deployment, the base detector, and the PR/deploy/local lanes.                                                                                                                                                          | This document; formatting check.                                              |

### Executed commands

| Command                                                                   | Result                                                                                                                                                                                                                            |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BASE_PATH=/Athena SITE_URL=https://imdanialrashidi.github.io pnpm build` | **exit 0**; 43 pages; Pagefind 23 pages; one offline manifest (142 files, 3.17 MiB, hash `a1c21299bb553eb6`); 33 catalog links and 1,737 internal links checked.                                                                  |
| `node scripts/verify-public-build.mjs` (no `BASE_PATH`)                   | **exit 0**; detected base `/Athena`; 14/14 checks passed, including no escaped root links and PWA scope `/Athena/`.                                                                                                               |
| `node scripts/audit-bundle.mjs` (no `BASE_PATH`)                          | **exit 0**; 6 pages under budget: Today 15.0 KiB, settings 83.1/90, review 67.3/75, practice 57.6/65, first concept 16.4/40, first path 15.6/40 (KiB gzip).                                                                       |
| `node scripts/audit-performance.mjs` (no `AUDIT_BASE`)                    | **exit 0**; Today median performance 100, LCP 1.50s, CLS 0.000, TBT 0 ms; first concept 99, LCP 1.65s, CLS 0.000, TBT 0 ms.                                                                                                       |
| `pnpm verify`                                                             | **exit 0**; content validation, `astro check`, ESLint, Prettier, 107 unit/integration tests (16 files), and a root-base build.                                                                                                    |
| `pnpm test:e2e`                                                           | **65/65 passed** in ~3.2 min: axe light/dark across 16 screens, five overflow widths, journeys, offline/failed-download/404/update, settings, review recovery.                                                                    |
| GitHub Actions run `46950684349`                                          | **success**; all build steps green; `Deploy to GitHub Pages` reported success; smoke test printed `GitHub Pages is live at https://imdanialrashidi.github.io/Athena/`.                                                            |
| GitHub Actions CI run `46952467533`                                       | **success** in 45s; content validation, `astro check`, ESLint, Prettier, 107 tests, build at `/Athena`, public verification, and bundle budget all green.                                                                         |
| Live Chromium smoke (Playwright, local Chrome)                            | **exit 0**; home title `امروز · Logos`, concept title `ساختار استدلال`, 37 base-aware links, 0 stray root links, 0 horizontal overflow at 390px, no failed requests or console errors; live desktop/mobile screenshots inspected. |

Live probes after deployment: home, `/manifest.webmanifest`, `/sw.js`, `/logos/`, and `/logos/learn/concept/argument/` all returned HTTP 200 with the expected content types; the academy page title was `امروز · Logos`.

### Residual

- Browser and Lighthouse checks are intentionally not part of the GitHub deploy gate, so a green Pages run is not evidence for A1, A2, or A7 by itself. The local `pnpm test:e2e` and `pnpm audit:perf` results above are the current evidence.
- The Playwright run used local Chrome, not the GitHub runner. No real-device or screen-reader pass was repeated in this round.
- The deployment uses the default GitHub Pages domain. No custom domain, `CNAME`, CDN override, or preview environment was configured.

## 2026-12-02 mobile and copy pass

A design and copywriting review with a phone-first pass. Nothing was committed,
pushed, or deployed.

| Area                | Landed change                                                                                                                                                                                                                                                                                                                                                                                                           | Evidence                                                                                       |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Theme control       | The toggle names the mode it switches to (حالت تاریک / حالت روشن) with the matching sun/moon icon, in the sidebar, the mobile More panel, the offline page, and the hub.                                                                                                                                                                                                                                                | Desktop/mobile screenshots; `pnpm test:e2e` theme-persistence test; computed labels inspected. |
| Settings theme      | The segmented control says روشن / تاریک / سیستم and stays in sync with the header toggle in both directions.                                                                                                                                                                                                                                                                                                            | Header-toggle and settings-toggle interaction check; keyboard/a11y suite.                      |
| Mobile navigation   | `labels.mobile` shortens long academy labels for the five-column bottom bar (کتابخانه / مرور / تمرین); the More item now marks the current section and its active link.                                                                                                                                                                                                                                                 | 320/390/768 screenshots; no horizontal overflow; active-state inspection.                      |
| Mobile layout       | Fixed the 320px Today header collision, the clipped concept action row, the narrow mobile page title, and sub-44px targets (chips, TOC links, study tools, source link, review exit, segmented control, breadcrumbs, settings/progress disclosures).                                                                                                                                                                    | 320/390/768 screenshots; target-size audit; 5-width overflow E2E.                              |
| Copy and formatting | Year labels no longer use a thousands separator; English block titles sit at the RTL start; duplicate breadcrumb crumb removed; due-card wording unified; progress lead no longer claims an IQ score and the concept count uses Persian digits; Today CTA and duration match the review step; library and 404 empty/error copy clarified; command-palette duplicate clear icon removed; keyboard hints hidden on touch. | Page-by-page text review; screenshots; unit/E2E suite.                                         |
| Command palette     | The close control is a 44px icon button, result badges align in one column, and keyboard hints are desktop-only.                                                                                                                                                                                                                                                                                                        | 390 screenshots; palette Enter/Escape E2E.                                                     |

### Executed commands

| Command                 | Result                                                                                                                                                     |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm content:validate` | passed: 1 academy, 12 concepts, 36 cards, 17 exercises, 3 scenarios, 6 holdout.                                                                            |
| `pnpm check`            | 126 files, 0 errors, 0 warnings, 8 hints.                                                                                                                  |
| `pnpm lint`             | clean.                                                                                                                                                     |
| `pnpm format:check`     | clean.                                                                                                                                                     |
| `pnpm test`             | 107 tests / 16 files passed.                                                                                                                               |
| `pnpm test:e2e`         | 65/65 passed (~3.2 min): a11y light/dark across 16 page families, overflow at 320/390/768/1024/1440, journeys, offline, settings, review recovery, update. |
| `pnpm build:qa`         | 44 pages; 1 offline manifest (142 files, 3.17 MiB); 33 catalog links and 1,745 internal links checked.                                                     |
| `pnpm audit:visual`     | 140 screenshots at 320/390/768/1024/1440 in light and dark (`artifacts/screenshots/`).                                                                     |

### Residual

- Axe and visual capture ran in emulated Chrome; no real-device or screen-reader pass was repeated in this session.
- The concept article keeps the wider desktop prose column. The 68ch reading measure documented in `DESIGN.md` was not adopted here; it is a separate editorial decision.
- Inline text links inside tables and breadcrumbs keep their text box as the target; primary controls and navigation meet 44px.
- No commit, push, PR, deploy, or publish.

## 2026-12-02 architecture deepening batch

The eight candidates from the architecture review were implemented in the same
working tree; nothing was committed, pushed, or deployed. The changes are
contract-level, so `ARCHITECTURE.md` and `GLOSSARY.md` were updated with them.

| Area               | Landed change                                                                                                                                                                                                                                | Evidence                                                                                     |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Session lifecycle  | `advanceSession` and `sessionStage` are pure; storage writers advance inside the transaction; a self-assessed attempt waits for its rating; pending state derives from the attempt, so a reload resumes the rating instead of skipping it.   | `tests/unit/session.test.ts` (15), storage advance-at-rating case, free-response reload E2E. |
| Content URL        | `src/lib/content-url.ts` owns content paths, query builders, and parsers; catalog JSON emits base-aware URLs; palette/search/bookmarks use the same shape; postbuild verifies 33 catalog URLs.                                               | `tests/unit/content-url.test.ts` (7), palette base-path E2E, build catalog gate.             |
| Restore plan       | `planRestore` is the only target policy and `applyRestore` the only writer; the Settings island renders the plan and no longer re-derives compatibility.                                                                                     | `tests/integration/backup.test.ts` plan/apply case; settings E2E.                            |
| Publication policy | `selectPublished` filters published rows, partitions holdout, and reports published rows in disabled features; repository, validator, and inventory counts share it.                                                                         | `tests/unit/publish.test.ts` (4), content validation, inventory.                             |
| Content graph      | `buildContentGraph` provides by-id/by-slug indexes, relations, and path order; data-only page models drive concept, path, category, evidence, playbook, comparison, and scenario routes; two dead repository helpers were removed.           | `tests/unit/content-graph.test.ts` (6), build, full E2E.                                     |
| Offline lifecycle  | `src/engine/offline/protocol.ts` owns the record key, cache grammar, marker, and strict manifest reader; `storedDownloadState`/`downloadStatus` derive absent/ready/stale/evicted; the SW and Settings island share it.                      | `tests/unit/offline-manifest.test.ts` (6), 6 offline E2E.                                    |
| Academy document   | `academyChrome` is the pure nav/label/active/switcher model; `AcademyDocument` replaces the BaseLayout + AppShell pairing on 17 routes; mobile labels now use config labels.                                                                 | Typecheck, build, 17-route migration, mobile-label inspection in `dist/`.                    |
| Practice runner    | `planPractice`, `needsSelfRating`, and `attemptKey` move selection and attempt policy into `src/engine/practice/session.ts`; review and practice shuffles share `src/engine/seeded.ts`. The eight answer views still own transient UI state. | `tests/unit/practice.test.ts` (6), journey/interactions E2E.                                 |

### Executed commands

| Command         | Result                                                                                                                                          |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm verify`   | **exit 0**; content validation; `astro check` 126 files, 0 errors, 0 warnings, 6 hints; ESLint clean; Prettier clean; **107 tests / 16 files**. |
| `pnpm build`    | **exit 0**; 43 pages; Pagefind 23 pages; 1 offline manifest (142 files, 3.12 MiB); **33 catalog links** and **1,738 internal links** checked.   |
| `pnpm test:e2e` | **65/65 passed** (~3.2 min), including the new palette base-path and free-response reload tests.                                                |

### Residual

- The practice-runner renderer protocol is not fully collapsed: the session/selection policy is in the engine, but the eight answer views still carry their own `pending/submitted/error` transients. A follow-up can move that state into one hook without changing storage or session contracts.
- Lighthouse, visual capture, real-device, and screen-reader runs were not repeated for this batch; the earlier evidence is historical.
- No commit, push, PR, deploy, or publish was performed.

## 2026-12-02 deferred batch (W1–W15)

All 15 workstreams are **DONE**. W1–W13 and W15 changed source, tests, scripts, or configuration; W14 changed docs only. The commands in the next section were run against the final working tree before the W14 edits. The full E2E suite was run immediately after the final source changes, before this docs-only workstream; it was not re-run during W14. No Lighthouse or visual result is inherited from an earlier build as if it were current.

| ID  | Concrete change                                                                                                                                                                                                                                                                   | Evidence                                                                                                                                         |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| W1  | Offline download verifies each response body against the manifest `bytes` before `cache.put`; a mismatch throws `incomplete` and deletes the staged cache.                                                                                                                        | New `tests/unit/offline-manifest.test.ts` (3 tests); `pnpm test` 70/70.                                                                          |
| W2  | Service-worker navigation races the network against a 4 s timeout; any HTTP response, including 404/5xx, is returned untouched. Only a rejection/timeout falls back to content caches or the offline page.                                                                        | New offline test “an online 404 passes through instead of showing the offline fallback”; E2E 63/63.                                              |
| W3  | `cleanupOutdatedCaches()` and `clientsClaim()` are registered at module scope; the `SKIP_WAITING` message listener is retained, so an update still waits for consent.                                                                                                             | Static inspection of `src/sw.ts`; offline/update E2E titles listed below.                                                                        |
| W4  | `dueNow`/`dueNext24h` count only states whose `cardId` exists in the current academy cards, in both `metrics.ts` and `TodayStatus`; orphan states no longer inflate Today’s due counts.                                                                                           | New orphan-state unit case; “Today reads real due counts from local review states” E2E.                                                          |
| W5  | `MAX_BACKUP_BYTES` is 20 MiB; preview and import reject an oversized backup before any write; Settings uses the same constant in its copy. Export is not blocked, so the limit is a restore guard.                                                                                | Backup schema/integration boundary tests; 20 MB accepted just under, rejected just over.                                                         |
| W6  | `?focus=` bypasses `getActiveSession` and starts a free focused session even while a scheduled session is active; no cards for the concept falls back to the scheduled branch.                                                                                                    | “review focus starts a free focused session while a scheduled session is active” E2E.                                                            |
| W7  | Palette Enter navigates only when the search input has focus; a focused close/result control activates natively. Latin subtitles are wrapped in `bdi`.                                                                                                                            | “palette Enter on the focused close button closes without navigating” E2E; static `bdi` check.                                                   |
| W8  | Search uses a request-id ref and discards stale responses after every await; a visually hidden `role="status"` line announces loading/result/error, and the library filter count is `aria-live`.                                                                                  | Static inspection of `SearchPage.tsx`/`learn/index.astro`; search E2E still passes; no dedicated race or announcement test.                      |
| W9  | A failed multistep reflection save renders `role="alert"` next to the continue button and leaves retry enabled.                                                                                                                                                                   | Static inspection of `PracticeRunner.tsx`; multistep E2E happy path; the failed-save path is not separately exercised.                           |
| W10 | Postbuild fails on zero Pagefind pages or zero offline manifests; public verification derives slugs from manifests; bundle audit covers settings/review/practice and catalog concept/path; perf discovers pages, a free port, and reachability; CI builds at the repository base. | Build, verify 13/13, bundle 6 pages, current Lighthouse medians; CI inspected statically, not executed.                                          |
| W11 | The activity chart no longer claims `role="img"`; per-day `.sr-only` text remains. Library and category were added to axe and screenshot coverage; a filter test covers count and `aria-pressed`. The capture list is 14 families.                                                | 32 axe tests (16 screens × 2 themes), 5 overflow tests, 1 filter test; screenshots not re-run.                                                   |
| W12 | `stripBase()` was added to `src/lib/url.ts`; the seven islands use `withBase()`/`academyUrl()` and no longer re-derive `BASE_URL`.                                                                                                                                                | `pnpm check`; E2E runs at the `/athena/` base and covers the changed URLs.                                                                       |
| W13 | Removed `@fontsource-variable/vazirmatn`, the duplicate `public/fonts` WOFF2 copies (license kept), and the listed dead exports.                                                                                                                                                  | `pnpm install --frozen-lockfile` exit 0; no `/fonts/*.woff2` references in built HTML/CSS; fonts remain hashed under `_astro`; `pnpm build`.     |
| W14 | README reuse proof; VERIFICATION current counts and workstream record; ATHENA-SCOPE single-academy reconcile; DESIGN typography debt rule; ARCHITECTURE 20 MB limit, empty completed sessions, reconciliation, SW behavior, and first-load budgets; plan status tables.           | This document; targeted Prettier check and consistency grep (below).                                                                             |
| W15 | Queue tests pin exact due and round-robin order; FSRS tests pin the serialized `dueAt` and rating/preview parity; storage tests cover cursor conflicts and missing sessions; backup tests cover collisions for each guarded key type and a cross-academy attempt.                 | `tests/unit/queue.test.ts` (8), `tests/unit/fsrs.test.ts` (5), `tests/integration/storage.test.ts` (9), `tests/integration/backup.test.ts` (13). |

### Executed commands and results (2026-12-02)

| Command                                            | Result                                                                                                                                                            |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm test`                                        | **exit 0**; **70 tests / 12 files passed** in 3.06 s.                                                                                                             |
| `pnpm content:validate`                            | **exit 0**; Logos 3/12/36/17+6/3/2/4/2/4/3 (one public academy).                                                                                                  |
| `pnpm check`                                       | **exit 0**; 113 files, **0 errors, 0 warnings, 6 hints** (deprecation suggestions, not errors).                                                                   |
| `pnpm lint`                                        | **exit 0**.                                                                                                                                                       |
| `pnpm format:check`                                | **exit 0**; all matched files use the Prettier style.                                                                                                             |
| `BASE_PATH=/ pnpm build`                           | **exit 0**; **43 pages**; Pagefind **23 pages**; **1 offline manifest** (142 files, **3.11 MiB**, hash `dd1fed0a44e5c5a0`); **1,736 internal links** checked.     |
| `BASE_PATH=/ node scripts/verify-public-build.mjs` | **exit 0**; **13/13 checks passed**.                                                                                                                              |
| `BASE_PATH=/ node scripts/audit-bundle.mjs`        | **exit 0**; 6 pages under budget: Today 15.0 KiB, settings 82.1/90, review 67.0/75, practice 57.4/65, first concept 16.3/40, first path 15.5/40 (KiB gzip).       |
| `AUDIT_BASE=/ node scripts/audit-performance.mjs`  | **exit 0**; Today **100** / LCP **1.35 s** / CLS **0.000** / TBT **0 ms**; concept **99** / LCP **1.65 s** / CLS **0.000** / TBT **0 ms** (3-run mobile medians). |
| `pnpm test:e2e`                                    | **63/63 passed** (7 files). Run immediately after the final source changes and before the W14 docs edit; not re-run during W14.                                   |
| `pnpm exec playwright test --list`                 | 63 tests in 7 files (W14 composition check; no tests executed).                                                                                                   |
| `pnpm install --frozen-lockfile`                   | **exit 0**; lockfile up to date (supplementary W13 check).                                                                                                        |

**W14 docs checks.** `pnpm exec prettier --write` followed by `pnpm exec prettier --check` on the seven edited files → **exit 0**. The required consistency grep for the superseded counts and the removed academy name has no matches for the removed count strings; the remaining hits are intentional: the historical 170-screenshot record, the historical removed-academy editorial notes, and the labeled future/example mentions in `ATHENA-SCOPE.md`.

`pnpm audit:visual` was **not run** in this batch. `scripts/capture-screenshots.ts` now lists 14 screen families (today, library, category, concept, review, practice, progress, settings, search, evidence index, source detail, playbook index, comparison, path — 140 images at 5 widths × 2 themes); none were captured or inspected in W14.

## Verdict (updated 2026-12-04)

| Area                                                      | Status                                      | Basis                                                                                                                                                                                                                       |
| --------------------------------------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1 Engine reuse + public isolation                        | **passed**                                  | Glob registry; synthetic `beta` academy in the Vitest storage/backup suites; public-build script 14/14 and exactly one public manifest.                                                                                     |
| A2 Premium RTL/accessibility                              | **passed with recorded visual residual**    | 32 axe tests across 16 screens in both themes with 0 violations; 5 overflow tests (16 pages at 320/390/768/1024/1440); keyboard/focus E2E. Visual audit was not re-run this batch; the 2026-12-01 record is retained below. |
| A3 Learning engine/journeys                               | **passed**                                  | **110** unit/integration tests (17 files); **65** Playwright tests; real Logos content.                                                                                                                                     |
| A4 Content/sources/minimums                               | **passed with recorded editorial minors**   | Validator inventory 520/1,560/530/60; 467 source records checked with 0 blocking failures; independent editorial reviews recorded; no native-human Persian proof.                                                           |
| A5 Data integrity                                         | **passed**                                  | Transactions, idempotency, migration, backup roundtrip, invalid-input rejection, 20 MB boundary, rollback, synthetic-academy isolation.                                                                                     |
| A6 Static/offline/update/search                           | **passed**                                  | Public build at `/Athena-template`: 1,139 pages, Pagefind 1,072; one offline manifest (2,353 files, 64.29 MiB); E2E builds and serves the QA site at `/athena/`; offline/failed-download/404/old-version/update tests.      |
| A7 Release quality/performance/docs                       | **passed with residual environment limits** | Check/lint/format/tests/build; 3-run Lighthouse medians 98/99 with LCP 1.95/1.65 s; 6-page JS budget; docs reconciled. Pages deployment remains unexecuted.                                                                 |
| Independent technical review                              | **passed after changes (historical)**       | The 2026-12-01 two-round review found blockers/majors, which were repaired; it predates W1–W15 and does not re-review them.                                                                                                 |
| Field INP / real device / screen reader / live deployment | **unproven / unexecuted**                   | No field traffic, real-device, screen-reader, or deployment run.                                                                                                                                                            |

A required criterion is not claimed passed unless the evidence above executed successfully. Residual limitations are explicit.

## Content

- `pnpm content:validate` → **exit 0**. Inventory: Logos 3/12/36/17+6/3/2/4/2/4/3 (one public academy; Midas and the Aletheia QA fixture were removed).
- 12 concepts, 36 cards, 17 regular exercises, 6 holdout items, 3 scenarios, 2 paths, 4 evidence entries, 2 comparisons, 4 playbooks, 3 challenges; 96 unique content IDs; 0 broken references.
- Public build contains only Logos; `scripts/verify-public-build.mjs` confirms no retired-academy catalog entries, no `design/` route, exactly one offline manifest, base-aware root HTML, and PWA Persian/RTL/scope checks.
- `pnpm audit:sources` covers the 4 shipped sources (SEP Argument, SEP Fallacies, Bradford Hill 1965, Tversky & Kahneman 1974); DOI records match Crossref metadata, and publisher 403s are recorded as access limitations. It was not re-run for this docs batch; the content is unchanged. Details and metadata are in [`CONTENT-INVENTORY.md`](CONTENT-INVENTORY.md).
- **Historical editorial review (2026-12-01, before the Midas removal):** read all 191 Logos/Midas entities that existed at the time (190 at round 1). Round 1: 2 blockers, 4 major, 3 minor. Repairs: distinct compliance scenario replacing a duplicate; three comparison/exercise alignments; 56 redundant Midas ZWNJs removed; narrator voice normalized; source labels/provenance made explicit; three holdout items and four cards rewritten; six Persian defects fixed; Socratic exercise added; source metadata fixed. Round 2 re-audit: **all blockers and majors resolved**, validation 191 IDs / 520 refs / 0 broken. Residual minors: some holdout items still easier than ideal; 25/36 Midas cards lacked optional `sourceIds`; some background sources are broader than direct support; no native-human second proof; two publisher full texts not read. The Midas-specific rows are historical; the Logos findings still describe the shipped content.
- Actual inventory and review record: [`CONTENT-INVENTORY.md`](CONTENT-INVENTORY.md).

## Unit and integration

`pnpm test` → **exit 0**: **70 tests / 12 files passed** (3.06 s).

Covered: deterministic FSRS intervals/rating states and the W15 serialized-date/rating-preview parity; exact queue due order and round-robin order; grading and deterministic option order; normalization (Persian/Arabic/ZWNJ/digits); backup schema rejection, the 20 MB preview/import boundary, and collision checks per guarded key type; Dexie transactional writes, duplicate idempotency, stale cursor conflicts, missing sessions, and cross-academy attempts; migration v1→v2; backup roundtrip/rejection/injected-failure rollback; offline manifest byte mismatch and staged-cache cleanup; orphan due-state filtering; session reconciliation; and negative content-validation fixtures. The integration suite uses a temporary/synthetic invalid content root; no production content is mutated.

## Browser / E2E

`pnpm test:e2e` → **exit 0**: **63 tests passed** in 7 files (one worker, Chrome channel). This run happened immediately after the final source changes, before W14; it was not repeated during the docs edit. `pnpm exec playwright test --list` confirms the same 63-test composition.

Composition: 38 accessibility tests (32 axe + 5 responsive overflow + 1 library filter), 9 interaction tests, 7 journey tests, 6 offline tests, 1 review-recovery test, 1 settings test, and 1 update test.

Included:

- Hub → Today → concept → review reveal → rating → refresh resume; objective and free-response practice; scenario multi-step flow; real progress sample sizes; search normalization + local fallback label.
- Command palette keyboard/focus return; theme persistence; challenge status/reflection persistence.
- W4 Today due counts from real review states; W6 focused review with an active scheduled session; W7 palette Enter on the focused close button; W11 library filter count and `aria-pressed`; path progress at an academy-qualified URL.
- Settings: update learning limits, export, reset, valid restore, note/bookmark restore, invalid import rejection.
- Reuse isolation is no longer a browser test: the synthetic `beta` academy in the Vitest storage/backup suites proves that reviews, notes, preferences, and crafted backup keys never cross between academies.
- Offline: successful per-academy download; offline navigation; Persian fallback for an undownloaded academy; failed first download never says ready; failed update retains the previous complete cache/record; W2 online 404 passthrough.
- Update: new service worker waits; banner appears; active review session survives explicit update/reload; event count remains 1.
- Axe: 16 key screens × light/dark (32 tests) with zero violations; 5 viewport overflow tests at 320/390/768/1024/1440 covering all 16 pages.

## Accessibility

- Axe via @axe-core/playwright 4.14.1 (WCAG 2.2 A/AA tags) on 16 screens (Today, library, category, concept, review, practice, progress, settings, search, evidence index/detail, playbook index/detail, comparison, challenges, scenario) in both themes: **0 violations** (the suite asserts none, not only serious/critical).
- The activity chart no longer has a single `role="img"`; each day keeps visible labels and `.sr-only` review/attempt text, so the data is not colour-only.
- The search page has a visually hidden `role="status"` announcement, and the library filter summary is `aria-live`; the filter test verifies the visible count and `aria-pressed` state, not the spoken announcement.
- Keyboard/focus tested for theme, command palette (open/Escape/focus return), review rating buttons, and settings. Skip link and focus-visible styles inspected; not a full manual screen-reader audit.
- Responsive no-page-overflow checks passed at 320, 390, 768, 1024, 1440. The comparison table scrolls inside its labeled region, not the page; mobile table hint is shown.
- Residual: no NVDA/VoiceOver, browser zoom 200%, forced-colors, or real mobile screen-reader run. Contrast was checked by axe and token inspection, not a separate exhaustive visual review of every state.

## Visual audit

**2026-12-02 status: not re-run.** The capture script now lists 14 screen families × 5 widths × 2 themes = 140 images, but no screenshots were captured or inspected in this batch. Do not treat the list as executed coverage.

**Historical (2026-12-01, pre-cut):** `pnpm build:qa`, then `pnpm audit:visual` under `http://127.0.0.1:4173/athena/` recorded **170 screenshots** across 17 screen variants at five widths and two themes; the round also captured targeted review/practice/progress state shots. Representative final screens were inspected at all five widths and both themes: hub, Today, concept, review, practice, progress, settings, search, evidence, playbook, comparisons, scenario, and both academy variants. Material defects fixed during that audit: search input autofocus ring removed; comparison English subtitles hidden on narrow tables; Latin source title/question-mark bidi isolated; source subtitle aligned to the RTL reading start; long source titles now have Persian display text.

Remaining visual limitation from that round: not every one of the 170 images was individually pixel-reviewed; the audit covered all page families and every target width/theme combination, with full-size inspection of key screens. Full-page screenshots include the fixed mobile nav over content as a capture artifact; viewport checks are covered by the overflow tests. Artifacts are under `artifacts/screenshots/` (gitignored). The historical state shots include revealed review, next-card/rating state, practice feedback, and populated progress.

## Performance

### Current (2026-12-02, public build at base `/`)

Measured with `scripts/audit-performance.mjs` (3 mobile Lighthouse runs per page, median; Today and the first catalog concept discovered automatically):

| Page                    | Performance |        LCP |       CLS |      TBT |
| ----------------------- | ----------: | ---------: | --------: | -------: |
| Logos Today (`/logos/`) |     **100** | **1.35 s** | **0.000** | **0 ms** |
| Logos concept           |      **99** | **1.65 s** | **0.000** | **0 ms** |

- Targets: Performance ≥95, LCP ≤2.5 s, CLS ≤0.1. Both pages pass.
- First-load JS from the current bundle audit: settings **82.1 KiB** (budget 90), review **67.0** (75), practice **57.4** (65), Today **15.0** (measured, no separate cap), first concept **16.3** (40), first path **15.5** (40). The heavy storage/Dexie chunk stays dynamically imported until study tools are used.
- Service-worker precache: 59 entries, ~608.83 KiB (shell/assets/offline page), not per-academy content. The single per-academy offline manifest is 142 files, ~3.11 MiB, and is only downloaded on request.
- LCP is a lab measurement in this environment, not field data. **INP was not measured in the field**; TBT 0 ms is only a lab proxy. No claim is made that field INP ≤200 ms.
- Lighthouse reports and bundle/performance JSON are in `artifacts/` (gitignored).

### Historical (2026-12-01, base `/Athena-template`, pre-cut)

The earlier public build reported **99/99** Performance, LCP **1.65 s** on both pages, CLS **0.000**, TBT **0 ms**; first-load JS concept **16.2 KiB**, Today **15.3**, path **15.5**, library **14.4**; precache 58 entries ~621 KiB; per-academy manifests ~3.4 MiB each. Those numbers are superseded by the current table above.

## Build and static/base path

- Current public build: `BASE_PATH=/ pnpm build` → **exit 0**, **43 pages**, **Pagefind 23 pages**, single offline manifest (142 files, **3.11 MiB**, hash `dd1fed0a44e5c5a0`), **1,736 internal links** checked.
- `BASE_PATH=/ node scripts/verify-public-build.mjs` → **13/13 checks passed**: root index, service worker, PWA manifest, Pagefind index, no design gallery, exactly one public offline manifest, Logos Today, no retired catalog entries, no placeholder text, all HTML links inside the base, Persian/RTL manifest, base-aware scope, install icons.
- `BASE_PATH=/ node scripts/audit-bundle.mjs` → **passed** on 6 discovered pages (sizes above).
- `scripts/serve-static.mjs` serves the artifact; the E2E suite builds and serves the QA site at `/athena/`, which exercises the non-root base path.
- `scripts/postbuild.mjs` runs Pagefind, fails on a zero-page index, generates manifests, and checks internal links. The public build excludes the QA design gallery.
- GitHub Pages workflow exists (manual dispatch, least privilege, pinned actions); it was **not executed**, and nothing was deployed.

**Historical build (2026-12-01, pre-cut):** `BASE_PATH=/Athena-template SITE_URL=https://imdanialrashidi.github.io pnpm build` → 83 pages, 2 offline manifests (169 files each, ~3.40/3.42 MiB), 3,693 internal links. The QA build at that time produced 94 pages and 3 manifests. Superseded by the single-academy build above.

## Static quality gates

| Command                                     | Result                                        |
| ------------------------------------------- | --------------------------------------------- |
| `pnpm content:validate`                     | exit 0                                        |
| `pnpm check` (Astro/TS, 113 files)          | exit 0, 0 errors, 0 warnings, 6 hints         |
| `pnpm lint`                                 | exit 0, 0 errors/warnings                     |
| `pnpm format:check`                         | exit 0                                        |
| `pnpm test`                                 | exit 0, 70/70 (12 files)                      |
| `pnpm exec playwright test`                 | exit 0, 63/63 (7 files; batch run before W14) |
| Public build + verify + bundle + Lighthouse | exit 0; measurements above                    |

The 6 `check` hints are TypeScript/editor informational suggestions, not errors. The final check was repeated after the last source edits (the W14 docs edit changes no code).

## Reuse evidence (A1)

- Academy discovery stays glob-based (`academies/*/config.ts`); no engine file names an academy.
- With one public academy the root route renders an instant redirect into it, and the shell hides the switcher and the all-academy scopes from data (`academies.length`), not from a slug check. The public build confirms the redirect and the single offline manifest.
- Per-academy isolation is covered by the storage and backup integration suites, which seed a second synthetic academy (`beta`) and prove that reviews, notes, preferences, and crafted backup keys never cross between academies.
- `pnpm academy:new` scaffold was run against a temporary `scaffold-test` academy during the 2026-12-01 round, validated by the real validator, then removed. It refuses to overwrite and defaults to QA/draft. Not re-run in W14.

## Residual limitations / not claimed

1. **INP and field performance:** no real-user traffic; lab TBT/LCP only.
2. **Real-device/PWA installation:** tested in Chromium/Playwright, not iOS Safari/Android installed PWA; no push/background-sync features are promised.
3. **Screen reader:** no NVDA/VoiceOver session; automated axe plus keyboard/focus tests only.
4. **Visual:** the visual audit was **not re-run in this batch**. The current capture list is 14 families / 140 images and was not executed; the 2026-12-01 evidence is representative rather than exhaustive per-image inspection, and the UI changed afterwards (palette bdi, search/filter live regions, chart semantics, filter coverage). No real-device screenshot comparison was made.
5. **Source access:** paywalled/403 full texts were not read end-to-end; claims rely on DOI metadata/abstracts/live summaries. The source audit was not re-run in W14.
6. **Editorial:** no native-Persian human second proof; the independent editorial review is historical and predates the single-academy cut. Some source-concept mappings are background/further reading rather than direct experimental proof; the UI labels them accordingly.
7. **Deployment:** the GitHub Pages workflow is defined and static-build-ready but unexecuted; no commit/deploy was made.
8. **Independent technical review:** the fresh-context review is historical (2026-12-01). It found 4 blockers and 9 majors in round 1; all were repaired and re-audited in round 2, which found no functional blocker but one residual CI least-privilege major, which was subsequently reduced. That review does **not** cover W1–W15, which landed afterwards; no fresh independent re-review was run for this batch.
9. **Backup >20 MB:** export still works when current data exceeds the limit, but the resulting file is not restorable: preview and import enforce 20 MB. The limit is a deliberate restore guard, not truncation or silent data loss.
10. **Evidence provenance:** W14 is docs-only. The E2E (63/63), source audit, editorial review, and visual audit counts above are from their last runs, not re-executed during this docs edit; the nine build/test/audit commands in the 2026-12-02 table were executed against the final tree.

## Historical: UI and typography round (2026-12-01)

Owner brief: the Persian text weights looked wrong (especially headings and body), the product felt too complex, and only one academy should ship for testing. This round predates W1–W15; its counts are that round’s results, not current claims.

**What changed**

- Six type sizes and three weights replaced 36 ad-hoc `rem` sizes and five weights (including `550`/`650`). Headings are semibold (600), body is 400, controls are 500; nothing renders below 12 px. Legacy screen CSS still contains ad-hoc sizes and display clamps; that migration debt is now documented in `DESIGN.md` instead of being claimed solved.
- Reading body moved from 17 px / 1.90 to 17 px / 1.85, prose headings from 700 to 600, and `overflow-wrap: anywhere` became `break-word` so Persian words no longer split mid-word.
- Decorative English section overlines were removed; the Persian heading carries the label alone.
- Single academy: `academies/midas` and `academies/sample` were deleted. The root route redirects into the only academy through an accessible, `noindex` document with `lang="fa"`, a title, a visible fallback link, and an instant `location.replace`.
- Multi-academy chrome now hides itself from data: no switcher, no all-academy backup scope, no all-academy import target, no all-academy reset or search scope while only one academy exists.
- UX simplifications: Today became a single column (the duplicated aside, the long defensive note, and the second CTA were removed); the library lost the priority filter row and its duplicate "full search" header button; the practice page lost the explainer band that repeated its own CTA; the settings and progress explainers became disclosure sections; the sidebar lost the decorative network status and the repeated privacy footnote.

**Executed evidence for that round**

| Command                                                           | Result                                                                                       |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `pnpm content:validate`                                           | exit 0, inventory Logos 3/12/36/17/3/2/4/2/4/3/6                                             |
| `pnpm check`                                                      | exit 0, 0 errors, 0 warnings, 9 hints                                                        |
| `pnpm lint`                                                       | exit 0                                                                                       |
| `pnpm format:check`                                               | exit 0, all matched files use the style                                                      |
| `pnpm test`                                                       | exit 0, 41/41 unit and integration tests                                                     |
| `pnpm test:e2e`                                                   | exit 0, 55/55 Playwright tests (30 axe checks, 5 overflow widths, offline, settings, update) |
| `BASE_PATH=/Athena-template pnpm build`                           | exit 0, 43 pages, 1 offline manifest (141 files, 3.13 MiB)                                   |
| `BASE_PATH=/Athena-template node scripts/verify-public-build.mjs` | exit 0, every check passed                                                                   |
| `BASE_PATH=/Athena-template node scripts/audit-bundle.mjs`        | exit 0, 14.3–16.1 KiB gzip first-load JS against a 40 KiB budget                             |

**Known gaps in that round**

- The multi-academy hub, the switcher, and the all-academy scopes are still compiled but unrendered, so only their unit-level data paths are exercised. Re-adding a second academy means re-running the visual audit for the hub.
- `reuse.spec.ts` was deleted with the fixture; per-academy isolation is now proven in the Vitest storage/backup suites instead of the browser.
- Lighthouse was not re-run in that round; the earlier medians predate the typography change.

## Reproduction

```sh
pnpm install --frozen-lockfile
pnpm content:validate
pnpm check
pnpm lint
pnpm format:check
pnpm test
pnpm test:e2e
BASE_PATH=/ pnpm build
BASE_PATH=/ node scripts/verify-public-build.mjs
BASE_PATH=/ node scripts/audit-bundle.mjs
AUDIT_BASE=/ node scripts/audit-performance.mjs
pnpm build:qa && pnpm preview:qa   # QA build + design gallery
pnpm audit:visual                 # requires the preview server; not run for W14
```

For a non-root deployment base, replace `BASE_PATH=/` with the deployment path (for example `BASE_PATH=/Athena-template`) for the build, verify, bundle, and performance commands.

The exact environment, browser channel, dates, and results are recorded above. Screenshots, Lighthouse JSON, and performance/bundle JSON are local artifacts and intentionally not committed.

## Historical: independent technical review findings and resolution (2026-12-01)

A fresh-context technical reviewer audited the implementation in two rounds before W1–W15.

**Round 1 (changes required):** four blockers — cross-academy backup key collision, content updates re-caching the old version, Pages workflow permissions/quality gate, raw HTML accepted; nine majors — base-path hub link, path CTA URL, bookmark URL, Persian keyboard shortcuts, Today due/offline status, specific-exercise session resume, scenario progress metadata, path-page JS budget, and a bundle gate that could pass without measuring. It also listed accessibility, search, cache, preview, Node-engine, and test-gate minors.

**Repairs:** collision preflight + tests; `athena-download` network bypass + active-SW two-build update test; Pages quality job/`configure-pages` move and least-privilege permissions; reject-all raw HTML scanner + `ontoggle` negative fixture; base-aware hub/path/bookmark URLs with browser tests; Persian/Arabic/Numpad rating handling with test; real Today-status island with a dueAt mutation test; explicit exercise/focus selection starts the requested session; scenario metadata in progress; dynamic storage import and 15.5 KiB path JS; bundle gate root/base assertions; accessibility table caption/focus, language isolation, practice/scenario focus; cache-name delimiter and eviction revalidation; search catalog fallback on zero results; auto-backup test; deterministic Playwright server; Node >=24; reproducible source audit.

**Round 2 (no functional blocker):** B1–B4 and majors 1–9 resolved. One residual major: the Pages build job held unnecessary Pages/OIDC permissions. The build job now has only `contents: read`; deploy retains `pages: write` and `id-token: write`. That round’s final E2E suite was 57/57; the public build, verification, bundle, and Lighthouse runs were repeated after the functional repairs. The CI permission edit was inspected statically, not re-reviewed by the independent agent, and deployment remains unexecuted. This review predates the deferred batch; no fresh independent review was run for W1–W15.

**Residual minors accepted at that time:** some source-to-concept mappings are background/further reading; validator status-reference checks for a few entity types are not exhaustive; imported attempt→session ownership is preflight-checked but repository-level defense-in-depth could be stronger; cache readiness on load is a cache-existence check rather than a full per-file integrity sweep; offline search lacks a dedicated browser test; `?mode=mixed` can still resume an active session; scenario progress now has metadata but no dedicated browser assertion; no real screen reader, real device, field INP, or Pages deployment run. These are recorded, not hidden.
