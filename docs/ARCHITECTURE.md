# Architecture

Athena is one static Astro application with a configurable academy registry, a content repository, a framework-independent learning domain, a browser persistence layer, and an explicitly scoped PWA. The product scope lives in [`ATHENA-SCOPE.md`](ATHENA-SCOPE.md); this document owns the technical contract.

## 1. System shape

```text
academies/<slug>/config.ts + content + assets
                  │
           build-time registry
                  │
        Zod-validated content repository
          /           │            \
   static routes   JSON endpoints   Pagefind index
          \           │            /
             Astro static output (dist/)
                    │
          browser islands (Preact) + tiny scripts
                    │
        domain engine (pure TypeScript)
                    │
     storage adapter (Dexie / IndexedDB)
                    │
        service worker + content caches
```

Principles:

- **Static-first.** `output: 'static'`; no SSR runtime, adapter, backend, or required network endpoint at runtime.
- **Local-first.** No account, cloud sync, analytics, or runtime AI. The browser is the data owner.
- **Content-driven.** Academics differ through config, content, and assets. The engine has no per-academy branches.
- **Domain independent of UI.** FSRS scheduling, queue planning, sessions, grading, and progress math do not import Preact, Dexie, CSS, or academy slugs.
- **Explicit persistence boundary.** IndexedDB access is behind `src/engine/storage/`; content pages do not import Dexie on first paint.

## 2. Academy configuration

Each academy lives in `academies/<folder>/` with:

```text
config.ts
assets/mark.svg
content/
  categories.json
  skills.json
  concepts/*.md
  flashcards.json
  exercises.json
  scenarios.json
  comparisons.json
  paths.json
  evidence/*.md
  playbooks/*.md
  challenges.json
  dossiers.json
```

`config.ts` exports a typed object validated by `src/schemas/academy.ts`. The public contract:

- Stable `id` and `slug` (equal in v1), display names, Persian title/tagline, domain/outcome/description.
- `release: 'public' | 'qa'`, theme `{ preset, logo, motif }`, learning defaults, featured path.
- Feature flags: `evidence`, `playbook`, `comparisons`, `scenarios`, `challenges`, `dossiers`, `journal`, `holdout`.
- Persian labels for practice/library/review/progress/resources and academy-specific copy. `labels.mobile` optionally shortens a long label for the five-column bottom bar; the sidebar keeps the full label.

The registry (`src/engine/content/academy-registry.ts`) discovers `academies/*/config.ts` with `import.meta.glob`, validates it, and sorts by Latin name. Adding an academy requires no engine edit. Only `release: 'public'` academies ship; `release: 'qa'` academies are filtered by `PUBLIC_INCLUDE_FIXTURE=true`, and without the flag neither their pages nor their catalog/offline manifests are generated.

With exactly one public academy the root route renders an instant redirect into it and the shell drops the academy switcher, the multi-academy backup scopes, and the all-academy search scope. Every one of those returns as soon as a second public academy exists; no component branches on a specific academy slug. The public build ships two academies (Logos and Midas), so the hub and switcher are active. `academies/qa-fixture/` is a third `release: 'qa'` academy used only by `PUBLIC_INCLUDE_FIXTURE=true` builds and the public-artifact verifier; it proves discovery, routes, catalog, data and offline-manifest isolation without shipping content.

Theme presets map to CSS custom properties in `src/styles/global.css`; arbitrary CSS or HTML from config is not accepted. Logo SVGs are inlined by `AcademyMark.astro` after stripping script/event attributes because repository assets are still treated as build input, not trusted runtime data.

## 3. Content contract and validation

Content collections are registered per academy by `src/content.config.ts`; Markdown uses `glob`, JSON arrays use `file`. Schemas are shared with the standalone validator and backup/editorial tooling in `src/schemas/content.ts`.

Entities and invariants:

