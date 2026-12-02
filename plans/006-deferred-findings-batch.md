# Plan 006: Deferred findings batch

> **Executor instructions**: This plan contains 15 independent workstreams
> (W1–W15). Implement them in batches, in the order listed in "Execution
> batches". Run every workstream's verification before moving on. If a
> workstream's STOP condition applies, mark it BLOCKED in its row and stop that
> batch; do not improvise into another file. When done, update the workstream
> table below and the main status table in `plans/README.md`.
>
> **Drift check (run first)**:
>
> ```sh
> git rev-parse --short HEAD
> node -e "const p=require('./package.json'); console.log(p.scripts.test, p.dependencies.astro)"
> grep -n "clientsClaim\|cleanupOutdatedCaches" src/sw.ts
> grep -n "role=\"img\"" src/islands/ProgressDashboard.tsx
> grep -n "MAX_BACKUP_BYTES = 5" src/engine/storage/backup.ts
> ```
>
> Expected: HEAD `fcdbcf9`; scripts intact; the three implementations still in
> their pre-workstream state. The Athena source is untracked; do not run
> `git clean`, `git checkout -- .`, or `git stash`. Do not commit/push/deploy.

## Status

- **Priority**: P1/P2/P3 across workstreams
- **Effort**: M/L overall
- **Risk**: MED (offline, docs, and CI paths are the riskiest)
- **Depends on**: plans 001–005 (landed, `86` tests total)
- **Category**: correctness, security, a11y, perf, docs, debt
- **Planned at**: commit `fcdbcf9`, 2026-12-02, working tree (untracked)

## Workstream status

| ID  | Workstream                                               | Priority | Effort | Status |
| --- | -------------------------------------------------------- | -------- | ------ | ------ |
| W1  | Offline download byte verification                       | P1       | S      | DONE   |
| W2  | Service-worker navigation: 404/5xx passthrough + timeout | P1       | S      | DONE   |
| W3  | Service-worker claim/cleanup at module scope             | P2       | S      | DONE   |
| W4  | Due counts exclude orphan card states                    | P1       | S      | DONE   |
| W5  | Backup size contract (20 MB, enforced both directions)   | P1       | M      | DONE   |
| W6  | Review `?focus=` honored with an active session          | P1       | S      | DONE   |
| W7  | Command palette Enter scoping + bidi subtitle            | P1       | S      | DONE   |
| W8  | Search request race + live regions                       | P2       | S      | DONE   |
| W9  | Practice reflection save error visible                   | P2       | S      | DONE   |
| W10 | Release gates: Pagefind, Lighthouse, discovery, CI base  | P1       | M      | DONE   |
| W11 | A11y: chart data, library coverage, filter count         | P2       | S/M    | DONE   |
| W12 | Island URL construction through `lib/url.ts`             | P2       | M      | DONE   |
| W13 | Unused dependency, duplicate fonts, dead exports         | P3       | S      | DONE   |
| W14 | Docs/evidence reconcile                                  | P2       | M      | DONE   |
| W15 | Scheduling/persistence test hardening                    | P2       | S      | DONE   |

## Execution batches

- **Batch A (executor A)**: W1, W2, W3, W4, W5. Data/offline correctness.
- **Batch B (executor B)**: W6, W7, W8, W9, W11. UI correctness and a11y.
- **Batch C (executor C)**: W10, W12, W13, W15. Gates, debt, tests.
- **Batch D (executor D, last)**: W14. Docs/evidence, after all code and test
  counts are final.

Do not run two batches concurrently: they all run `pnpm build`/E2E and write
`dist/`.

## Commands

| Purpose       | Command                                            | Expected                   |
| ------------- | -------------------------------------------------- | -------------------------- |
| Fast tests    | `pnpm test`                                        | all pass                   |
| One test      | `pnpm exec vitest run <file>`                      | all pass                   |
| Typecheck     | `pnpm check`                                       | 0 errors                   |
| Lint/format   | `pnpm lint`, `pnpm format:check`                   | exit 0                     |
| Content       | `pnpm content:validate`                            | exit 0                     |
| Build         | `pnpm build`                                       | exit 0                     |
| Full browser  | `pnpm test:e2e`                                    | all pass                   |
| Bundle        | `node scripts/audit-bundle.mjs`                    | pass (needs built `dist/`) |
| Perf          | `AUDIT_BASE=/ node scripts/audit-performance.mjs`  | pass                       |
| Public verify | `BASE_PATH=/ node scripts/verify-public-build.mjs` | pass                       |

