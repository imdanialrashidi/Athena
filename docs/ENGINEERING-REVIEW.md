# Athena — Engineering Review & Remediation Handoff

> **Remediation status (2026-12-08):** every finding below was addressed in the working tree. See
> [REMEDIATION-2026-12-08.md](REMEDIATION-2026-12-08.md) for the finding-to-test map, executed
> evidence and explicit residual decisions. This section is a point-in-time audit and is not
> rewritten by the remediation.

**Reviewed:** 2026-12-08 (Asia/Tehran) · **Baseline:** `c8d316ae40e8554bd0dff20a60038a1e907e4938` · **Change scope:** report only

## Executive assessment

**Do not use the green static checks as a release sign-off.** The non-root public build, content validation, type checking, lint, formatting and all 110 existing unit/integration tests passed. Targeted browser and domain checks nevertheless reproduced defects in offline readiness, two-tab practice, holdout reporting, and search. The highest-priority untested release paths are offline publication/selection under interruption and recovery of personal data across tabs and academy releases.

The architecture is worth preserving: static Astro pages, targeted hydration, Dexie transactions, stable content IDs, a separate holdout bank, rollback on failed restore writes, and explicit PWA updates. Land narrow fixes and regression tests; do not rewrite the engine, loosen backup validation, remove historical rows, force a reload, or add a backend to address these findings.

**Scope.** Reviewed the application and build/test paths across source, persistence, offline/update, review, practice, progress, search, navigation, authoring, CI, and release verification. Validated both shipped content trees structurally and sampled editorial tooling; this is not a line-by-line fact-check of 1,020 lessons or 518 evidence records, a full manual accessibility audit, or a security certification. This is a point-in-time audit, not a second product or verification policy. Use [ATHENA-SCOPE.md](ATHENA-SCOPE.md) for acceptance, [ARCHITECTURE.md](ARCHITECTURE.md) for implementation contracts, and [QUALITY.md](QUALITY.md) for release gates. File anchors refer to the reviewed revision; locate the named symbols if lines have moved.

**Priority:** P1 = data safety, correctness or a core promise that should be resolved before release; P2 = material functional, reuse, UX or verification defect; P3 = bounded improvement. **Evidence:** _Reproduced_ means observed in a targeted browser/domain check; _Inspection_ means a specific code path was traced but not independently executed; _Decision_ means the behavior or scope needs explicit product direction. No production data was used.

## P1 — Fix or obtain an explicit release decision

### OFF-01 — The service worker serves downloads before they are verified

