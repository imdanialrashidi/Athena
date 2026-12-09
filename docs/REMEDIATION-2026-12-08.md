# Remediation report — 2026-12-08

**Baseline reviewed:** `c8d316ae40e8554bd0dff20a60038a1e907e4938` · **Scope:** every finding in
[ENGINEERING-REVIEW.md](ENGINEERING-REVIEW.md) · **Working tree:** baseline plus this uncommitted
remediation (no commit, push, deploy, or publish was performed).

This report records what changed, the regression that proves it, and what remains explicitly owned.
The review remains the point-in-time audit; the owner documents were updated where a contract changed.

## Status by finding

| ID        | Status | Change                                                                                                                                                                     | Proof                                                                                                  |
| --------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| OFF-01    | Fixed  | Unique digests-pinned pack caches, worker-readable pointer, transactional promotion, cross-tab lock, abandoned-pack sweep                                                  | `tests/unit/offline-manifest.test.ts` (race, abort, delete isolation, corrupt/evicted); offline e2e    |
| OFF-02    | Fixed  | Network-first mutable data/search index, per-document pointer selection, never rewrite a pack, offline destination badges                                                  | `offline.spec.ts` (update serves new data bytes verified against the new digest; offline review works) |
| OFF-03    | Fixed  | Readiness = controlling worker + verified committed pack; distinct absent/stale/evicted/corrupt/unknown states; no silent evict                                            | offline unit tests (worker blocked, cache failure, missing files); settings e2e                        |
| DATA-01   | Fixed  | Export in one read transaction; transactional restore point before replace; signature detects interleaved writes; archival label                                           | `backup.test.ts` (consistent snapshot, concurrent-write rejection, restore point recovery)             |
| DATA-02   | Fixed  | Token-owned selection; stale reads/errors ignored; confirm bound to previewed file + target                                                                                | `selection-gate.test.ts`; settings e2e covers preview/invalid JSON                                     |
| DATA-03   | Fixed  | Slot-owned attempt ids, one answer per slot, kind/mode/item/cursor invariants, transactional session start/finish, stored reconcile                                        | `session-invariants.test.ts` (two tabs, wrong item/kind/mode/cursor, post-reset, pending rating)       |
| DATA-04   | Fixed  | Explicit previewed extraction of one academy from a legacy full file; strict replace rules unchanged                                                                       | `backup.test.ts` (legacy single-academy full file leaves the other academy untouched)                  |
| LEARN-01  | Fixed  | Holdout bounded to current bank; first assessed outcome; retries/retired/rubric reported separately; assessment retries excluded                                           | `metrics.test.ts`; `practice.test.ts`; Midas e2e checks rubric bank inventory                          |
| LEARN-02  | Fixed  | Shared destination model (practice/scenario/archived); distinct content/network/storage practice errors; orphan history stays readable                                     | `destinations.test.ts`; practice runner error states                                                   |
| LEARN-03  | Fixed  | Cap re-checked inside the review transaction; resume budget reconciliation; cross-group new-card selection; stale sessions closed                                          | `queue.test.ts`, `session.test.ts`, `session-invariants.test.ts`                                       |
| LEARN-04  | Fixed  | Durable revision-scoped drafts before feedback display; restore on reload; final attempt atomically once                                                                   | `practice-draft.test.ts`, `session-invariants.test.ts`; `drafts.spec.ts`                               |
| LEARN-05  | Fixed  | Today hydrates saved duration and first unread path step; mixed CTA uses `practiceEntry(mode=mixed)`                                                                       | `today.spec.ts`; `pathCompletion` shared by Today and the path page                                    |
| SEARCH-01 | Fixed  | One 0/1/2+ query policy; immediate invalidation; short state; manual submit bounded to valid queries                                                                       | `search.test.ts`; unit policy; search e2e still passes                                                 |
| SEARCH-02 | Fixed  | Academy filtering while walking ranked results (no global 200 cutoff), fragment hydration capped to displayed results, catalog merge with distinct failure/no-hit messages | `search.test.ts`; per-academy catalog shard verified by the artifact check                             |
| DATA-05   | Fixed  | Writer/schema share limits; challenge truncation bug fixed; session semantic validation; cross-academy session refs; export/import agree; v3 repair migration              | `backup.test.ts` boundary/semantic suite; `migration.test.ts`                                          |
| DATA-06   | Fixed  | Notes/bookmarks expand, notes edit/delete, operation-local errors, mirror reconciled from IndexedDB, archived bookmark state                                               | `progress-notes.spec.ts` (7 notes, edit, failed delete, delete, academy isolation)                     |
| UX-01     | Fixed  | Shortcuts respect dialogs, editables, modifiers, repeat, composition, handled keys; practice Escape is non-destructive                                                     | `keyboard.test.ts`; `keyboard.spec.ts` (palette rating does nothing; textarea Escape stays)            |
| BUILD-01  | Fixed  | CLI discovers Markdown recursively, matching Astro's `**/*.md`; nested body/reference checks                                                                               | `content-validation.test.ts` nested fixture                                                            |
| BUILD-02  | Fixed  | Demo minima apply only to enabled features; universal invariants stay; scenario reflection honors `journal`                                                                | `publish.test.ts` feature-driven minima; QA fixture with disabled features                             |
| BUILD-03  | Fixed  | Verifier parses configs independently, checks exact public set in routes/data/catalog/manifests, verifies QA exclusion, live probe uses verified list                      | `verify:public` run below; QA fixture e2e                                                              |
| QA-01     | Fixed  | Version-switch tests use isolated artifacts; Midas/two-academy, QA, Today, search, keyboard, draft and notes matrices; 404 required                                        | Playwright suite below                                                                                 |
| PERF-01   | Fixed  | Progress projection replaces full review/practice/holdout payloads; per-academy catalog shards; runtime-data budgets; dedupe decision documented                           | `audit:bundle` runtime data section; Progress requests one projection                                  |
| QA-02     | Fixed  | Independent median per gated metric; raw samples retained; eager vs interaction-inclusive JS reported separately                                                           | `audit-medians.test.ts`                                                                                |
| EDIT-01   | Fixed  | Source audit matches the public build, classifies live/blocked/gone/metadata-only/unreachable/DOI-unverified per source                                                    | `source-status.test.ts` mocked status matrix                                                           |
| HARDEN-01 | Fixed  | In-base unique digest-pinned manifest rows, safe-integer bytes, canonical UTC instants with legacy normalization, bookmark path/id resolution, SVG allowlist               | offline/schema/svg tests                                                                               |
| DOC-01    | Fixed  | AGENTS wording reconciled; owner docs updated; VERIFICATION chronology and residuals recorded; review banner links here                                                    | this report + doc diff                                                                                 |

