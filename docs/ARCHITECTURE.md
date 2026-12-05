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

With exactly one public academy the root route renders an instant redirect into it and the shell drops the academy switcher, the multi-academy backup scopes, and the all-academy search scope. Every one of those returns as soon as a second public academy exists; no component branches on a specific academy slug. The 2026-12-05 build has two public academies (Logos and Midas), so the hub and switcher are active.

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

**Build-time protection.** `pnpm content:validate` (and `prebuild`) checks schemas, namespaced/global ids, slug collisions, cross-references, option correctness, path references, published-only references, feature consistency, holdout isolation, source references, body length/required sections/raw HTML/placeholders, and minimum demo counts for `release: 'public'`. It fails with the exact file path and reason; it never drops invalid content silently. Astro's collection schemas provide a second, independent build-time validation.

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

Review ratings are committed by `commitReview` in one Dexie transaction over `reviewEvents`, `reviewStates`, and `sessions`:

- The event id is deterministic (`review:<sessionId>:<cardId>` or `free:<sessionId>:<cardId>`), so an accidental double click is a no-op.
- The session cursor is advanced in the same transaction; a failed write does not advance the UI.
- A stale expected state or cursor returns a conflict rather than overwriting another tab's review.
- Free review records history but does not write `reviewStates`.

Attempts use the same idempotent pattern. For free-response and scenario items the written answer is committed before the sample/rubric is revealed; the attempt is written without advancing the session, and the self-rating advances it in one transaction. The pending-rating stage is derived from the unrated attempt at the cursor, so a reload resumes the rating instead of skipping it; no extra session field is persisted. Objective attempts and reflections record and advance immediately.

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
- holdout seen/correct counts.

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
| `meta`         | `key`                                                     | Last backup, last restore, offline metadata     |

- **Isolation.** Every personal row carries `academyId`. Repository reads filter by academy. Integration tests seed a second synthetic academy to prove that one academy's reviews, notes, and preferences never leak into another's.
- **Migration.** v1 is the initial schema; v2 adds query indexes and the `meta` table. A fresh DB is created at v2; an existing v1 DB is upgraded in place. `tests/integration/migration.test.ts` seeds v1, opens v2 through `AthenaDB`, and verifies records and new indexes.
- **Transactions.** Multi-store changes (review event + state + cursor; import/reset) use a single Dexie `rw` transaction. The injected-failure backup test proves rollback.
- **Quota/unavailable storage.** Errors are normalized into actionable Persian messages. A write is never reported as successful before commit. `navigator.storage.persist()` is requested only from Settings and its outcome is not promised.
- **Cross-tab.** Unique event ids and expected cursor/state guards prevent double counting and silent overwrite. UI surfaces a reload action on conflict.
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

Import behavior:

- File size limit 20 MB, enforced by both preview and import; parse errors, incompatible versions, duplicate ids, count mismatches, cross-academy records, unknown academy ids, and invalid session cursors are rejected before any write. Export is not rejected when current data exceeds the limit: 20 MB is a restore guard, so an over-limit file can be written but cannot be previewed or imported. Nothing is truncated silently.
- `planRestore(raw, { target, allowedAcademyIds })` is the only place that decides whether a file fits the selected target; `applyRestore(plan)` is the only writer. The Settings UI previews a count summary, renders the plan, and takes a fresh export of the current scope before replacing.
- Restore is a **replace** of the selected scope, never an ambiguous merge. Full-scope import requires a full-scope file that contains every public academy in the build; single-academy import requires a single-academy file with the matching id.
- Before any delete/write, import rejects global primary-key collisions (review events, attempts, sessions, notes) whose existing row belongs to another academy; preferences must use `academy:<academyId>`. This prevents a crafted single-academy file from overwriting another academy.
- All deletes/inserts run in one transaction. A mid-write failure rolls back to the pre-import state; the UI reports failure.
- Unknown/orphan historical card or exercise ids are preserved rather than silently remapped. Content identity is stable ids, not titles or slugs.

## 8. Offline and updates