---

## W1 — Verify downloaded bytes, not just cache presence

**Files**: `src/engine/offline/manifest.ts`, new
`tests/unit/offline-manifest.test.ts`.

**Change**: In `downloadAcademy`, after `if (!response.ok) throw`, clone the
response, read the clone's `arrayBuffer()`, and compare
`body.byteLength !== file.bytes`. On mismatch throw
`new OfflineError('incomplete', 'یکی از فایل‌های آکادمی کامل دریافت نشد.')`
before `cache.put`; on match `cache.put(canonicalUrl.toString(), response)`
(the original, unread response). This keeps the cached response's real headers
and body intact. Do not change manifest generation yet.

**Test**: jsdom docblock (`// @vitest-environment jsdom`) at the top. Stub
`caches` with a fake `{ open, keys, delete }` whose cache implements
`put`/`match`, stub `fetch`, and use jsdom's `localStorage`/`navigator.onLine`.
Case 1: a manifest file with `bytes: 3` but a 4-byte body rejects with the
`incomplete` message and deletes the staged cache. Case 2: matching bytes
resolves and writes the download record. Do not stub `Response`.

**Verify**: `pnpm exec vitest run tests/unit/offline-manifest.test.ts`, `pnpm test`,
`pnpm build`, `pnpm exec playwright test tests/e2e/offline.spec.ts`.

**STOP**: if `cache.put` refuses the original response after the clone is read
(stream already consumed) — report; then the fallback is to `new Response(body,
{ headers: response.headers, status: response.status })` after deleting
`Content-Encoding`/`Content-Length` headers. Do not silently drop verification.

## W2 — SW navigation: pass HTTP errors through, add a network timeout

**Files**: `src/sw.ts`, `tests/e2e/offline.spec.ts`.

**Change**: Rewrite `handleNavigation` so it races `fetch(request)` against a
4-second timer. If the fetch resolves with **any** `Response` (including 404
and 5xx), return it as-is. Only when the fetch rejects or the timer wins, run
the existing content-cache / precached-offline / inline-fallback path. Keep
the `fetch` rejection handled (`\.catch(() => undefined)`) so a late rejection
cannot become unhandled.

**Test**: add one Playwright test to `offline.spec.ts`: from an online page,
`goto('logos/this-route-does-not-exist/')` and assert the navigation response
status is 404 (or 500 if the static server returns that) and the body does
**not** contain the offline fallback phrase `این صفحه آفلاین در دسترس نیست`.
Use `page.goto(...).then(r => r?.status())`; tolerate a null response only if
the server aborts, and report instead of skipping. Keep all existing offline
tests green.

**Verify**: `pnpm build`, `pnpm exec playwright test tests/e2e/offline.spec.ts`,
then the full `pnpm test:e2e`.

**STOP**: if the static preview server maps unknown paths to `dist/404.html`
with status 404, that is exactly what this test expects. If it returns 200,
report the server behavior; do not change the server.

## W3 — Register claim/cleanup at module scope

**Files**: `src/sw.ts`.

**Change**: Remove the custom `install` and `activate` listeners. Call
`cleanupOutdatedCaches()` and `clientsClaim()` once at module top level, next
to `precacheAndRoute(self.__WB_MANIFEST)`, because both helpers register their
own `activate` listener and listeners added during dispatch do not run for the
current event. Keep the `message` listener for `SKIP_WAITING`.

**Verify**: `pnpm build`; `pnpm exec playwright test tests/e2e/offline.spec.ts
tests/e2e/zz-update.spec.ts`; assert the update test still sees a waiting
worker and controller after activation.

**STOP**: if claiming clients during activation causes the update test to
reload or race, report the test output; do not remove `clientsClaim()` without
recording why.

## W4 — Due counts ignore orphan card states

**Files**: `src/engine/progress/metrics.ts`, `tests/unit/metrics.test.ts`,
`src/islands/TodayStatus.tsx`, `src/pages/[academy]/index.astro`,
`tests/e2e/interactions.spec.ts` (optional regression).

**Change**:

1. In `computeProgress`, build `const knownCardIds = new Set(input.cards.map(c => c.id))`
   and compute `dueNow`/`dueNext24h` only over `input.states.filter(s =>
knownCardIds.has(s.cardId))`. Leave `conceptsStudied` as-is.
2. `TodayStatus` gets a new prop `cardIds: string[]`; build a `Set` and apply
   the same filter to its due/upcoming counts.
