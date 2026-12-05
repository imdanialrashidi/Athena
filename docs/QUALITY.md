# Quality and verification policy

Athena's completion claims are tied to executed checks. A clean-looking page, a successful build, or an AI narrative is not evidence. The latest executed evidence is in [`VERIFICATION.md`](VERIFICATION.md); this document owns the verification strategy and risk model.

## Result categories

| Status         | Meaning                                                                   |
| -------------- | ------------------------------------------------------------------------- |
| **passed**     | The check executed and met the stated criterion.                          |
| **failed**     | The check executed and did not meet it.                                   |
| **blocked**    | A missing tool, service, permission, or prerequisite prevented execution. |
| **unproven**   | The claim rests on inspection/reasoning rather than execution.            |
| **unexecuted** | The check was planned/available but was not run.                          |

A skipped test is not a pass. A test that cannot fail against a plausible wrong implementation is not evidence. Broad green suites do not excuse an untested acceptance criterion. Report the exact command, working directory, exit code, and relevant output for every pass/fail.

## Acceptance criteria map

| ID  | Criterion                                                                                                                                                                                                                                | Primary evidence layer                                                                                                                                         |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | The configured public academies (currently Logos and Midas) plus a multi-academy engine with two documented minimal contract extensions (path cap 16→120 and free-response holdout support); static routes and per-academy feature flags | Content validation, public-build script, registry/integration tests, Playwright journeys                                                                       |
| A2  | Premium Persian RTL UI, both themes, responsive 320–1440, full states, keyboard and accessibility                                                                                                                                        | Axe suite both themes, overflow tests, Playwright keyboard tests, responsive screenshots at five widths, manual inspection                                     |
| A3  | Full Today→Learn→Review→Practice→Progress journeys; FSRS; resume; feedback; separated metrics; duplicate/empty/wrong paths                                                                                                               | Vitest FSRS/queue/storage/grading/progress tests, Playwright journey tests, invalid/empty states                                                               |
| A4  | Complete demo inventory, reviewed sources, no broken refs or invalid schemas                                                                                                                                                             | `content:validate`, generated inventory, source HTTP/Crossref audit, negative fixtures, independent editorial review                                           |
| A5  | Academy isolation, migrations, session recovery, backup/restore; invalid/duplicate/failed writes do not corrupt data                                                                                                                     | Storage/transaction tests, migration test, backup roundtrip, invalid/unsupported and injected-failure rollback tests, synthetic second-academy isolation tests |
| A6  | Fully static build at non-root base; offline after complete download; search; safe updates; failed downloads                                                                                                                             | Production QA build, static server, Playwright offline/failed-download/update tests, Pagefind verification, public-build checks                                |
| A7  | Performance/accessibility budgets, docs, GitHub Pages readiness, reproducible commands                                                                                                                                                   | Check/lint/format/tests/build scripts, bundle audit, three-run Lighthouse medians, workflow inspection, README reproduction                                    |

## Risk areas and required negative paths

### Content and editorial (high)

- Invalid frontmatter/JSON, missing references, wrong correct-option ids, draft references, holdout leakage, raw HTML, placeholders, future source dates, missing inventory coverage.
- Sources can be inaccessible or wrong even if a file exists. Schema validation is not source validation. An independent editorial/source audit is required; a DOI 403 from a bot must be checked via Crossref/DOI resolution rather than treated as fake or valid.

### Persistence, imports, and deletion (high)

- Double rating/attempt submission; stale tab/session; failed transaction mid-review; quota/unavailable storage; migration from older schema; unknown/orphan content ids.
- Invalid, incompatible, oversized, duplicate, cross-academy, count-mismatched, or unknown-academy backups must be rejected before writes.
- Import is replace-only and must take a fresh backup first. A failure inside the transaction must roll back completely.
- Reset scopes must not touch caches; download deletion must not touch personal data.

### Offline/update (high)

- First visit online required; per-academy download; partial/failed download never marked ready; old complete version retained; undownloaded route serves a Persian fallback.
- Service worker scope is the project base only; cache namespace is Athena-specific; other site caches are not deleted.
- Update waits for consent and preserves session state. No forced reload mid-session.
- External source links are not promised offline.

### Accessibility/RTL (high)

- Keyboard access, focus return/trap, skip link, 44px targets, visible focus, logical headings/landmarks, `aria-live` feedback, no color-only state, reduced motion, table overflow, 320–1440 responsive behavior, long Persian text, English/URL isolation in RTL.

### Performance/release (medium-high)

- First-load JS budget on content pages, Lighthouse median in a recorded environment, no synthetic LCP claims, no field INP claim without field data, bundle growth from storage imports, build at non-root base, link integrity after base prefixing, CI permissions/action pinning.

## Test layers and commands