| Entity        | Storage                  | Key rules                                                                                                                                                                                       |
| ------------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Category      | JSON                     | Unique slug/order; ids namespaced                                                                                                                                                               |
| Skill         | JSON                     | References concepts; used by progress                                                                                                                                                           |
| Concept       | Markdown frontmatter     | title/English title, category, level, priority, minutes, objectives, reviewed sources, status, body                                                                                             |
| Flashcard     | JSON                     | kind, prompt, self-assessable answer, explanation, concept refs                                                                                                                                 |
| Exercise      | JSON discriminated union | 8 fixed renderers; stable option ids; correct ids exist; holdout only in the separate bank                                                                                                      |
| Scenario      | JSON                     | 3–5 ordered objective steps, per-step feedback, final reflection                                                                                                                                |
| Comparison    | JSON                     | exactly two concepts + fixed dimensions/cells, caveats, source refs                                                                                                                             |
| Learning path | JSON                     | ordered concept ids, objectives, optional prerequisite path                                                                                                                                     |
| Evidence      | Markdown frontmatter     | real title/authors/year/URL/DOI, claim, limitations, checked date                                                                                                                               |
| Playbook      | Markdown frontmatter     | when to use/avoid, related concepts/exercises, sources                                                                                                                                          |
| Challenge     | JSON                     | real-world action, criteria, reflection prompts, optional consent note                                                                                                                          |
| Dossier       | JSON                     | neutral question, definitions, shared premises, strongest competing positions and replies, fact/value/forecast distinctions, evidence links, cruxes, short/long responses, discussion questions |

Published selection has one owner: `src/engine/content/publish.ts` filters status, partitions the holdout bank, and suppresses feature-disabled collections. The repository, the validator, and inventory counts call it; a published row in a disabled feature is a validation error, while draft rows remain valid authoring material. `src/engine/content/graph.ts` wraps the selected content in by-id/by-slug indexes and relation helpers, and `page-models.ts` returns the data-only joins each detail route needs, so routes do not re-derive adjacency.

**Build-time protection.** `pnpm content:validate` (and `prebuild`) checks schemas, namespaced/global ids, slug collisions, cross-references, option correctness, path references, published-only references, feature consistency, holdout isolation, source references, body length/required sections/raw HTML/placeholders, and minimum demo counts for `release: 'public'`. Markdown discovery is recursive, matching Astro's `**/*.md` loaders, so a nested file cannot skip body/reference checks. Academy marks must pass a static-SVG allowlist (simple shapes only; no script, event, style, foreign or external-reference elements) before they are inlined. Coverage minima apply only to features the academy enables; universal schema/reference invariants still apply. The command fails with the exact file path and reason; it never drops invalid content silently. Astro's collection schemas provide a second, independent build-time validation.

Negative fixtures live in `tests/fixtures/invalid-content/` and are exercised through the real CLI in `tests/integration/content-validation.test.ts`. Demo minimums apply only to public academies.

The generated build adds an internal-link checker, Pagefind indexing, and per-academy offline manifests. See `scripts/validate-content.ts`, `scripts/postbuild.mjs`, and [`CONTENT-AUTHORING.md`](CONTENT-AUTHORING.md).

## 4. Routes and rendering

All routes are prerendered under the configured base path. The root `/` selects an academy; academy pages live under `/<slug>/`.

