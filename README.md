# Athena

**One learning engine. Many disciplines. Real-world mastery.**

Athena is a static-first, local-first personal learning engine. It is not a course marketplace, a dashboard, or an LMS: it is a reusable engine for building focused academies and an opinionated learning ritual — read, recall, review, apply, reflect.

**Live:** <https://imdanialrashidi.github.io/Athena/> — deployed to GitHub Pages on the default `github.io` domain.

Version 1.0 ships two public academies on the engine:

- **Logos** — logic, evidence, and fair disagreement
- **Midas** — sales, negotiation, pricing, cash flow, and building a small business

The engine itself stays multi-academy: each `academies/<slug>/config.ts` is discovered by glob, and the hub, academy switcher, and multi-academy backup scopes render from data. The root route redirects straight into the only public academy while there is exactly one; with two or more it opens the editorial hub.

## What is implemented

- **Academy entry** with a data-driven hub and academy switcher; with a single public academy the root opens it directly. Native Persian RTL shell throughout.
- **Today** with a real daily plan, due-review status, featured path, and a primary start action.
- **Knowledge library** with categories, levels, priorities, estimated reading time, filters, sorting, aliases in Persian and English, and concept pages with objectives, sources, notes, and bookmarks.
- **Learning paths** with ordered real units, prerequisite recommendations, and completion based on reviews — not page visits.
- **FSRS review** through a small `ts-fsrs` adapter, with reveal-before-rating, Again/Hard/Good/Easy, keyboard shortcuts, interval previews, session persistence, refresh resume, duplicate protection, and free review that does not change the schedule.
- **Universal practice engine** for `single-choice`, `multiple-choice`, `free-response`, `comparison`, `worked-example`, `scenario`, `multi-step-scenario`, and `reflection`, with answer-before-feedback, per-option critique, sample answers, rubrics, and explicit self-assessment.
- **Comparisons, evidence library, playbooks, real-world challenges, reflections, and a holdout transfer assessment.**
- **Progress** with separate objective accuracy, free-response self-assessment, review counts, due forecasts, skill breakdowns, sample sizes, mistakes, notes, and bookmarks — never a single opaque mastery score.
- **Static search** with Pagefind and a local normalized catalog fallback. Persian/Arabic letter variants, ZWNJ, and digit variants are normalized for lookup while original text is preserved for display.
- **Settings and data ownership** with theme, daily capacity, new-card limit, offline downloads, backup/import, preview, a transactional restore point before replacement, legacy full-file extraction, reset scopes, and storage diagnostics.
- **PWA offline** with a scoped service worker, digest-verified per-academy packs published through a worker-readable pointer, old-version retention, a Persian offline fallback, and prompt-based updates that never reload an active session without consent.
- **Build discipline** with Zod content validation, negative fixtures, internal link checking, first-load JavaScript budgets, axe accessibility tests, Playwright journeys, and Lighthouse budgets.

## Stack

Versions are pinned in `package.json`; the compatibility notes are in `docs/ARCHITECTURE.md`.

| Layer       | Used here                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------- |
| Framework   | Astro 7.4.13, `output: 'static'`                                                                  |
| Language    | TypeScript 5.9.3 (strict)                                                                         |
| UI          | Astro components, Preact 10.29.8 islands, Tailwind CSS 4.3.5, semantic CSS tokens                 |
| Content     | Astro Content Collections, Markdown + JSON, Zod schemas                                           |
| Learning    | `ts-fsrs` 6.0.1 behind a tested adapter                                                           |
| Persistence | IndexedDB via Dexie 4.4.7; localStorage only for theme and a non-authoritative study-tools mirror |
| Search      | Pagefind 1.6.0 + local catalog                                                                    |
| Offline     | `@vite-pwa/astro` 2.0.5 with a custom Workbox-backed service worker                               |
| QA          | Vitest 5.1.2, Playwright 1.65.1, axe-core, Lighthouse 13.6.0, Astro Check, ESLint, Prettier       |

## Requirements