3. Pass `cardIds={content.cards.map((card) => card.id)}` from the Today page.

**Test**: add a metrics unit case with a due state whose `cardId` is absent from
`cards`: `dueNow` and `dueNext24h` stay 0 while the reviewed-concept count is
unaffected. Update existing metric fixtures only if the card list must include
their ids.

**Verify**: `pnpm exec vitest run tests/unit/metrics.test.ts`, `pnpm test`,
`pnpm check`, `pnpm exec playwright test tests/e2e/interactions.spec.ts`.

**STOP**: if TodayStatus cannot receive a large prop for bundle reasons (it is
`client:idle`), report the measured HTML growth; do not fetch the whole content
index in the browser.

## W5 — Backup size contract: 20 MB, enforced on export, preview, import, UI

**Files**: `src/engine/storage/backup.ts`, `src/islands/SettingsPanel.tsx`,
`tests/unit/backup-schema.test.ts` or `tests/integration/backup.test.ts`,
`docs/ARCHITECTURE.md`.

**Change**:

1. `MAX_BACKUP_BYTES = 20 * 1024 * 1024`.
2. Add `assertBackupBytes(backup)` (or equivalent) that computes
   `backupBytes(backup)` and throws a Persian error naming 20 MB when over.
   Call it in `previewBackup` (replace the literal 5 MB message) and in
   `importBackup` before any transaction (new enforcement; currently import
   trusts the caller).
3. In `SettingsPanel.onImportFile`, replace the literal `5 * 1024 * 1024` and
   its Persian copy with `MAX_BACKUP_BYTES` imported from the backup module and
   a `bytesLabel(MAX_BACKUP_BYTES)` message (bytesLabel already exists).
4. Do **not** add export-time rejection that makes the current data
   unexportable. Export continues to return the file; the size limit is a
   restore guard. (This keeps the current "export always works" behavior.)
5. Update `docs/ARCHITECTURE.md` §7 from 5 MB to 20 MB and state the limit is
   enforced by preview and import.

**Test**: a backup just under 20 MB (e.g. one note with a ~6 MB string) is
accepted by `previewBackup`; a backup over 20 MB (e.g. a ~21 MB note string) is
rejected by both `previewBackup` and `importBackup`, and import leaves existing
rows untouched. Keep memory bounded: build the string once, do not clone the
whole backup repeatedly.

**Verify**: targeted tests, `pnpm test`, `pnpm check`, `pnpm build`.

**STOP**: if a 21 MB fixture makes the suite unacceptably slow (>5 s) or hits
memory, replace it with a lower exported test constant only if the production
constant stays 20 MB and the test asserts the production boundary through a
small injected limit; report the approach. Do not lower the production limit
back to 5 MB.

## W6 — Review focus starts a focused session even when one is active

**Files**: `src/islands/ReviewSession.tsx`, `tests/e2e/interactions.spec.ts`.

**Change**: In the boot effect, read `const focus =
new URLSearchParams(window.location.search).get('focus')` **before** the
`getActiveSession` call. When `focus` is non-empty, do not call
`getActiveSession`; go straight to the existing focused-queue branch (free
mode, `seed: focus:...`). When `focus` is absent, keep the current resume
behavior. Do not discard the old active session; `getActiveSession` returns the
newest updated session, matching the practice island's explicit-selection
behavior. If the focused concept has no cards, fall back to the existing
scheduled branch rather than creating an empty session.

**Test**: add to `interactions.spec.ts`: load `logos/review/`, wait for the
reveal button (this persists an active scheduled session), then
`goto('logos/review/?focus=logos.logic.argument')` and assert
`.review-mode-note` is visible and contains `مرور آزاد`. Before the fix the
island resumes the scheduled session and that note is absent.

**Verify**: `pnpm exec playwright test tests/e2e/interactions.spec.ts`,
`pnpm test:e2e`.

## W7 — Palette Enter must activate the focused control; isolate Latin subtitles

**Files**: `src/islands/CommandPalette.tsx`, `tests/e2e/interactions.spec.ts`.

**Change**:

1. In `onKeyDown`, handle `Enter` only when `event.target === inputRef.current`;
   otherwise return and let the focused button/link activate natively. Keep
   the existing arrow-key behavior.