| Route                               | Static content                                | Hydrated interaction                                   |
| ----------------------------------- | --------------------------------------------- | ------------------------------------------------------ |
| `/`                                 | Academy hub, counts, intro, continue link     | Command palette, theme                                 |
| `/:academy/`                        | Today, plan, featured path, suggested concept | Command palette; optional study tools where applicable |
| `/:academy/learn/`                  | Library, path overview, all concepts          | Filter/sort script; palette                            |
| `/:academy/learn/concept/:slug/`    | Full Markdown, objectives, TOC, sources       | Bookmark/note tools; palette                           |
| `/:academy/learn/category/:slug/`   | Category list                                 | Palette                                                |
| `/:academy/learn/path/:slug/`       | Ordered path and prerequisites                | Path progress island                                   |
| `/:academy/learn/compare/:slug/`    | Comparison table/caveats/sources              | Palette                                                |
| `/:academy/review/`                 | Static shell and accessible fallback          | Review session island                                  |
| `/:academy/practice/`               | Exercise/scenario inventory                   | Practice runner island                                 |
| `/:academy/practice/:slug/`         | Scenario context and summary                  | Scenario runner island                                 |
| `/:academy/evidence/` and `/:slug/` | Source list/detail, citation copy             | Palette                                                |
| `/:academy/playbook/` and `/:slug/` | Tactics and related exercises                 | Palette                                                |
| `/:academy/progress/`               | Metric definitions and disclosure             | Progress dashboard island                              |
| `/:academy/challenges/`             | Challenge instructions and privacy            | Status/reflection islands                              |
| `/:academy/dossier/` and `/:slug/`  | Debate dossiers, source limits and discussion | Palette                                                |
| `/:academy/settings/`               | Data/backup/offline explanation               | Settings island                                        |
| `/:academy/search/`                 | Search shell                                  | Pagefind/catalog island                                |
| `/offline/`, `/404/`                | Static fallbacks                              | None                                                   |
| `/design/`                          | Internal gallery                              | Theme toggle; dev or explicit QA only                  |

JSON endpoints under `/data/` are build-time static files: global catalog, per-academy review cards, regular practice exercises, and holdout items. This keeps content pages small and lets the service worker cache only the data needed for a downloaded academy.

Academy routes share `src/layouts/AcademyDocument.astro`; `src/engine/academy/chrome.ts` is the pure model for labels, nav groups, active state, and the one-vs-many-academy decision. Content links and query entries are built by `src/lib/content-url.ts`. The catalog emits base-aware canonical URLs, and postbuild verifies every catalog URL resolves to a built page.

Astro renders long-form reading content as plain HTML; the main content remains readable without JavaScript. Islands are used only for stateful sessions, filtering, dialogs, and destructive/data operations.

## 5. Learning domain

### FSRS adapter

`src/engine/review/fsrs.ts` wraps `ts-fsrs` 6.0.1 (`FSRS-7`, fuzz disabled for deterministic intervals). Every call takes an explicit `now`. Cards are serialized at the storage boundary with ISO dates; reviews return both state and revised log fields.

The scheduler is pinned by the lockfile. No custom interpretation of FSRS or client-side parameter optimizer is used. Intervals are presentation strings derived from scheduler output; the date/time truth is absolute ISO instants, displayed in the device timezone.

### Queue plan

`src/engine/review/queue.ts` is pure and deterministic:

1. Due cards first, ordered by due time.
2. New cards only up to the daily cap minus cards already introduced today.
3. Limited interleaving by concept/category group to avoid one-topic blocks.
4. Backlog protection: when 15+ cards are due, new cards are limited to two; at 30+, one.
5. Free/focused review never writes a new FSRS schedule.

`countIntroducedToday` uses the local calendar day for the user-facing cap while all stored timestamps remain absolute.

### Sessions

`src/engine/learning/session.ts` creates fixed queue snapshots, deduplicates items, and derives progression through one pure `advanceSession`: the cursor, counts, completion, and completion time all move together. `sessionStage` reads the current item, an `awaitingRating` stage, or the summary. Review and practice sessions are persisted. A refresh resumes at the saved cursor; both islands reconcile a saved queue against current content on load through the shared `reconcileSessionQueue`, preserving progress up to the cursor and completing cleanly when nothing remains. Removed content is skipped without corrupting history. A completed session with an empty queue and cursor 0 is a valid degenerate state after content removal; an active empty session is not.

Review ratings are committed by `commitReview` in one Dexie transaction over `reviewEvents`, `reviewStates`, `sessions`, and `preferences`:

- The event id is deterministic (`review:<sessionId>:<cardId>` or `free:<sessionId>:<cardId>`), so an accidental double click is a no-op.
- Before any write the transaction verifies session kind, mode, active state, expected cursor, and that the queue item at the cursor is exactly the card being rated.
- The daily new-card cap is re-checked inside the transaction from durable review events, so two tabs or a resumed session cannot both spend the last new-card slot. A `limit` result ends the session explicitly instead of writing an event.
- The session cursor is advanced in the same transaction; a failed write does not advance the UI.
- A stale expected state, cursor or item returns a conflict rather than overwriting another tab's review.
- Free review records history but does not write `reviewStates`; a card becoming due in another tab never converts a free review into a scheduled one.

Attempts use the same idempotent pattern. The attempt id is owned by the logical slot (`<mode>:<sessionId>:<cursor>:<exerciseId>` for a session), not by a per-tab run id, so two tabs at one self-assessment slot produce one attempt; the losing tab receives the canonical stored answer. The transaction verifies session kind, mode, cursor, the exact exercise at the cursor, and the absence of another attempt for that slot. For free-response and scenario items the written answer is committed before the sample/rubric is revealed; the attempt is written without advancing the session, and the self-rating advances it in one transaction. A rating after the session moved on is rejected instead of silently attaching to a non-current item. The pending-rating stage is derived from the unrated attempt at the cursor, so a reload resumes the rating instead of skipping it; no extra session field is persisted. Objective attempts and reflections record and advance immediately.

Multi-step progress is persisted as a `drafts` row before each explanation is revealed: draft id scoped to the run/session and exercise, plus a revision hash of the exercise. A reload restores step, answers and revealed feedback; a failed draft write blocks reveal/advance. The aggregate attempt is still written once at the end, and drafts never count as samples. `startSession` closes older active sessions of the same kind transactionally (so an orphan cannot reappear as "latest active"), and `reconcileStoredSession` re-reads the stored row inside a transaction rather than writing a stale copy from another tab.

On resume, `reconcileSessionBudget` trims upcoming scheduled new items to the current local-day budget, using durable events. New-card selection is spread across groups before filling remaining slots; the interleave key is the queue card's `group` (category) when present, falling back to the first concept id.

### Progress

`src/engine/progress/metrics.ts` computes separate measures:

- objective accuracy with sample size (learning attempts, excluding the holdout assessment);
- self-assessment distribution/average with sample size;
- scheduled vs free reviews and new cards;
- due now and next 24h;
- 14-day activity;
- skill breakdown based on exercise `skillIds`;
- recent objective mistakes;
- concepts with at least one scheduled card;
- holdout exposure bounded to the current published bank: seen items, the first assessed objective outcome per item, repeat attempts as `retries`, retired-bank attempts separately, and self-assessed rubric outcomes (count/average) kept out of objective accuracy.

There is deliberately no composite “mastery” or IQ score. Dates use local day keys for chart buckets; source timestamps stay absolute.

## 6. Persistence

`src/engine/storage/db.ts` defines the Dexie database `athena`:

| Table          | Primary key / indexes                                     | Purpose                                         |
| -------------- | --------------------------------------------------------- | ----------------------------------------------- |
| `preferences`  | `key`, `academyId`, `updatedAt`                           | Daily minutes/new-card cap                      |
| `reviewStates` | `[academyId+cardId]`, due/updated indexes                 | Current FSRS state; numeric `dueAt` for queries |
| `reviewEvents` | unique `eventId`, academy/time/card/session indexes       | Append-only review history                      |
| `attempts`     | unique `attemptId`, academy/time/exercise/session indexes | Practice and holdout attempts                   |
| `sessions`     | `sessionId`, academy/kind/status indexes                  | Queue snapshot, cursor, counts                  |
| `bookmarks`    | `[academyId+contentId]`                                   | Saved concepts                                  |
| `notes`        | `noteId`, academy/content indexes                         | Notes and reflections                           |
| `challenges`   | `[academyId+challengeId]`                                 | Real-world challenge status/reflection          |
| `drafts`       | `draftId`, `academyId`, `[academyId+sessionId]`           | Transient multi-step progress; never a sample   |
| `meta`         | `key`                                                     | Last backup, restore points, offline metadata   |