- Node.js **>= 24.0.0** (local verification used Node 26.13.1; CI uses Node 24; `ts-fsrs` requires Node 24)
- pnpm **12.22.0** (`corepack enable` if needed)
- A modern browser
- Chrome or Chromium for the browser and Lighthouse audits

## Quick start

```sh
pnpm install
pnpm dev
```

The dev server runs at the URL Astro prints. No backend, account, API key, or network service is required after install.

### Production-style local build

```sh
pnpm build
pnpm preview
```

`pnpm build` validates content first, builds static pages, runs Pagefind, generates per-academy offline manifests, checks internal links, and writes `dist/`.

For a non-root base path:

```sh
BASE_PATH=/athena pnpm build
BASE_PATH=/athena pnpm preview   # serve dist at /athena through scripts/serve-static.mjs
```

The QA build adds the internal design gallery:

```sh
pnpm build:qa
pnpm preview:qa
# http://127.0.0.1:4173/athena/
```

## Commands

| Command                             | What it does                                                                                                                                                                     |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                          | Astro development server                                                                                                                                                         |
| `pnpm build`                        | Content validation + static build + post-build search/offline/link checks                                                                                                        |
| `pnpm preview`                      | Serve `dist/` locally with the small no-framework static server                                                                                                                  |
| `pnpm content:validate`             | Schema, cross-reference, editorial-body, uniqueness, route, and inventory validation                                                                                             |
| `pnpm content:inventory`            | Print the real demo-content inventory                                                                                                                                            |
| `pnpm check`                        | Astro/TypeScript template and type check                                                                                                                                         |
| `pnpm lint`                         | ESLint                                                                                                                                                                           |
| `pnpm format:check` / `pnpm format` | Prettier check / write                                                                                                                                                           |
| `pnpm test`                         | Vitest unit and integration tests                                                                                                                                                |
| `pnpm test:e2e`                     | Playwright browser, accessibility, offline, and update tests (builds the QA site automatically)                                                                                  |
| `pnpm verify`                       | Content validation, type check, lint, formatting, unit/integration tests, and build                                                                                              |
| `pnpm verify:public`                | Verify the built public artifact (exact public set in routes/data/catalog/manifests, digest-pinned manifests, no QA/design routes, base paths, PWA scope; base is auto-detected) |
| `pnpm audit:a11y`                   | Axe accessibility suite in both themes plus responsive overflow checks                                                                                                           |
| `pnpm audit:bundle`                 | Eager and interaction-inclusive JavaScript gzip estimates plus runtime-data budgets from the built artifact                                                                      |
| `pnpm audit:perf`                   | Three-run mobile Lighthouse medians computed independently per gated metric (base auto-detected)                                                                                 |
| `pnpm audit:sources`                | Public-build URL/DOI/Crossref audit with live/blocked/gone/metadata-only/unreachable outcomes (network, read-only)                                                               |
| `pnpm audit:visual`                 | Capture the responsive screenshot audit (server must be running)                                                                                                                 |
| `pnpm academy:new <id>`             | Scaffold a new QA/draft academy without overwriting anything                                                                                                                     |

The latest executed evidence, including statuses and exact outputs, is in [`docs/VERIFICATION.md`](docs/VERIFICATION.md). The verification policy and risk map are in [`docs/QUALITY.md`](docs/QUALITY.md).

## Repository map

```text
academies/
  logos/            config, content, assets
src/
  pages/            static routes and JSON data endpoints
  layouts/          base document, app shell
  components/       design primitives, editorial and learning UI
  islands/          Preact interactions that genuinely need state
  engine/
    content/        academy registry, repository, validators
    learning/       session and progress domain logic
    review/         FSRS adapter and deterministic queue
    exercises/      grading and deterministic option order
    storage/        Dexie schema, repositories, backup, mirror, errors
    offline/        content manifest download and cache verification
  styles/           semantic tokens, editorial prose, screen-specific CSS
  schemas/          Zod contracts for config, content, and backups
  sw.ts             scoped service worker
  scripts/          tiny progressive-enhancement scripts
scripts/            validation, build, scaffold, audits, static server
tests/              unit, integration, negative fixtures, and Playwright E2E
docs/               scope, architecture, design, authoring, quality, evidence
```