## Verification executed for this remediation

All commands ran from `/home/danial/Documents/GitHub/Athena-template`.

| Command                                                                  | Result                                                                                                                                        |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm content:validate`                                                  | Passed, exit `0`; 3 academies validated (Logos, Midas, QA fixture), 1,021 concepts, 3,085 cards, 811 exercises, 120 holdouts                  |
| `pnpm check`                                                             | Passed, exit `0`; 156 files, 0 errors, 0 warnings                                                                                             |
| `pnpm lint`                                                              | Passed, exit `0`                                                                                                                              |
| `pnpm format:check`                                                      | Passed, exit `0`                                                                                                                              |
| `pnpm test`                                                              | Passed, exit `0`; 176 tests across 27 files                                                                                                   |
| `BASE_PATH=/Athena-template SITE_URL=https://example.invalid pnpm build` | Passed, exit `0`; 1,859 pages, 1,727 indexed, manifests with SHA-256 rows (Logos 3,052 files/71.87 MiB; Midas 2,636/52.37 MiB)                |
| `BASE_PATH=/Athena-template pnpm verify:public`                          | Passed, exit `0`; exact public set, QA fixture absent from routes/data/catalog/manifests/HTML                                                 |
| `BASE_PATH=/Athena-template pnpm audit:bundle`                           | Passed, exit `0`; Settings 63.9 KiB (budget 90), Review 69.4/75, Practice 61.6/65, concept 16.5/40, path 15.9/40; runtime data within budgets |
| `pnpm test:e2e`                                                          | Passed, exit `0`; 84/84 tests in 10.9 minutes                                                                                                 |
| `BASE_PATH=... pnpm audit:perf`                                          | Not run in this environment (three-run Lighthouse medians remain a local release check)                                                       |
| `pnpm audit:sources`                                                     | Not run (network audit kept as a local release check; classification is unit-tested)                                                          |