2. Wrap the result subtitle in `<bdi>{item.subtitle}</bdi>` so a Latin
   `titleEn` ending in `?`/`:` cannot reorder in the RTL row.

**Test**: from `logos/learn/concept/argument/`, open the palette, focus the
`بستن جست‌وجو` button, press Enter, and assert the URL is unchanged and the
dialog is hidden. Before the fix Enter navigates to the first quick link
(Today). Do not assert on bidi visually.

**Verify**: targeted Playwright, `pnpm check`, full E2E.

## W8 — Search race and live-region announcements

**Files**: `src/islands/SearchPage.tsx`, `src/pages/[academy]/learn/index.astro`,
`src/scripts/library-filter.ts`.

**Change**:

1. Add `const requestId = useRef(0)`; at the start of `runSearch` do
   `const id = ++requestId.current`; after every `await` (Pagefind, catalog),
   return early if `requestId.current !== id` before any `setResults` /
   `setSource` / `setStatus` / `setMessage`.
2. Add one always-mounted visually hidden status line to the search page
   (`role="status" aria-live="polite"`) that writes: loading → `در حال جست‌وجو…`,
   done → `${fa(results.length)} نتیجه`, error → the existing error message.
   Keep the visual states unchanged.
3. Add `aria-live="polite"` to the library filter summary container (or its
   count) so the visible count change is announced. Do not add a second visible
   element.

**Verify**: `pnpm check`, `pnpm lint`, `pnpm exec playwright test
tests/e2e/journey.spec.ts` (search test), full E2E.

## W9 — Make a failed multistep reflection save visible

**Files**: `src/islands/PracticeRunner.tsx`.

**Change**: In the multistep view's `completed` summary branch, render the
existing `error` state next to the continue button as
`<p class="form-error" role="alert">{error}</p>`. Keep the button enabled after
failure (retry) and keep `reflectionSaving` disabling it during the write.
Do not change the storage path.

**Verify**: `pnpm check`, full E2E (interactions multistep test).

## W10 — Release gates and performance budgets

**Files**: `scripts/postbuild.mjs`, `scripts/verify-public-build.mjs`,
`scripts/audit-bundle.mjs`, `scripts/audit-performance.mjs`,
`.github/workflows/ci.yml`.

**Change**:

1. `postbuild.mjs`: after Pagefind succeeds, read
   `dist/pagefind/pagefind-entry.json`, sum `page_count` across
   `languages.*`; exit 1 when the sum is 0. Also exit 1 when
   `generateOfflineManifests` returns an empty list.
2. `verify-public-build.mjs`: derive public slugs from
   `dist/offline-manifests/*.json` stems instead of requiring `logos.json`;
   assert every stem has `dist/<slug>/index.html`; keep the “exactly one
   manifest” assertion (current v1) and the catalog/placeholder/base checks.
   Remove the hardcoded `logos` name check.
3. `audit-bundle.mjs`: discover academy slugs from the offline manifests. For
   each slug add Today, `settings` (budget 90 KiB), `review` (75),
   `practice` (65). Read `dist/data/catalog.json` and add the first `concept`
   and first `path` entries (budget 40 each) when present. Keep the existing
   “no JS roots / missing asset” failures.
4. `audit-performance.mjs`: discover the first academy slug and one concept URL
   from `dist/data/catalog.json` (fall back to Today only if none), use a free
   port obtained from `node:net` (listen on 0, read port, close), attach an
   `error` handler to the spawned server, and `fetch` each audited URL before
   Lighthouse; exit 1 on a non-200 or a server error. Keep the 3-run median.
5. `.github/workflows/ci.yml`: use `BASE_PATH="/${{ github.event.repository.name }}"`
   for the build, verify, bundle, and Lighthouse steps, so CI matches the Pages
   deployment base. Do not change permissions or action pins.

**Verify**: `pnpm build`; `BASE_PATH=/ node scripts/verify-public-build.mjs`;
`BASE_PATH=/ node scripts/audit-bundle.mjs`; `AUDIT_BASE=/ node
scripts/audit-performance.mjs` (if Lighthouse/Chrome is unavailable, report
blocked, not failed). Run the full E2E once.

**STOP**: if Lighthouse cannot launch in this environment, leave the script
change in place but mark the execution blocked with the exact error. Do not
fake a pass.

## W11 — A11y: chart data, library coverage, filter count