- `@vite-pwa/astro` integrates Workbox; `src/sw.ts` is the custom service worker built with `strategies: 'buildSW'` and a Workbox-injected precache manifest.
- The service worker is registered only under the site base; scope/cache names are base-aware.
- **Shell precache:** root index, offline fallback, hashed `_astro` assets (JS/CSS/fonts), brand icons, manifest, and generated icons. Academy HTML is intentionally not precached.
- **Activation:** `cleanupOutdatedCaches()` and `clientsClaim()` are registered at module scope, so they run for the activation that installs them. A waiting worker still stays waiting until the page sends `SKIP_WAITING`; it never reloads an active session on its own.
- **Per-academy download:** `scripts/postbuild.mjs` generates `/offline-manifests/<slug>.json` containing navigation URLs (directory routes), data endpoints, Pagefind files, shared assets, sizes, and a deterministic content hash. `src/engine/offline/protocol.ts` is the dependency-free manifest/cache protocol (record key, cache-name grammar, download marker, strict manifest reader), shared by the Settings island, the service worker, and tests. `downloadStatus(manifest)` derives `absent`, `ready`, `stale`, or `evicted` from the record plus cache verification; the Settings island renders that state instead of re-deriving it. The download opens a versioned content cache, fetches with bounded concurrency, verifies byte sizes and completeness, and only then records readiness. A failed/aborted attempt deletes the new cache and leaves the old complete version/record intact.
- Download requests carry an `athena-download` marker; the service worker forwards them to the network before any content-cache lookup, so an update cannot silently re-cache the previous version. The response is stored under its canonical URL for offline routing.
- **Routing:** navigations are network-first with a 4-second timeout. Any HTTP response, including 404 and 5xx, is returned untouched; only a rejected fetch or a timeout falls back to the downloaded content caches, then the precached Persian offline page, then an inline Persian fallback. Subresources are cache-first across content caches then network.
- **Search offline:** Pagefind files are included in the academy manifest; the search island falls back to the local catalog with a visible label when the index is unavailable.
- **Updates:** Workbox prompt mode; the waiting worker never auto-reloads an active page. The user can dismiss or activate. All review/attempt state was committed transactionally, so activation/reload resumes a valid session.
- **Caches are separate from personal data.** Deleting a download does not touch IndexedDB; resetting learning data does not delete caches.
- **First visit online** is required for the initial shell and any download. External DOI/source links are not guaranteed offline.

## 9. Performance, accessibility, and security

- Long-form pages are static HTML; heavy learning/storage code is in islands or dynamically imported on interaction. First-load JavaScript is measured from actual built HTML (`scripts/audit-bundle.mjs`). Budgets: settings 90 KiB, review 75 KiB, practice 65 KiB, and the first concept/path pages 40 KiB each (all gzip); Today is measured without a separate cap. Academy slugs come from the offline manifests, and the concept/path pages come from `dist/data/catalog.json`, not hardcoded names.
- Local font WOFF2 with preloads, no font CDN. No external runtime requests are required.
- Pages use landmarks, one `h1` per route, skip link, focus-visible rings, logical CSS properties, 44px minimum primary targets, `aria-live` for session/feedback/status changes, and reduced-motion handling.
- Axe is run in both themes on all key screens; keyboard paths cover skip link, theme, command palette focus return, rating shortcuts, and session resume.
- Untrusted input boundaries: imported backups and content files are validated with strict schemas; Markdown raw executable HTML is rejected; notes/backups are rendered as text, never executed; service workers scope only the project base and never delete caches outside the project's `athena-content-*` namespace.
- Personal data is not a security sandbox: same-origin code can read IndexedDB. Backups may contain notes and must remain private. No analytics/telemetry.

## 10. Deployment

- The build is static and base-path aware. `BASE_PATH=/Athena SITE_URL=https://imdanialrashidi.github.io pnpm build` emits the artifact served at `https://imdanialrashidi.github.io/Athena/`. The default GitHub Pages domain is used; there is no custom domain, `CNAME`, or server runtime.
- `site`, `base`, manifest `start_url`/`scope`, service-worker scope, internal links, and content URLs all use the base. The internal link checker strips the configured base while checking `dist/`. Verification scripts detect the built base from the offline manifest (or the root HTML asset URL) and accept `BASE_PATH`/`AUDIT_BASE` as explicit overrides.
- `.github/workflows/pages.yml` deploys on every push to `main` and on manual dispatch. The build job runs the deterministic quality gate (content validation, type check, lint, format, unit/integration tests), builds at the repository's Pages base, verifies the public artifact and first-load JavaScript budget, then uploads the artifact. The deploy job holds only `pages: write` and `id-token: write`, publishes through the `github-pages` environment, and probes the live home page, PWA manifest, service worker, and academy route after deployment. Docs-only pushes do not redeploy.
- `.github/workflows/ci.yml` runs the same deterministic checks for pull requests and manual runs, without Pages permissions or deployment. Browser/accessibility/visual/source audits and Lighthouse medians remain local release checks (`pnpm test:e2e`, `pnpm audit:a11y`, `pnpm audit:visual`, `pnpm audit:sources`, `pnpm audit:perf`) so a deploy is not blocked or delayed by shared-runner browser or lab-timing variance.
- GitHub Actions are pinned by full commit SHA, job permissions are least-privilege, and installation uses the frozen pnpm lockfile. The Pages source is the GitHub Actions workflow build type, not a branch folder.
- Cache release identity: each content manifest carries a content hash; its cache name is `athena-content-<hash>:<academySlug>` (colon delimiter, safe for hyphenated slugs). The service worker precache itself is Workbox-revisioned. Old content caches for an academy are removed only after a new download is verified.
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