- **Isolation.** Every personal row carries `academyId`. Repository reads filter by academy. Integration tests seed a second synthetic academy to prove that one academy's reviews, notes, and preferences never leak into another's.
- **Migration.** v1 is the initial schema; v2 adds query indexes and the `meta` table; v3 adds `drafts` and repairs impossible legacy session rows (active at the end of a queue, duplicate queue items) so current data stays exportable. A fresh DB is created at v3; existing databases upgrade in place. `tests/integration/migration.test.ts` seeds v1 and a broken v2 session, opens through `AthenaDB`, and verifies records plus repair.
- **Transactions.** Multi-store changes (review event + state + cursor; import/reset) use a single Dexie `rw` transaction. The injected-failure backup test proves rollback.
- **Quota/unavailable storage.** Errors are normalized into actionable Persian messages. A write is never reported as successful before commit. `navigator.storage.persist()` is requested only from Settings and its outcome is not promised.
- **Cross-tab.** Unique event ids, slot-owned attempt ids, and expected cursor/state/item guards prevent double counting and silent overwrite. Session start/finish and reconciliation are transactional; UI surfaces a reload action on conflict.
- **Theme.** localStorage only, with a pre-paint inline script to avoid a visible flash. A small localStorage mirror of bookmark/note presence keeps content-page first-load JS small; IndexedDB remains authoritative and the mirror is reconciled on interaction.

## 7. Backup and restore

Format (strict Zod, `formatVersion: 1`, `appId: 'athena'`):

```json
{
  "formatVersion": 1,
  "appId": "athena",
  "exportedAt": "ISO",
  "scope": "all | academy",
  "academies": [
    {
      "academyId": "logos",
      "preferences": null,
      "reviewStates": [],
      "reviewEvents": [],
      "attempts": [],
      "sessions": [],
      "bookmarks": [],
      "notes": [],
      "challenges": []
    }
  ],
  "counts": { "...": 0 }
}
```

Export reads every covered table inside one read transaction, then runs the same semantic validation import uses. A review or practice commit cannot land between table reads and produce a file whose event, FSRS state and cursor come from different snapshots; a row the importer would reject is never exported.

Import behavior:

- File size limit 20 MB, enforced by both preview and import; parse errors, incompatible versions, duplicate ids, count mismatches, cross-academy records including in-file attempt→session references, unknown academy ids, invalid session state/kind/queue combinations, and non-canonical instants are rejected before any write. Export is not rejected when current data exceeds the limit: 20 MB is a restore guard, so an over-limit file can be written but cannot be previewed or imported. Nothing is truncated silently. Writer limits and the backup schema import the same constants; a legacy over-limit challenge reflection remains importable under a documented tolerance while new writes are capped.
- `planRestore(raw, { target, allowedAcademyIds })` is the only place that decides whether a file fits the selected target; `applyRestore(plan)` is the only writer. The Settings UI previews a count summary and renders the plan; the confirmation is bound to the exact previewed file and target by a selection token.
- Before replacement, `applyRestore` snapshots the exact target scope inside a transaction and stores a **restore point** in `meta` with a signature of the covered row sets. It then re-checks that signature in the replace transaction: a write from another tab between snapshot and replacement aborts with no mutation. The UI can restore the latest point from Settings. The optional downloaded file is an archival export, not the recovery guarantee.
- Restore is a **replace** of the selected scope, never an ambiguous merge. Full-scope import requires a full-scope file that contains every public academy in the build; single-academy import requires a single-academy file with the matching id. A historical single-academy full file can be narrowed only through the explicit, previewed `planLegacyExtraction` flow, which validates the whole file, extracts the selected academy and produces a scoped plan; every other academy is untouched. It is never reinterpreted as replace-all.
- Before any delete/write, import rejects global primary-key collisions (review events, attempts, sessions, notes) whose existing row belongs to another academy; preferences must use `academy:<academyId>`. This prevents a crafted single-academy file from overwriting another academy.
- All deletes/inserts and the draft cleanup run in one transaction. A mid-write failure rolls back to the pre-import state; the UI reports failure.
- Unknown/orphan historical card or exercise ids are preserved rather than silently remapped. Content identity is stable ids, not titles or slugs; bookmarks are resolved by content id with an archived state when the id no longer exists.