**Files**: `src/islands/ProgressDashboard.tsx`,
`tests/e2e/a11y.spec.ts`, `scripts/capture-screenshots.ts`.

**Change**:

1. Remove `role="img"` and its generic `aria-label` from the activity chart
   container; keep the per-day `.sr-only` text and the visible day labels. The
   bars can stay visual; ensure the information is not color-only.
2. Add `logos/learn/` and `logos/learn/category/<first real slug>` to
   `keyPages` in `a11y.spec.ts` and to `pages` in `capture-screenshots.ts`.
   The category slug can be hardcoded in the test/script as demo fixture data
   (these are QA artifacts, not engine code). Remove the `hub` entry from
   `a11y.spec.ts` (the root is a redirect to Today, so it duplicates Today) or
   annotate it as the redirect surface; do not count it as a 15th screen.
3. Add one Playwright interaction test for the library filter: go to
   `logos/learn/`, click a level chip, assert the visible count changes and the
   `aria-pressed` state flips. This also covers the filter script.

**Verify**: `pnpm exec playwright test tests/e2e/a11y.spec.ts` (both themes,
35+2 tests), full E2E, and `pnpm audit:visual` only if a preview server is
started; otherwise report screenshots as not re-run.

## W12 — Route island URLs through `src/lib/url.ts`

**Files**: `src/lib/url.ts`, `src/islands/PracticeRunner.tsx`,
`ReviewSession.tsx`, `ProgressDashboard.tsx`, `SettingsPanel.tsx`,
`SearchPage.tsx`, `CommandPalette.tsx`, `ScenarioRunner.tsx`.

**Change**: Add `stripBase(path: string): string` to `lib/url.ts` (remove the
configured base prefix from a same-origin path, return the input when it does
not start with the base). Replace each island's
`const base = import.meta.env.BASE_URL || '/'` and hand-built concatenations
with `withBase()`/`academyUrl()`; use `stripBase` only for SearchPage's
Pagefind-URL → site-URL conversion. Preserve every current URL exactly: no
trailing-slash changes. Do not touch server-side pages.

**Verify**: `pnpm check`; `pnpm exec playwright test tests/e2e/journey.spec.ts
tests/e2e/interactions.spec.ts tests/e2e/settings.spec.ts` (all run at the
`/athena/` base and cover search, palette, review, practice, settings).

**STOP**: if any E2E URL assertion fails, compare the produced URL with the
previous `base +` expression and report the exact diff; do not "fix" the test.

## W13 — Remove unused dependency, duplicate fonts, dead exports

**Files**: `package.json`, `pnpm-lock.yaml` (via pnpm), `public/fonts/`,
`src/lib/format.ts`, `src/engine/content/academy-registry.ts`,
`src/engine/learning/session.ts`, `src/engine/storage/repository.ts`,
`src/engine/review/fsrs.ts`, `src/engine/exercises/grade.ts`.

**Change**:

1. `pnpm remove @fontsource-variable/vazirmatn` (updates manifest + lockfile).
2. Delete `public/fonts/vazirmatn-arabic-wght-normal.woff2` and
   `public/fonts/vazirmatn-latin-wght-normal.woff2`; keep
   `public/fonts/Vazirmatn-LICENSE.txt` (license must ship). Confirm no built
   HTML/CSS references `/fonts/*.woff2` before deleting (`grep -r "fonts/" dist`
   after a build).
3. Delete the unused exports: `faCompact`, `pluralFa`, `clamp` (and the now
   unused `faNumberCompact` formatter), `isVisibleAcademy`, `sessionItemAt`,
   `isSessionComplete`, `sessionProgress`, `countRatings`, `completeSession`,
   `discardSession`, `FsrsAdapter.retrievability`, `FsrsAdapter.forget`,
   `correctOptionIdsForExercise`. Re-run the usage grep before each deletion;
   if a symbol has a caller, keep it and report.

**Verify**: `pnpm install --frozen-lockfile` (lockfile consistent), `pnpm
check`, `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm exec playwright test
tests/e2e/offline.spec.ts` (fonts offline), and a post-build check that no HTML
references `/fonts/` woff2.

## W14 — Docs/evidence reconcile (do last)

**Files**: `docs/VERIFICATION.md`, `README.md`, `docs/ATHENA-SCOPE.md`,
`docs/DESIGN.md`, `docs/ARCHITECTURE.md`, `docs/CONTENT-INVENTORY.md` if counts
changed.