| Layer                                       | Command                                                          | Coverage                                                                                                                                                                                                                                                                            |
| ------------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Content/product schema and cross-references | `pnpm content:validate`                                          | Every academy in `academies/`, negative fixture separately via tests                                                                                                                                                                                                                |
| Sources                                     | `pnpm audit:sources`                                             | URL/DOI/Crossref reachability audit for shipped sources (network required, read-only)                                                                                                                                                                                               |
| Types/templates                             | `pnpm check`                                                     | Astro + TS strict                                                                                                                                                                                                                                                                   |
| Static analysis/format                      | `pnpm lint`, `pnpm format:check`                                 | ESLint/Prettier                                                                                                                                                                                                                                                                     |
| Unit                                        | `pnpm test`                                                      | FSRS adapter/clock, queue cap/interleave/free/determinism, grading/shuffle, metrics, normalization, backup schema                                                                                                                                                                   |
| Integration                                 | `pnpm test`                                                      | Dexie transactions/duplicate/conflict, migration, backup roundtrip/rejection/rollback, negative content CLI                                                                                                                                                                         |
| E2E                                         | `pnpm test:e2e`                                                  | Root entry/Today, review reveal/rating/double-click/resume, practice, free response, scenario, progress, search variants, command palette/keyboard/theme, challenge persistence, settings export/reset/import/invalid, offline/failed download/fallback, safe update, axe, overflow |
| Visual                                      | `pnpm audit:visual`                                              | Real screenshots at five widths and both themes                                                                                                                                                                                                                                     |
| Bundle                                      | `pnpm audit:bundle`                                              | Gzip first-load JS graph from built HTML                                                                                                                                                                                                                                            |
| Performance                                 | `pnpm audit:perf`                                                | 3-run mobile Lighthouse median, LCP/CLS/TBT, Performance score                                                                                                                                                                                                                      |
| Release                                     | `BASE_PATH=… pnpm build`, `node scripts/verify-public-build.mjs` | Static artifact, no QA content, base path, PWA, search, manifests                                                                                                                                                                                                                   |

`pnpm test:e2e` always builds and serves a fresh QA site on port 4173; stop a running preview first to avoid a port conflict. `pnpm audit:perf` expects a built `dist/` and starts its own static server; it detects the built base automatically, and `AUDIT_BASE` overrides it. `pnpm audit:visual` expects a running preview (see README).

## Automation lanes

| Lane          | Workflow                                                   | Checks                                                                                                                                                                        |
| ------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pull request  | `ci.yml`                                                   | Content validation, type/template check, lint, formatting, unit/integration tests, production build at the repository Pages base, public-artifact verification, bundle budget |
| Main deploy   | `pages.yml` on push to `main` (docs-only pushes skipped)   | The same deterministic gate, then Pages upload, deploy with `pages: write`/`id-token: write`, and a live-URL probe                                                            |
| Local release | `pnpm test:e2e`, `pnpm audit:a11y`, `pnpm audit:visual`, … | Browser journeys, axe/overflow, visual screenshots, source reachability, and three-run Lighthouse medians                                                                     |

The GitHub gate is deliberately deterministic: browser installs and Lighthouse lab medians are not part of a deploy. They depend on shared-runner timing, so they stay local release evidence instead of turning a correct static build into a red deployment. A release claim still needs the local lanes above; a green Pages run alone is not evidence for A1–A7.

## Evidence rules for UI

- Screenshots prove rendered appearance, not keyboard behavior. Interaction tests must run for claims about behavior.
- Axe proves automated rule checks, not complete WCAG conformance. Manual keyboard, focus, zoom, RTL/screen-reader checks are separate; any unexecuted environment (real device, screen reader, field performance) is reported as such.
- Record widths, themes, viewport, browser/channel, environment, and failure screenshot path.
- When a defect is found, fix it and rerun the affected check; keep the residual limitation in the final report.

## Definition of done

All of the following must be true with current evidence:

1. The public academies execute all core journeys with real content and reviewed sources; no dead controls, placeholders, simulated metrics, or fabricated citations.
2. Public output contains only the public academies; a `release: 'qa'` academy never reaches it.
3. A1–A7 each have a passed status with reproducible commands, or an explicitly recorded owner decision for residual risk. A required failed criterion means not release-ready.
4. Visual audit at 320/390/768/1024/1440 in both themes has been inspected, material defects fixed, and screenshots/notes recorded.
5. `pnpm content:validate`, `pnpm check`, `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm test:e2e`, a public non-root build, bundle, and Lighthouse budgets have current results.
6. Import/reset/offline/update security paths have negative tests; diff and docs are reviewed; residual limitations are explicit.
7. No commit, push, PR, deploy, publish, or release is performed without the owner's explicit request.