## 8. Offline and updates

- `@vite-pwa/astro` integrates Workbox; `src/sw.ts` is the custom service worker built with `strategies: 'buildSW'` and a Workbox-injected precache manifest.
- The service worker is registered only under the site base; scope/cache names are base-aware.
- **Shell precache:** root index, offline fallback, hashed `_astro` assets (JS/CSS/fonts), brand icons, manifest, and generated icons. Academy HTML is intentionally not precached.
- **Activation:** `cleanupOutdatedCaches()` and `clientsClaim()` are registered at module scope, so they run for the activation that installs them. A waiting worker still stays waiting until the page sends `SKIP_WAITING`; it never reloads an active session on its own.
- **Manifest:** `scripts/postbuild.mjs` writes `/offline-manifests/<slug>.json` (`formatVersion: 2`) with navigation URLs, data endpoints, Pagefind files, shared assets, safe-integer byte sizes, a SHA-256 digest per file and a deterministic content hash. `src/engine/offline/protocol.ts` validates canonical in-base URLs, unique rows, integer sizes and digests; it is shared by the downloader, the worker and tests.
- **Staging and publication:** a download writes into a uniquely named `athena-pack-<slug>-<startedAt>-<id>` cache. Every body is checked against its advertised length and digest. Only after all files are present does the downloader publish a small **pointer** in `athena-offline-pointers-v1` naming that cache (plus a file list used by the UI). Promotion, record writing and eviction run under a Web Lock scoped to the academy (with an in-page fallback), so same-scope tabs serialize. The pointer is the commit point; before it exists the cache is not servable. A failed/aborted attempt deletes only its own cache and leaves the previous pointer intact. Abandoned unreferenced packs are swept only after they are provably not pointer-published, not registered as an active download, and older than the abandonment window.
- **Serving:** the worker never enumerates caches. It follows the pointer for the academy derived from the request path (or the referring document), verifies the cache exists before opening it (opening a missing cache would create an empty one), and serves from that one release. Navigations are network-first with a 4-second timeout; any HTTP response, including 404 and 5xx, is returned untouched; only a rejected fetch or timeout falls back to the pointer pack, then the precached Persian offline page, then an inline Persian fallback.
- **Stable mutable resources:** `data/**` and `pagefind/**` are network-first so an online page always reads current review/practice/catalog/search data. Offline they fall back to the pointer pack selected for the referring document, so HTML, data and index remain one internally compatible release. Fingerprinted `_astro`/font assets remain cache-first. The worker never rewrites a published pack: its bytes stay exactly the verified release.
- **UI readiness:** `listOfflineReadiness` combines worker control for the correct scope with a verified committed pack. Absent, current, intact-older (`stale`), evicted, corrupt and unreadable (`unknown`) are distinct; only a controlling worker plus a verified current pack is labelled “ready offline”. A cache API failure never silently deletes packs and never shows ready; a missing cache is not re-created by a read.
- **Cross-academy offline:** search results remain global only when the user chooses it. Offline, a result whose destination academy has no verified pack is visibly marked “offline unavailable” instead of opening a dead route.
- **Search offline:** Pagefind files are included in the academy manifest; the search island merges ranked full-text hits with normalized catalog matches and falls back to the catalog with a visible label only when the index is unavailable. Academy filtering happens while walking the ranked results, not after a global truncation; fragments hydrate only until the display cap.
- **Updates:** Workbox prompt mode; the waiting worker never auto-reloads an active page. The user can dismiss or activate. All review/attempt/draft state is committed transactionally, so activation/reload resumes a valid session. Browser tests build the next release into its own directory and switch the served tree, so versions never overwrite each other.
- **Caches are separate from personal data.** Deleting a download does not touch IndexedDB; resetting learning data does not delete caches.
- **First visit online** is required for the initial shell and any download. External DOI/source links are not guaranteed offline.
- **Pre-pointer builds:** a legacy release-named cache is adopted only when its hash matches the current manifest and its files verify; otherwise the user is asked to re-download. Partial legacy caches are never served.