**Change**:

1. `README.md:145`: replace the “third academy reuse proof … documented in
   VERIFICATION” sentence with the actual current proof: the synthetic `beta`
   academy in the Vitest storage/backup suites plus the public-build script.
2. `docs/VERIFICATION.md`: set “Latest run” to the actual final date; update
   A3 and the static-gates table to the final executed counts (run the commands
   first). Add a “2026-12-02 deferred batch” section listing W1–W13 changes and
   their exact commands/results. Remove or mark as historical the contradictory
   counts (39/37, 41/57, 55) and the 170-screenshot claim (the current capture
   list is 14 screens × 5 widths × 2 themes = 140). Do not claim Lighthouse/visual
   reruns that were not executed; state them as not re-run this batch.
3. `docs/ATHENA-SCOPE.md`: update §12 (remove the Midas column/rows; note the
   v1 single public academy), §15 (not “both demos”), and §16 (single Logos
   academy; remove the stale “code/content not yet produced” bullet).
4. `docs/DESIGN.md` §3: replace the absolute “every size/weight comes from these
   tokens; arbitrary values are a review failure” with the truthful rule:
   new UI uses the six tokens and three weights; legacy screen CSS still
   contains ad-hoc sizes and display clamps, tracked as migration debt, and new
   code must not add them. Do not mass-migrate 300 CSS declarations in this
   workstream.
5. `docs/ARCHITECTURE.md`: 20 MB backup limit (W5); mention empty completed
   sessions are valid; mention practice sessions reconcile removed content.

**Verify**: `pnpm format:check`; `pnpm check`; `pnpm test`; `pnpm build`;
manual consistency grep (`grep -n "39/37\|41/57\|170 screenshots\|Midas" docs
README.md` should return only intentional historical notes). Do not edit source.

## W15 — Test hardening

**Files**: `tests/unit/queue.test.ts`, `tests/unit/fsrs.test.ts`,
`tests/integration/storage.test.ts`, `tests/integration/backup.test.ts`.

**Change**:

1. Queue: assert the exact due sequence for a fixture whose expected order is
   neither insertion nor reverse (`dueAt` 30, 10, 20 → ids in due order), and
   the exact round-robin sequence for a three-group fixture. Keep the existing
   length/set assertions.
2. FSRS: assert the serialized `dueAt` equals the exact
   `'2026-03-21T09:30:00.000Z'` string for the UTC input; add a case that for
   all four ratings `review(state, r).state` deep-equals the matching
   `preview(state, now)` entry (compare the serialized card, not object
   identity). This pins the GRADE mapping.
3. Storage: add cursor-conflict tests: commit a review, then commit again with
   the old cursor but a different card (expect `conflict`/`reason: 'session'`);
   for `commitAttempt`, commit once, then reuse the old cursor (expect
   `conflict`), and use a `sessionId` from another academy / non-existent
   (expect `missing-session`). Assert no extra events/attempts and no cursor
   advance.
4. Backup collisions: table-drive one collision fixture per guarded key type
   (review event, attempt, session, note) plus an attempt pointing at a
   session owned by another academy; assert import rejects and the other
   academy's rows are unchanged. Reuse the existing crafted-backup pattern.

**Verify**: each targeted file, then `pnpm test` (count grows), `pnpm check`,
`pnpm lint`, `pnpm format:check`.

**STOP**: if a hardening test exposes a real product bug, do not weaken the
test; report it as a BLOCKED workstream with the failing assertion and stop.

## Per-workstream done criteria

- The workstream's targeted tests pass.
- `pnpm check` 0 errors, `pnpm lint` and `pnpm format:check` exit 0 after the
  batch.
- No files outside that workstream's list are modified.
- The full `pnpm test` suite and a full `pnpm test:e2e` pass at the end of each
  batch.
- Status rows updated in this file and `plans/README.md`.

## Global STOP conditions

- Any change would require deleting or rewriting user progress data, weakening
  the strict backup validation, forcing a service-worker reload mid-session, or
  editing `academies/logos/` content. Stop and report instead.
- Any E2E failure caused by a test-order dependency (e.g. the update test
  running before others) — report; do not rename/skip tests to hide it.
- `pnpm install` or `pnpm remove` would change the Node/pnpm version floors.
- A docs edit would contradict executed evidence (e.g. claiming a visual or
  Lighthouse run that did not happen).