**Evidence:** Inspection · **Acceptance:** A6 · [download and cleanup](../src/engine/offline/manifest.ts#L101-L197), [worker cache lookup](../src/sw.ts#L97-L115), [cache protocol](../src/engine/offline/protocol.ts#L27-L47).

The downloader writes directly into a name recognized by `isContentCache` before verification. The worker enumerates every matching cache, regardless of record or completeness, and returns the first response it finds. A first download can therefore serve partial content; a browser terminated mid-download can leave that cache indefinitely. A same-version race is worse: the two attempts share a cache key, so a failed/cancelled attempt can delete a cache the other attempt has verified. Multi-academy downloads also share a read-modify-write record in `localStorage`, without serialization across tabs.

**Change:** Stage under a unique, non-servable identity. Publish a verified pointer in worker-readable storage scoped to app/base/academy. Keep the prior complete pointer active until promotion; coordinate same-scope download, promotion, eviction and deletion across tabs; clean abandoned stages without deleting any active version. Do not use enumeration order as a selector. Handle aborts through verification and promotion, not just during file fetches.

**Acceptance test:** Delay one file; after some others are written, go offline and request a staged route with no prior download (fallback) and with a prior download (old complete version). Simulate an interrupted tab and race two attempts for the same manifest, with one aborting. Reload and verify exactly one active complete version, and that deleting one academy leaves the other academy's download and personal data intact.

### OFF-02 — Online pages can consume stale data from offline packs

**Evidence:** Inspection · **Acceptance:** A3/A6 · [navigation and asset strategies](../src/sw.ts#L53-L115), [manifest's shared files and stable URLs](../scripts/postbuild.mjs#L148-L190), [update test](../tests/e2e/offline.spec.ts#L123-L170).

An online navigation gets current HTML, but unversioned `review.json`, `practice.json`, `catalog.json` and Pagefind bootstrap/index files are cache-first. Suppose Logos was downloaded at V1 and Midas at V2. Both packs contain shared URLs, and the worker accepts the first matching response. Even when the network is healthy, a V2 route can use V1 data; new exercises can fail to load or newer titles can be absent from search. Bypassing the cache for the downloader does not fix normal reads. The existing update test inspects a rewritten HTML entry in Cache Storage, not the data used by the app.

**Change:** Make stable mutable resources network-first with a bounded fallback, or use release-qualified data/index URLs and select a coherent release for each document. Keep fingerprinted static assets cache-first. Decide explicitly how offline cross-academy results indicate an undownloaded destination. Integrate with OFF-01; a fallback must never serve an uncommitted stage.

**Acceptance test:** Keep two packs on different versions, serve a V2 concept/practice link online, and prove that the linked V2 item and current search result load. Then disconnect and verify each downloaded academy serves internally compatible HTML, data, and search files rather than a mixture.

### OFF-03 — Settings says “ready offline” without a usable worker or a provably complete pack

**Evidence:** Reproduced (no worker); Inspection (stale/offline completeness and byte verification) · **Acceptance:** A6 · [support check and download](../src/engine/offline/manifest.ts#L32-L34), [verification and derived state](../src/engine/offline/manifest.ts#L143-L243), [Settings state effects](../src/islands/SettingsPanel.tsx#L173-L209), [registration failure handling](../src/scripts/pwa.ts#L44-L68).

In Chrome with workers disabled but Cache Storage available, a full Logos download reached the ready message, `navigator.serviceWorker.controller` was false, and an unvisited concept failed offline with `ERR_INTERNET_DISCONNECTED`. In addition, `storedDownloadState` equates the existence of the named cache with readiness, including when the latest manifest cannot be fetched; `downloadStatus` returns `stale` before testing the old pack's files. A body with the advertised length but different bytes is accepted because the manifest hash is only used as a version label, with no per-file verification. A cache-read exception is swallowed in Settings and can leave an optimistic status visible.

**Change:** Derive readiness from usable worker control for the correct scope **and** a committed pack whose contents are present, including when offline; distinguish checking, unavailable, current, intact older copy, and evicted/corrupt states. Persist the installed pack's verification metadata. Verify body digests if claiming exact release integrity, not just transfer length. Keep static browsing usable when installation is blocked. Do not silently evict all versions because of a transient cache error.

**Acceptance test:** Worker blocked/uncontrolled, offline after one required entry is removed, stale but intact pack, cache API failure, and a same-length changed response. Only verified and routable packs may be described as ready.

### DATA-01 — The safety backup can be inconsistent or unusable after replacement

**Evidence:** Inspection · **Acceptance:** A5 · [export reads](../src/engine/storage/backup.ts#L13-L55), [restore input limit](../src/engine/storage/backup.ts#L117-L138), [download and replacement](../src/islands/SettingsPanel.tsx#L304-L320), [confirmation path](../src/islands/SettingsPanel.tsx#L378-L406).

Export reads each table separately, so a review or practice commit between reads can produce valid-looking JSON whose event, FSRS state and cursor come from different snapshots. Import then starts a download via `anchor.click()` and treats that as a fresh safety backup; it cannot tell whether the download was blocked, cancelled, or actually saved. Even when export explicitly warns that the file exceeds the 20 MiB restore limit, it returns `true` and replacement proceeds. A second tab can also write after snapshotting but before replacement and have that work deleted without being captured.

**Change:** Snapshot all covered tables in a single read transaction and run the complete restore-compatible validation on any file used as a rollback artifact. Preserve the existing policy allowing a labelled archival export above the restore cap, but do not use that export as a recovery guarantee. For replacement, require a demonstrably recoverable pre-image (for example a transactional local rollback snapshot plus an explicit file handoff), and detect writes between preview/snapshot and replacement. If no supported recovery artifact can be created, stop before mutation and explain alternative scopes. Keep replace semantics and transaction rollback.

**Acceptance test:** Interleave a review commit with export; the file contains either the complete pre- or post-commit state. Prevent a usable backup, or commit a second-tab edit between snapshot and replacement; assert no data is silently discarded. Test an over-limit scope and confirm the distinction between an archive and a usable recovery artifact.

### DATA-02 — Asynchronous file selection can preview and restore the wrong backup

**Evidence:** Inspection · **Acceptance:** A5 · [file read and shared state](../src/islands/SettingsPanel.tsx#L347-L375), [restore plan selection](../src/islands/SettingsPanel.tsx#L444-L459).

`onImportFile` updates the filename before awaiting `file.text()`, and the parsed payload/preview afterward. None of those writes is guarded by a selection generation. If an earlier file finishes after a later file, the filename can refer to B while the preview/restore plan holds A. Error and input-reset writes have the same ordering problem. The operation replaces personal data rather than merging, so even a rare misbinding matters.

**Change:** Model selection as one result keyed by a request token, including filename, payload, scope compatibility and summary. Ignore stale completions/errors and disable confirmation while the current selection is reading. Bind the confirmation to the exact previewed file and target; invalidate the plan on change.

**Acceptance test:** Defer reading A, select B, complete B then A, and check that filename, preview, confirm target and written rows all refer to B. Repeat with A invalid and with file selection cancelled. Assert no write before explicit confirmation.

### DATA-03 — Practice can persist two answers for one self-assessment slot

**Evidence:** Reproduced (two-tab browser session, two distinct answers and one rating) · **Acceptance:** A3/A5 · [attempt ID and commit call](../src/islands/PracticeRunner.tsx#L223-L247), [attempt transaction](../src/engine/storage/repository.ts#L174-L223), [rating transaction](../src/engine/storage/repository.ts#L379-L414), [resume phase](../src/engine/learning/session.ts#L149-L169).

Open a free-response exercise in tab A, then open `?resume=1` in tab B before submitting. Submit different text in each tab, then self-rate in B. Both attempts are present under the same `sessionId`; A is left unrated. Each tab generates its own run ID, and the cursor intentionally does not advance until the first rating. The repository checks the attempt ID rather than the logical slot. Separately, `commitReview` and `commitAttempt` validate the cursor/academy, but not that the current queue item, kind and mode match the caller. A domain check submitted `card-other` when `card-expected` occupied the cursor; it committed and completed the one-card session. That is a service invariant failure, not a claim that the ordinary UI currently sends that wrong card.

**Change:** Identify resumable attempts by a durable session slot and enforce one pending answer per slot in the transaction. Confirm queue identity, academy, session kind, mode, cursor and pending/rated state before any history or scheduler write. Return the committed answer/rating for a legitimate retry; do not treat a conflicting payload as accepted. Keep standalone scenario attempts separate. Use the same invariant for reconciliation saves so a repair in one tab cannot overwrite a newer cursor from another.

**Acceptance test:** Two tabs sharing the slot produce one answer and one rating; the losing tab can reload the canonical answer without overriding it. Assert wrong-item, wrong-kind, stale and post-reset calls write no event/attempt and do not advance. Retain the normal reload-before-rating flow and existing history without rewriting IDs in place.

### DATA-04 — Adding Midas makes an older Logos-only full backup non-restorable in Settings

**Evidence:** Inspection · **Acceptance:** A5 · [strict target rules](../src/engine/storage/backup.ts#L156-L198), [two public academies](ATHENA-SCOPE.md#12-demo-content--reuse-proof), [backup contract](ARCHITECTURE.md#7-backup-and-restore).

A V1 full-scope file created while Logos was the sole public academy contains only Logos. With Midas installed, the `all` target demands both academies; the Logos target rejects it because the file says `scope: 'all'`. This follows the documented scope rule, but leaves no supported route for a legitimate historical backup. Likewise, a single-public-academy build hides full-scope import in Settings, so older full files can be stranded there as well.

**Change:** Preserve strict replace rules. Prefer an explicit, previewed extraction flow that validates the entire legacy file, selects a single matching academy and produces a scoped plan, visibly leaving every other academy untouched. If historical full files are intentionally unsupported, obtain owner sign-off and publish a supported conversion path. Do not reinterpret a partial file as replace-all.

**Acceptance test:** Import fixture from the single-academy release into the two-academy install, target Logos, verify Midas history/preferences remain unchanged; targeting all with that file must still fail with no writes.

### LEARN-01 — Holdout results mix retired items and retries with the current bank

**Evidence:** Reproduced (domain); Inspection (repeat-entry behavior) · **Acceptance:** A3/A4 · [selection](../src/engine/practice/session.ts#L24-L39), [holdout math](../src/engine/progress/metrics.ts#L168-L206), [transfer UI](../src/islands/ProgressDashboard.tsx#L438-L468), [practice boot](../src/islands/PracticeRunner.tsx#L116-L156).

Holdout history includes all `mode: 'assessment'` rows, even from retired banks. The displayed denominator is the current bank. A fixture with one current item, one retired attempt and two attempts at the current item yields `seen: 2`, `total: 1`, `answered: 3`. The UI can hide the CTA after rotation, even with unseen current questions. Assessment boot also passes the whole bank to `planPractice` after completion if the assessment URL is revisited; retry scores can masquerade as fresh transfer evidence. Midas free-response holdouts are excluded from normal self-assessment by design but the transfer panel does not separately report their rubric outcomes.

**Change:** Define current-bank exposure and first assessed outcome per stable item/version; preserve historical and repeat attempts under separate labels. A resumed in-flight assessment should keep its ungraded answer/rubric step; a fresh transfer run should select only eligible unseen items. Report subjective rubric totals separately from objective correct/answered counts. This remains a learning boundary, not an exam-security boundary.

**Acceptance test:** Retired/bank-rotated items, partial session reload, a repeated objective attempt, and a Midas free-response pending/rated item. Assert `seen <= total`, new items remain discoverable, and retries and rubric scores never inflate current objective accuracy.

## P2 — Correctness, usability and release coverage

### LEARN-02 — The mistake notebook opens a broken route for standalone scenarios

**Evidence:** Reproduced · **Acceptance:** A3 · [scenario attempt](../src/islands/ScenarioRunner.tsx#L48-L64), [practice payload](../src/pages/data/%5Bacademy%5D/practice.json.ts#L13-L28), [mistake link](../src/islands/ProgressDashboard.tsx#L418-L434), [practice error mapping](../src/islands/PracticeRunner.tsx#L140-L148).

Complete Logos `news-claim` incorrectly and click its entry under recent mistakes. The link opens `/athena/logos/practice/?exercise=logos.scenario.news-claim`. Standalone scenarios are stored as attempts and supplied as metadata, but are not in the selectable `exercises` array. The runner reports a storage problem instead of a missing selection. Removed exercises have the same generic-link problem.

**Change/test:** Build discriminated destinations in a shared model: practice exercise, standalone scenario route, or archived/non-link entry. Keep orphan history. Map content-not-found, network and IDB failures to different Persian states. Replay a current standalone scenario from Progress and verify an orphan attempt remains readable without a dead link.

### LEARN-03 — Cached review queues do not enforce the daily new-card cap at write time

**Evidence:** Inspection · **Acceptance:** A3/A5 · [queue plan](../src/engine/review/queue.ts#L39-L73), [resume path](../src/islands/ReviewSession.tsx#L85-L146), [review commit](../src/engine/storage/repository.ts#L86-L138).

The cap and backlog budget are computed only when building a queue, whereas a resumed session may already contain new items allocated under different preferences or local-day conditions. Existing scheduled sessions can be orphaned and later become “latest active” again after free/focused sessions. Independent scheduled sessions (including concurrent creation) can rate disjoint new cards with no transactional cap check. Also, the caller computes a category `group`, but `interleaveByGroup` ignores it and uses the first concept ID; the new-card pool is sliced before interleaving, so it can already be concentrated in a single group.

**Change/test:** Preserve deterministic ordering but check eligibility and budget against current local-day state when resuming/committing new cards; handle now-due/not-yet-due transitions without converting free review into scheduled review. Specify whether the interleave key is category or concept, and select across groups before filling remaining slots. Test second-tab activity, a preference change, midnight, and a fixture with one large group followed by small groups.

### LEARN-04 — Early steps show feedback without saving progress

**Evidence:** Inspection · **Acceptance:** A3 / F04 · [standalone scenario](../src/islands/ScenarioRunner.tsx#L17-L81), [multi-step practice](../src/islands/PracticeRunner.tsx#L1363-L1407).

Both renderers reveal early-step feedback by setting component state; only the final step writes an attempt. A reload or approved shell update after step two discards answers and feedback position. This contradicts the practice rule that an answer is recorded before feedback. For multi-step holdouts it can also erase evidence that part of an item was already exposed.

**Change/test:** Persist draft step progress and feedback exposure before revealing each explanation, distinct from the final aggregate attempt. Scope drafts to the specific run and item revision, and atomically finalize once. Answer step one, reload/update, and assert step/selection/feedback resume without a duplicate. Inject a failed step write; do not reveal or advance. Confirm intermediate writes do not increase objective sample size.

### LEARN-05 — Daily duration preference is persisted but does not change Today

**Evidence:** Inspection · **Acceptance:** A3 / F01/F09 · [Settings control](../src/islands/SettingsPanel.tsx#L504-L546), [Today schedule](../src/pages/%5Bacademy%5D/index.astro#L24-L95), [Today hydration](../src/islands/TodayStatus.tsx#L19-L50), [library CTA](../src/pages/%5Bacademy%5D/learn/index.astro#L36-L45).

Today renders the configured minutes and the same first lesson regardless of personal settings; its island reads review due dates only. The page labels a static list “continue path” while the actual next step is only calculated on the separate path page. The library's “تمرین آمیخته” CTA links to the practice landing page without `mode=mixed`, so it does not start the advertised activity.

**Change/test:** Keep the no-JavaScript default, then hydrate the duration and recommended continuation using real preferences/path progress. Define an honest, non-binding budget policy; make the mixed CTA use `practiceEntry`. Add an end-to-end preference change → Today update and completed step → next lesson assertion. Track the remaining Today spec gaps (offline indicator and evidence-backed weakness) separately; do not fabricate an empty-account recommendation.

### SEARCH-01 — Shortening an in-flight query to one character leaves search stuck

**Evidence:** Reproduced · **Acceptance:** A3/A6 · [search state and request guards](../src/islands/SearchPage.tsx#L163-L272), [submit control](../src/islands/SearchPage.tsx#L294-L311).

With Pagefind delayed, type a long query, wait for the spinner, then leave one character. The request ID invalidates the first run, while the debounce branch handles `>= 2` characters or an empty string only. The spinner remains and Submit stays disabled. If a prior search was already done, the same edit can leave its results under the new query.

**Change/test:** Have one explicit policy for 0/1/2+ normalized characters and invalidate state immediately on query/scope changes. Clear obsolete results/status, allow a one-character manual submit only if supported, and guard against duplicate immediate/debounced submissions. Use a deferred Pagefind response to assert both `loading → short` and `done → short` recover.

### SEARCH-02 — Pagefind scope and normalization are applied too late

**Evidence:** Inspection · **Acceptance:** A6 / F08 · [Pagefind query](../src/islands/SearchPage.tsx#L163-L208), [catalog fallback](../src/islands/SearchPage.tsx#L215-L247), [indexer](../scripts/postbuild.mjs#L39-L56).

The code loads data for up to 200 global hits before filtering to the current academy and returning 24. Results below that global cutoff cannot reach the local result list; body-only matches will then be missed by the title/alias catalog. A positive Pagefind result also suppresses catalog matches entirely, so Persian/Arabic variants covered by normalization only reach fallback when Pagefind has no usable results. The fallback says full-text is unavailable even when the index ran and returned no scoped match.

**Change/test:** Index/filter academy metadata before truncating, cap fragment hydration to the displayed results, and define a predictable merge/fallback rule for normalized title and alias matches. Distinguish index failure from no full-text hits. Test an academy hit buried below the former cutoff and a normalized alias alongside unrelated positive full-text hits; check request counts.

### DATA-05 — Live storage and the backup schema disagree about valid records

**Evidence:** Reproduced for challenge reflection; Inspection for other schema drift · **Acceptance:** A5 · [challenge writer](../src/engine/storage/repository.ts#L327-L350), [backup challenge and bookmark schemas](../src/schemas/backup.ts#L123-L155), [runtime `shortText`](../src/schemas/shared.ts#L39-L40), [session refinement](../src/schemas/backup.ts#L74-L113), [export validation](../src/engine/storage/backup.ts#L41-L55).

The challenge writer builds a truncated value then overwrites it with the original input. Calling it with 8,001 characters stores all 8,001; export then fails schema validation. The current textarea enforces 8,000, so this is a repository-boundary defect, not a normal typing reproduction. Other mismatches are possible: title contracts can permit text longer than the 300-character backup bookmark cap; a nonempty backup session can pass shape validation with `active` at the end of the queue, inconsistent queue kinds, or duplicate items. `exportBackup` checks the Zod shape but not all semantic validation used by restore.

**Change/test:** Reuse length/range rules at write and backup boundaries; validate finish state, session kind/queue consistency, and explicit cross-academy session references while allowing legitimate retired content history. Define migration/repair for existing rows; do not silently truncate private text in a backup. Add writer-to-export-to-import tests for boundary data, invalid session-state combinations, and legacy rows that are intentionally importable. Confirm shape and semantic validation agree on every supported export.

### DATA-06 — Notes and bookmarks are not fully manageable in the UI

**Evidence:** Inspection · **Acceptance:** A3/A5 / F06/F07 · [notes/bookmarks dashboard](../src/islands/ProgressDashboard.tsx#L473-L525), [deletion behavior](../src/islands/ProgressDashboard.tsx#L146-L153), [study tool mirror](../src/islands/StudyTools.tsx#L73-L85).

Progress shows only the first six bookmarks and notes while printing full counts, with no route to see more. Older standalone reflections have no per-concept surface and are reachable only by deleting newer items or reading exported JSON. The list has no reflection edit action. A note deletion failure assigns the dashboard-wide error and replaces the whole dashboard; a successful deletion there does not reconcile the concept `hasNote` mirror until later interaction.

**Change/test:** Add accessible paging/expansion and editing/removal for reflections, with operation-local errors and scoped mirror reconciliation from IndexedDB. Seed seven notes/bookmarks, edit/delete the oldest without deleting others, and verify failed deletes leave the existing dashboard visible. Verify another academy's records remain unchanged.

### UX-01 — Review keyboard shortcuts can act behind the command palette

**Evidence:** Reproduced (review rating); Inspection (other key handling) · **Acceptance:** A2/A3 · [window-level review handler](../src/islands/ReviewSession.tsx#L224-L255), [dialog key handler and controls](../src/islands/CommandPalette.tsx#L212-L269), [practice Escape handling](../src/islands/PracticeRunner.tsx#L205-L213).

Review blocks Escape while a dialog is open, but not rating shortcuts. Numeric input from a focused non-input control inside the palette can bubble to the underlying session, where the handler persists a review while the dialog is still open. In Chrome, revealing a card, opening the palette, focusing its close button and pressing `3` added one IndexedDB review event; the dialog remained open. The handler also ignores modifier and key-repeat state and can override default Space/Enter in inappropriate phases. Practice Escape navigates away even from a focused written-answer field, where the draft is not persisted.

**Change/test:** Respect `defaultPrevented`, dialog ownership/foreground focus, editables, modifiers, composition, repeat and session phase. For users editing a response, make Escape behavior non-destructive. Reveal a card, open the palette, focus its close button, press the rating shortcut and assert no event/cursor change; close it and confirm the same shortcut works when review owns focus. Exercise a draft textarea and palette focus return by keyboard on desktop and mobile layouts.

### BUILD-01 — The CLI can miss nested Markdown that Astro publishes

**Evidence:** Inspection · **Acceptance:** A4 · [CLI Markdown traversal and checks](../src/engine/content/validate.ts#L232-L263), [Astro `**/*.md` loaders](../src/content.config.ts#L67-L78), [body rules](../src/engine/content/validate.ts#L319-L363).

The CLI reads immediate `.md` files only; Astro loads recursively. A nested lesson can be schema-valid frontmatter and escape CLI body/reference/publication checks while still generating a page through Astro. The release gate must validate the exact corpus it publishes, including the body, not assume all authors use the current flat layout.

**Change/test:** Share the discovery rule or enforce flat files consistently in both paths; retain strict body and reference checks. Use a third academy/temporary fixture with a nested entry that has valid frontmatter and an invalid body or unknown reference. Either reject it explicitly or index and validate it fully; it must not appear in a passing public build.

### BUILD-02 — Optional features cannot reliably stay disabled in a public academy

**Evidence:** Inspection · **Acceptance:** A1/A4 · [demo targets](../src/engine/content/validate.ts#L88-L101), [optional publication rejection](../src/engine/content/validate.ts#L402-L407), [minimum checks](../src/engine/content/validate.ts#L764-L824), [feature keys](../src/schemas/shared.ts#L49-L59).

For a public academy subject to demo minima, turning off evidence, dossiers, playbooks, scenarios, comparisons, challenges or holdouts rejects published records of that type, then the unconditional minimum demands records of that type. `journal` is separately respected by Today/concept/progress, but the standalone scenario still offers a reflection save without receiving the flag; verify the intended distinction between general journal capability and activity-specific reflection rather than assuming it.

**Change/test:** Separate universal schema/reference invariants from fixture-specific coverage minima and apply optional minima only when the feature is enabled. Keep the approved Logos/Midas inventory expectations as release assertions, not requirements for every domain. In a separate test build, turn a feature off and verify the corresponding paths, links, catalog records and controls are omitted, while the same fixture with the flag enabled is complete.

### BUILD-03 — The public verifier does not fully verify QA exclusion (and QA has no academy fixture)

**Evidence:** Inspection · **Acceptance:** A1/A7 · [artifact verifier](../scripts/verify-public-build.mjs#L29-L61), [academy filtering](../src/engine/content/academy-registry.ts#L24-L49), [browser build config](../playwright.config.ts#L20-L28), [Pages probe](../.github/workflows/pages.yml#L89-L114).

The verifier infers release declarations from TypeScript source via a regex for a particular spelling of `'public'` and checks `sample/` as a substring, not all QA academy IDs in a parsed catalog. Its expected-set check mostly catches leaks that also produce a manifest; it does not directly validate every route, data namespace or catalog record. This checkout has only two public academy configs; `PUBLIC_INCLUDE_FIXTURE=true` has no QA academy to exercise. The live probe still checks `logos/` directly and would not detect a missing Midas or future configured academy route.

**Change/test:** Use machine-readable metadata from validated academy configuration for independent artifact checks: exact public set in catalog/routes/data/manifests, required endpoints, no design routes, and controlled QA markers. Add a synthetic third academy exercised in both QA-included and public-excluded builds without publishing it. Use the verified public list for the live smoke test; keep workflow permissions and pins unchanged.

### QA-01 — Browser evidence is mostly Logos-only and does not test the failure contracts

**Evidence:** Inspection · **Acceptance:** A1–A7 · [axe/viewport matrix](../tests/e2e/a11y.spec.ts#L4-L85), [offline tests](../tests/e2e/offline.spec.ts#L1-L214), [update test](../tests/e2e/zz-update.spec.ts#L6-L52), [test configuration](../playwright.config.ts#L5-L28), [release policy](QUALITY.md#automation-lanes).

The checked-in axe/overflow matrix is Logos-only and omits the hub, path and dossier. It mostly audits initial states, not actual feedback, waiting update, or populated Settings. The one checked-in Midas user journey checks its Today page; it does not protect Midas-specific rubric holdouts or cross-academy cache/data isolation. Two update tests rebuild the served `dist/` in place, making tests order-dependent and the local public artifact easy to overwrite. The online error test accepts either 404 or 500, although the fixture declares a missing route and the contract requires 404.

**Change/test:** Give each version/base its own generated artifact and deliberately switch versions in the update fixture. Add a targeted Midas and two-academy browser matrix for stateful and negative cases, and require 404 in the actual 404 test. Consider a separate CI lane for a small deterministic browser smoke subset; keep timing-sensitive Lighthouse medians out of the Pages deploy gate. Extend the test matrix instead of using axe or screenshots as proof of interaction behavior.

## P3 — Improvements and explicit scope decisions

### PERF-01 — Large runtime data and duplicate offline bytes are outside the JS gate

**Evidence:** Measured artifact sizes; no latency claim · **Acceptance:** A6/A7 · [Progress boot](../src/islands/ProgressDashboard.tsx#L69-L91), [manifest composition](../scripts/postbuild.mjs#L148-L190), [audit page discovery](../scripts/audit-bundle.mjs#L20-L45).

The QA artifacts contained a 1,254,118-byte catalog; Progress requests about **2.81 MiB** of uncompressed JSON for Logos and **2.63 MiB** for Midas before rendering, including full question/feedback payloads that Progress does not need. The two QA packs share 1,905 equal-size URLs totaling 8,893,046 bytes; each pack includes the global index and catalog. The public JS audit does not measure these transfers or the 882–943 kB decoded library HTML pages. An a11y pass on these large pages is not a responsiveness benchmark.

**Recommendation:** Emit a reusable progress metadata projection or versioned lightweight shards, baseline the library/practice/Progress request and render costs on mobile, and deduplicate only immutable/offline shared resources with safe ownership and cleanup rules. Keep offline search functional. Set explicit budgets for bytes and work triggered by first interaction, not only JS.

### QA-02 — Lighthouse “medians” are selected from one run, not computed per metric

**Evidence:** Inspection · **Acceptance:** A7 · [performance audit samples and gate](../scripts/audit-performance.mjs#L40-L83), [bundle traversal](../scripts/audit-bundle.mjs#L74-L107).

The harness sorts by performance score and uses that one row's LCP/CLS/TBT as their medians. Those measurements can disagree across runs and cause a false pass/fail for the individual thresholds. The JS checker also walks dynamic imports as well as static edges, so its label is better understood as a transitively reachable bundle estimate than measured first-load transfer.

**Recommendation:** Compute independent medians for the independently gated metrics and preserve all raw samples; add a three-row unit fixture where median LCP and median performance occur in different runs. Define whether the JS budget is eager entry cost or interaction-inclusive and report the two separately rather than weakening the budget.

### EDIT-01 — Source reachability can misreport access limits as verified sources

**Evidence:** Inspection · **Acceptance:** A4 · [source audit script](../scripts/audit-sources.mjs), [editorial and runtime content gate](../src/engine/content/validate.ts#L319-L363).

The source script does not check `status`/release before auditing. For no-DOI URLs, it only counts `404` and `>=500` as blocking: `401`, `403`, `410` and `429` can yield a pass. The blanket note about 403 and Crossref does not establish that a given no-DOI citation was verified. The CLI's heading/length rules also cannot show that a source entails a claim or that a transfer task is fair.

**Recommendation:** Make released evidence selection match the build. Classify live, blocked/rate-limited, gone, metadata-only and editorially verified outcomes separately with source-specific evidence. Run a small mocked HTTP-status matrix, then an independent Persian/source review stratified by academy, domain and claim type; record inconclusive entries instead of inventing source access or outcomes.

### HARDEN-01 — Normalize and validate at authored/serialized trust boundaries

**Evidence:** Inspection · **Acceptance:** A4/A5/A6 · [offline manifest parser](../src/engine/offline/protocol.ts#L54-L102), [bookmark/FSRS fields](../src/schemas/backup.ts#L7-L34) and [bookmark URL policy](../src/schemas/backup.ts#L123-L137), [academy mark rendering](../src/components/brand/AcademyMark.astro#L11-L26).

Validation is split across bespoke string checks. Manifest rows are not checked for canonical in-base ownership or duplicate canonical URLs; file sizes accept fractional values. Backup instant fields accept anything parseable by `Date.parse`; bookmark routing uses stored strings rather than resolving known content IDs. Academy marks are inlined from repository-authored SVG using a regex cleanup and `set:html`; the regex is not a general SVG sanitizer. The review did not establish an incident, assess hostile payloads, or test a deployed target.

**Recommendation:** Validate resolved same-origin, in-base paths and per-build IDs at the boundary, require unique manifest rows and safe integer bytes, and preserve a strict, documented canonical timestamp format with validated legacy normalization where needed. Prefer resolving bookmarks by stable content ID with an archive state. Keep repository SVG trusted and constrain its form at build time or render it as a static image; avoid widening supported authored markup. Add ordinary malformed/out-of-scope fixtures before accepting protocol changes.

### DOC-01 — Reconcile current release ownership and document what has not been validated

**Evidence:** Inspection · **Acceptance:** A1/A7 · [AGENTS.md](../AGENTS.md), [scope release section](ATHENA-SCOPE.md#12-demo-content--reuse-proof), [verification chronology](VERIFICATION.md), [deployment workflow](../.github/workflows/pages.yml).

`AGENTS.md` still says v1 ships only Logos, but product scope, the actual release configs and the verified public artifact specify Logos and Midas. Verification mixes older deployment/working-tree descriptions with newer release evidence. Neither a build nor a green Playwright run proves the latest commit is live. Current review also does not verify native Persian editorial quality, full citation support, field performance or device/screen-reader behavior.

**Recommendation:** Ask the owner to reconcile the instruction with the product scope; do not remove Midas to resolve wording drift. Keep each requirement in its owner doc and record verification by revision, date and artifact/base; avoid rewriting historical runs. Track reduced-motion, screen-reader/keyboard, and native Persian editorial evidence explicitly.

## Execution plan for the remediation agent

| Order | Work package                                                                                            | First regression to land                                                                            | Close when                                                                                                                            |
| ----- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Offline publication and compatibility (`OFF-01`–`OFF-03`)                                               | Interrupt a staged download with a prior pack still available.                                      | Cache/worker integration proves correct version selection online and offline, with a compatible upgrade and usable fallback.          |
| 2     | Data replacement safety (`DATA-01`, `DATA-02`, `DATA-04`, backup portion of `DATA-05`)                  | Interleave a commit with snapshot/restore; delay file A behind file B.                              | The exact previewed scope replaces transactionally only after recoverable backup; legacy one-academy recovery cannot touch Midas.     |
| 3     | Learning transaction invariants (`DATA-03`, `LEARN-03`, `LEARN-04`, `UX-01`)                            | Submit distinct text from two tabs at one self-rating slot; press a shortcut with the palette open. | Slot/item checks are atomic, resumes are faithful, failures do not advance or reveal, and unrelated keys do not create review events. |
| 4     | Assessment, discovery, and UI (`LEARN-01`, `LEARN-02`, `LEARN-05`, `SEARCH-01`, `SEARCH-02`, `DATA-06`) | Retire a bank item and resume a partial Midas rubric attempt; test a stale search request.          | Current-bank metrics remain bounded, links work, and visible UI matches current local data and preferences.                           |
| 5     | Reuse, evidence and debt (`BUILD-*`, `QA-*`, `PERF-01`, `EDIT-01`, `HARDEN-01`, `DOC-01`)               | Compile the same QA fixture with both inclusion policies.                                           | Artifact and browser checks prove isolation and feature gates on a non-root base; remaining gaps are explicitly owned.                |

**Working instructions:** One primary writer. Add a failing test or smallest deterministic reproduction before each fix, then rerun the affected tests before moving on. Check the owning contract and existing historical plans before changing behavior. If a data migration is needed, test the old schema and recovery before changing the current writer. For any proposed destructive operation or changed legacy semantics, stop and get an explicit decision rather than weakening validation. Keep one public and one QA artifact separately when comparing versions. Do not commit, push, deploy or publish unless authorized. A fix report should identify finding IDs, tests and exit codes, outstanding decisions and the verified revision.

## Verification evidence for this review

Commands ran from `/home/danial/Documents/GitHub/Athena-template` unless noted. Environment: Linux x86_64, Node `v26.13.1`, pnpm `12.22.0`, and Google Chrome `158.0.8127.36` (`chrome` channel). Public builds and browser probes were local; no deployment or production account was touched.

| Command / check                                                                    | Result                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm content:validate`                                                            | **Passed**, exit `0`; 2 public academies, 1,020 concepts, 3,084 cards, 810 ordinary exercises, 120 holdouts.                                                                                                                                                                                                                  |
| `pnpm check`                                                                       | **Passed**, exit `0`; 131 files, 0 errors, 0 warnings, 8 hints.                                                                                                                                                                                                                                                               |
| `pnpm lint`                                                                        | **Passed**, exit `0`.                                                                                                                                                                                                                                                                                                         |
| `pnpm format:check`                                                                | **Passed**, exit `0` on the reviewed source. The new report is checked separately below.                                                                                                                                                                                                                                      |
| `pnpm test`                                                                        | **Passed**, exit `0`; 110 tests across 17 files.                                                                                                                                                                                                                                                                              |
| `BASE_PATH=/Athena-template SITE_URL=https://example.invalid pnpm build`           | **Passed**, exit `0`; 1,859 static pages, 1,727 indexed pages, 2 offline manifests (Logos: 3,044 files / 70.64 MiB; Midas: 2,628 files / 51.46 MiB), 1,872 catalog links and 94,774 internal link references checked. The public gate ran before the QA suite overwrote local `dist/`.                                        |
| `BASE_PATH=/Athena-template pnpm verify:public`                                    | **Passed**, exit `0`; emitted academy manifests matched Logos and Midas, design routes absent, no escaped root-relative links reported by the checker. See BUILD-03 for coverage limits.                                                                                                                                      |
| `BASE_PATH=/Athena-template pnpm audit:bundle`                                     | **Passed**, exit `0`; both academy shells: Today 15.1, Settings 83.1/90, Review 67.3/75, Practice 57.6/65; first concept 16.4/40 and first path 15.6/40, in KiB gzip.                                                                                                                                                         |
| `pnpm test:e2e`                                                                    | **Passed**, exit `0`; 66/66 tests in 7.3 minutes, QA build at `/athena/`, one Chrome worker. The targeted probes below cover failure paths not exercised by the existing suite.                                                                                                                                               |
| `pnpm exec tsx --input-type=module -` (inline domain probe using `fake-indexeddb`) | **Reproduced**, command exit `0`; an 8,001-character challenge reflection persisted and blocked backup export; a wrong-item review commit returned `committed` at cursor 1; holdout fixture returned `seen: 2, total: 1, answered: 3`.                                                                                        |
| `node /tmp/athena-review-browser.mjs` (temporary Playwright probe; final run)      | **Reproduced**, exit `0`; 2 attempts sharing one session slot; search stuck at `loading` and Submit disabled; wrong scenario link with storage error; no worker controller despite offline-ready message, followed by offline navigation failure. Reproduction steps are in `DATA-03`, `SEARCH-01`, `LEARN-02`, and `OFF-03`. |
| `node /tmp/athena-review-keyboard.mjs` (temporary Playwright probe)                | **Reproduced**, exit `0`; 1 persisted review event while the palette was still open (`UX-01`).                                                                                                                                                                                                                                |
| `pnpm exec prettier --check docs/ENGINEERING-REVIEW.md`                            | **Passed**, exit `0`; report formatting checked after evidence updates.                                                                                                                                                                                                                                                       |

**Not executed in this review:** Lighthouse medians, screenshot capture/comparison, complete live source or dependency-advisory audit, Firefox/Safari, screen readers and physical devices. No field INP or learner outcomes were measured. Existing evidence in [VERIFICATION.md](VERIFICATION.md) is historical and was not promoted to current evidence for those checks. This report names the defects that were found; it is not proof that no others remain.