## 9. Performance, accessibility, and security

- Long-form pages are static HTML; heavy learning/storage code is in islands or dynamically imported on interaction. `scripts/audit-bundle.mjs` reports two distinct measures from actual built HTML: eager entry cost (static import edges) and the stricter interaction-inclusive estimate (static + dynamic imports). Budgets are enforced on the interaction-inclusive estimate: settings 90 KiB, review 75 KiB, practice 65 KiB, and the first concept/path pages 40 KiB each (all gzip); Today is measured without a separate cap. Settings lazy-loads backup/schema tooling, which keeps it at roughly 63 KiB after the restore-point work. Academy slugs come from the offline manifests, and the concept/path pages come from `dist/data/catalog.json`, not hardcoded names.
- Runtime data has explicit raw-byte budgets in the same audit: per-academy `progress.json` 512 KiB, catalog shard 1 MiB, review data 1.5 MiB, practice data 1.5 MiB, and global catalog 1.5 MiB. The Progress island reads only `data/<slug>/progress.json` (ids, titles, relations, links) instead of full review/practice/holdout payloads; the default search scope and command palette read the per-academy catalog shard, fetching the global catalog only for an explicit all-academy scope.
- Shared immutable offline bytes (Pagefind index, global catalog, hashed shell assets) are intentionally included in every per-academy pack: the audit reports the cost (8.54 MiB across the two current packs) so per-academy deletion cannot break another pack. Deduplicating them would require cross-cache refcount ownership; that is an explicit deferred decision, not an unmeasured claim.
- Local font WOFF2 with preloads, no font CDN. No external runtime requests are required.
- Pages use landmarks, one `h1` per route, skip link, focus-visible rings, logical CSS properties, 44px minimum primary targets, `aria-live` for session/feedback/status changes, and reduced-motion handling.
- Axe is run in both themes on all key screens; keyboard paths cover skip link, theme, command palette focus return, rating shortcuts, and session resume.
- Untrusted input boundaries: imported backups and content files are validated with strict schemas; Markdown raw executable HTML is rejected; academy marks must pass a static-SVG allowlist before inline rendering; bookmark routing prefers stable content ids; offline manifests require canonical in-base URLs, unique rows, safe-integer sizes and SHA-256 digests; backup instants use a canonical UTC format with validated legacy normalization. Notes/backups are rendered as text, never executed; the service worker scopes only the project base and only deletes managed offline caches it owns.
- Personal data is not a security sandbox: same-origin code can read IndexedDB. Backups may contain notes and must remain private. No analytics/telemetry.

## 10. Deployment