Final Playwright run (QA build at `/athena/`, one Chrome worker):

| Spec                                   | Coverage                                                                 |
| -------------------------------------- | ------------------------------------------------------------------------ |
| `journey`, `interactions`, `settings`  | existing journeys, palette, backup/restore, invalid file                 |
| `a11y`                                 | hub, Logos, Midas Today, path, dossier + 5 widths × 2 themes             |
| `offline`, `zz-update`                 | download/fallback, failure, eviction, update data digest, consent update |
| `review-recovery`                      | review session conflict/recovery                                         |
| `today`, `midas`, `qa-fixture`         | preference hydration, path continuation, academy isolation, QA lane      |
| `keyboard`, `drafts`, `progress-notes` | palette shortcut guard, draft resume, note management                    |

## Explicit decisions and residual ownership

- **Offline byte duplication (PERF-01).** Shared immutable bytes (Pagefind index, global catalog, hashed
  shell assets) stay inside each per-academy pack: 8.54 MiB of a two-pack build is intentionally shared.
  Per-academy deletion must never break another pack, and refcounted ownership across tabs/caches would
  add more failure modes than the measured saving justifies at this scale. `audit:bundle` now reports the
  shared cost and enforces runtime-data budgets. Revisit only with an owner decision and a refcount design.
- **Pre-pointer offline packs (OFF-01).** A legacy release-named cache is adopted when its content hash
  matches the current manifest; otherwise the user is asked to re-download. Old partial caches are never
  served.
- **DATA-04.** Historical full files are supported through the explicit extraction flow, not by relaxing
  replace rules. A file that does not contain the selected academy still fails with no writes.
- **Editorial and device evidence (DOC-01).** Native Persian editorial quality, full citation support,
  reduced-motion/screen-reader/physical-device checks, Firefox/Safari, field INP, and Lighthouse medians
  are not claimed by this remediation. They stay explicit release checks in [VERIFICATION.md](VERIFICATION.md).
- **No destructive migration.** The v3 migration repairs impossible session rows and adds drafts; it does
  not truncate private note or challenge text. Legacy over-limit challenge reflections remain importable
  under a documented tolerance while new writes are capped.

## Residual gaps (not regressions, not claimed fixed)

- The full multi-step state machine for every exercise renderer is browsed for representative types; the
  draft policy is unit-tested and two renderers (multi-step practice, standalone scenario) have browser
  resume tests.
- Search result ranking remains Pagefind's; the catalog merge is a normalized title/alias fallback, not a
  Persian stemmer.
- A third **public** academy is not shipped. The QA fixture exercises the discovery/isolation path only in
  the QA lane.
- The exact two-academy/two-release offline matrix (Logos at V1, Midas at V2, then disconnect) is covered
  by pointer selection, network-first data and manifest verification in unit/artifact checks, but it is not
  scripted as one browser scenario. The existing browser tests cover single-pack update, eviction, failure,
  data-digest refresh and per-academy isolation.
- No new CI browser lane was added: the deterministic build/unit gate stays cheap, and the browser,
  accessibility, source and Lighthouse lanes remain local release checks per [QUALITY.md](QUALITY.md).