## Adding content or an academy

Content lives with its academy under `academies/<slug>/content/`. Read [`docs/CONTENT-AUTHORING.md`](docs/CONTENT-AUTHORING.md) for the complete contracts, examples, source rules, and editorial workflow.

To add an academy without touching engine code:

```sh
pnpm academy:new studio --name "Studio" --title "هنر ساخت"
```

The scaffold is created in QA/draft state. Replace the draft content, add real sources, run `pnpm content:validate`, and only then set `release: 'public'` in its config and publish the content. The engine discovers the academy from `academies/*/config.ts`.

Reuse is proven in the test suite: the synthetic `beta` academy in the Vitest storage and backup suites exercises per-academy review, note, preference, and backup-key isolation; `academies/qa-fixture/` proves config/content discovery in the QA build; and `scripts/verify-public-build.mjs` asserts that the public artifact contains exactly the configured public academies (routes, data namespaces, catalog, offline manifests), no QA or design output, digest-pinned manifests, and base-aware links.

## Data, privacy, and offline limits

- All personal progress, review history, attempts, notes, bookmarks, and challenge state live in this browser's IndexedDB, scoped by academy.
- There is no account, analytics, telemetry, runtime AI, external paid API, or cloud sync in v1.
- Theme and a small bookmark/note status mirror live in localStorage. IndexedDB remains authoritative.
- Browser storage can be evicted. Take backups from Settings; backups can contain personal notes and must be kept private.
- Offline access requires one online visit and a completed per-academy download. External DOI/source links are not guaranteed offline; internal summaries are.
- An interrupted or failed download is never marked ready. The previous complete cache remains until a new download is verified.
- The app never activates a new service worker mid-session without the user pressing **به‌روزرسانی**. Session state is persisted after every rating/attempt.
- Local data is not a security sandbox: any code on the same origin can read same-origin storage. This is disclosed in the product and documentation, not presented as encryption.

## GitHub Pages

The live site is <https://imdanialrashidi.github.io/Athena/>, served from the default GitHub Pages domain with no custom domain or `CNAME`. The project site uses the repository name as its base path:

```sh
BASE_PATH=/Athena SITE_URL=https://imdanialrashidi.github.io pnpm build
pnpm preview
```

The production build is a plain static artifact. `pnpm build` runs Pagefind, writes per-academy offline manifests, checks every internal link, and records the base path in the artifact. `pnpm verify:public`, `pnpm audit:bundle`, and `pnpm audit:perf` read that base from the built output, so they do not need a hardcoded repository name.

`.github/workflows/pages.yml` deploys automatically on every push to `main` (and by manual dispatch). The build job runs content validation, type checking, linting, formatting, unit/integration tests, the production build, public-artifact verification, and the first-load JavaScript budget before uploading. The deploy job has only `pages: write` and `id-token: write`; after publishing it checks the live home page, PWA manifest, service worker, and academy route. Docs-only pushes skip deployment.

Pull requests run `.github/workflows/ci.yml`, which applies the same checks without deploying. Browser, accessibility, visual, source, and Lighthouse audits remain explicit local release checks (`pnpm test:e2e`, `pnpm audit:a11y`, `pnpm audit:visual`, `pnpm audit:sources`, `pnpm audit:perf`) so the deploy gate stays deterministic and does not depend on shared-runner lab timing. See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md#10-deployment) for base-path, service-worker scope, cache, and release details.

## Design

The visual system is documented in [`docs/DESIGN.md`](docs/DESIGN.md). The short version: quiet editorial composition, native Persian typography with local Vazirmatn, deliberate RTL geometry, no decorative gradients, no fake KPIs, restrained motion, and a semantic token layer shared by two independent academy accents.

## Credits

- **Vazirmatn** variable font — SIL Open Font License; local WOFF2 files and license are bundled.
- **Lucide** icon geometry — ISC license; a small subset is inlined as SVG.
- Demo bibliographic entries name the original authors and sources; citation details are in the app's Evidence pages and in [`docs/CONTENT-INVENTORY.md`](docs/CONTENT-INVENTORY.md).