- The build is static and base-path aware. `BASE_PATH=/Athena SITE_URL=https://imdanialrashidi.github.io pnpm build` emits the artifact served at `https://imdanialrashidi.github.io/Athena/`. The default GitHub Pages domain is used; there is no custom domain, `CNAME`, or server runtime.
- `site`, `base`, manifest `start_url`/`scope`, service-worker scope, internal links, and content URLs all use the base. The internal link checker strips the configured base while checking `dist/`. Verification scripts detect the built base from the offline manifest (or the root HTML asset URL) and accept `BASE_PATH`/`AUDIT_BASE` as explicit overrides.
- `.github/workflows/pages.yml` deploys on every push to `main` and on manual dispatch. The build job runs the deterministic quality gate (content validation, type check, lint, format, unit/integration tests), builds at the repository's Pages base, verifies the public artifact and the interaction-inclusive JavaScript/runtime-data budgets, records the verified academy list as a job output, then uploads the artifact. The deploy job holds only `pages: write` and `id-token: write`, publishes through the `github-pages` environment, and probes the live home page, PWA manifest, service worker, and every verified academy route (never a hard-coded slug) after deployment. Docs-only pushes do not redeploy.
- `.github/workflows/ci.yml` runs the same deterministic checks for pull requests and manual runs, without Pages permissions or deployment. Browser/accessibility/visual/source audits and Lighthouse medians remain local release checks (`pnpm test:e2e`, `pnpm audit:a11y`, `pnpm audit:visual`, `pnpm audit:sources`, `pnpm audit:perf`) so a deploy is not blocked or delayed by shared-runner browser or lab-timing variance.
- GitHub Actions are pinned by full commit SHA, job permissions are least-privilege, and installation uses the frozen pnpm lockfile. The Pages source is the GitHub Actions workflow build type, not a branch folder.
- Cache release identity: each content manifest carries a content hash, per-file digests and a base. A download's cache is `athena-pack-<slug>-<startedAt>-<id>`; publication is a pointer in `athena-offline-pointers-v1` (`athena-offline-pointers` store keyed by base and academy). The service worker precache itself is Workbox-revisioned. Older packs for that academy are removed only after the new pointer is verified; an active download's registered cache and any pointer-referenced cache are never evicted.
- No SSR, server secret, account, API key, or backend is required to build or run.

## 11. Failure modes and responses

| Failure                                 | Expected behavior                                                                       |
| --------------------------------------- | --------------------------------------------------------------------------------------- |
| Invalid content/frontmatter             | Build/prebuild fails with file path and schema/cross-reference reason                   |
| Duplicate rating/double click           | One event, one state change, one cursor advance; later attempt is a no-op               |
| Stale tab/state conflict                | Transaction returns conflict; UI asks to reload; no data overwrite                      |
| Storage quota/unavailable               | Action fails with actionable Persian message; no success toast; existing data unchanged |
| Invalid/unsupported backup              | Preview rejects; no transaction starts                                                  |
| Mid-import failure                      | Whole transaction aborts; prior data remains                                            |
| Partial offline download                | New cache removed; old ready version retained; UI does not say ready                    |
| Offline navigation to undownloaded page | Precached Persian offline page or inline fallback with return path                      |
| New version while session active        | Waiting worker; explicit update banner; session state already persisted                 |

## 12. Version and dependency notes

- Astro 7.4.13 (Node >=24 in this project), Vite 8/rolldown via Astro, `@astrojs/preact` 6.1.6, Preact 10.29.8. The Node 24 floor comes from `ts-fsrs` 6.0.1; CI and the local verification use Node 24/26.
- Tailwind 4.3.5 via `@tailwindcss/vite`; global semantic tokens are owned by `src/styles/global.css`, not utility class files.
- `ts-fsrs` 6.0.1 (FSRS-7 default, Node >=24); `tsx` is used for Node-side validation scripts.
- Pagefind 1.6.0 runs post-build; @vite-pwa/astro 2.0.5 buildSW + Workbox; the service worker is classic and self-contained.
- TypeScript is pinned to 5.9.x for `astro check` compatibility; TypeScript 7 was not adopted without tooling evidence.
- All GitHub Actions are pinned by full commit SHA. Update the checks and lockfile together when upgrading.
