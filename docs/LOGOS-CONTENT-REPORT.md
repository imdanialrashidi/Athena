# Logos curriculum final report

Updated 2026-12-04, Asia/Tehran. This report records the completed Logos release. The [curriculum specification](LOGOS-CURRICULUM.md) sets the acceptance criteria; the [manifest and sequencing](LOGOS-CONTENT-MANIFEST.md), [per-concept mapping](LOGOS-CONTENT-MANIFEST.tsv), [claim ledger](LOGOS-RESEARCH-LEDGER.md), [actual inventory](CONTENT-INVENTORY.md), and [verification evidence](VERIFICATION.md) own the supporting detail. The workspace remains uncommitted and undeployed.

## Final state

The complete curriculum is present: **520 concepts, 13 categories, 1,560 cards, 530 ordinary exercises, 60 holdouts, 40 scenarios, 30 comparisons, 30 debate dossiers, 15 playbook techniques, 14 challenges, 10 paths, and 467 evidence records** across all 14 manifest domains. All 520 planned keys are mapped one-to-one to published lessons with stable runtime IDs; no planned key remains. The non-root production build emitted 1,139 pages, indexed 1,072 pages with Pagefind, and generated one complete offline manifest with 2,353 files (64.29 MiB).

The 2026-12-04 release checks passed: `pnpm content:validate`, the non-root production build, `pnpm verify:public`, `pnpm audit:bundle`, `pnpm test:e2e` (65/65), `pnpm audit:sources` (467 records, 0 blocking failures), and `pnpm audit:perf` when Chrome was available. Exact commands, counts, and failures are in [`VERIFICATION.md`](VERIFICATION.md).

## Acceptance criteria

| Criterion                      | Status                   | Evidence and remaining limit                                                                                                                                                                                                                                                                                        |
| ------------------------------ | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1 — Coverage                  | passed                   | 520/520 published and mapped; all 14 domain quotas met; 13 categories; acyclic prerequisites and unique titles checked by the manifest coverage block.                                                                                                                                                              |
| A2 — Pedagogy                  | passed with recorded gap | Every published concept has at least three distinct card kinds and an ordinary exercise; 530 ordinary exercises, 40 scenarios, 60 separate objective holdouts, 30 comparisons. No learner-outcome study was run, so learning gains are not measured.                                                                |
| A3 — Research and rigor        | passed with recorded gap | 467 evidence records checked on 2026-12-04 with 0 blocking failures. Publisher 403 pages are verified through Crossref metadata where a DOI exists; four records use dated Internet Archive snapshots. Full texts behind bot blocks/paywalls were not read end-to-end, and some mappings remain background reading. |
| A4 — Integration               | passed                   | Non-root build at `/Athena-template`, 14/14 public-build checks, six-page JS bundle budget, 65/65 Playwright checks on the QA build, unit/integration suite, and content validation all passed.                                                                                                                     |
| A5 — Scope and integrity       | unproven                 | The workspace diff contains the Logos content plus the dossier/search/catalog engine and UI changes needed by it, and documentation. A fresh end-to-end independent diff review was not repeated in this release pass. Nothing was committed, pushed, or deployed.                                                  |
| A6 — Persian editorial quality | passed with recorded gap | Lessons render RTL at all tested widths, axe passes in light/dark, and independent AI editorial reviews covered the authored slices. No native-human Persian proof was performed.                                                                                                                                   |

## Final inventory

Measured with `pnpm content:inventory` and `node --import tsx scripts/validate-content.ts --academy logos --no-demo`.

| Categories | Concepts | Cards | Ordinary practice | Holdouts | Scenarios | Paths | Evidence records | Comparisons | Playbooks | Challenges | Dossiers |
| ---------: | -------: | ----: | ----------------: | -------: | --------: | ----: | ---------------: | ----------: | --------: | ---------: | -------: |
|         13 |      520 | 1,560 |               530 |       60 |        40 |    10 |              467 |          30 |        15 |         14 |       30 |

Card kinds are 520 definition, 517 discrimination, 516 application, 4 production, and 3 reverse. Ordinary practice is 21 single-choice, 3 multiple-choice, 464 free-response, 9 comparison, 18 worked-example, 12 scenario, 1 multi-step scenario, and 2 reflection items. The 60 objective holdouts are 54 single-choice, 5 multiple-choice, and 1 comparison.

## Domain coverage

All 14 manifest domains are fully published; `legacy` counts identify the seven demo-era lessons retained in the mapped set.

| Domain | Target | Published | Legacy | Planned |
| ------ | -----: | --------: | -----: | ------: |
| LOG    |     45 |        45 |      2 |       0 |
| EPI    |     70 |        70 |      0 |       0 |
| ETH    |     55 |        55 |      0 |       0 |
| POL    |     65 |        65 |      0 |       0 |
| ECO    |     65 |        65 |      0 |       0 |
| PSY    |     30 |        30 |      0 |       0 |
| STA    |     25 |        25 |      0 |       0 |
| SCI    |     25 |        25 |      1 |       0 |
| REL    |     35 |        35 |      0 |       0 |
| PRO    |     20 |        20 |      0 |       0 |
| DEB    |     30 |        30 |      4 |       0 |
| AI     |     20 |        20 |      0 |       0 |
| MOD    |     20 |        20 |      0 |       0 |
| HIS    |     15 |        15 |      0 |       0 |
| Total  |    520 |       520 |      7 |       0 |

The manifest’s planned keys, prerequisite graph, and runtime-ID mapping are complete. Ten guided paths and 13 skills are published; they are curated sequences, not a full coverage map of every concept.

## Source audit

`pnpm audit:sources` checked all **467** published evidence records on 2026-12-04 and reported **0 blocking failures**. The audit resolves every URL, verifies DOI records through Crossref, and treats a publisher bot block as an access limitation when the DOI metadata is valid.

- Two records had a mistyped SEP slug and returned HTTP 404: `logos.source.sep-classical-logic` and `logos.source.sep-principle-of-sufficient-reason`. Both were corrected to the canonical live SEP entries (`/entries/logic-classical/` and `/entries/sufficient-reason/`), which return HTTP 200; their titles, authors, and claims were unchanged.
- `logos.source.nist-ai-600-1` used an uppercase DOI; Crossref returns `10.6028/nist.ai.600-1` in lowercase. The record’s DOI was normalized to match, with the URL and claim unchanged.
- Four records use dated Internet Archive snapshots because the original live pages were unreachable from this network: `logos.source.imf-liquidity-solvency`, `logos.source.iran-constitutional-supplement`, `logos.source.irs-tax-brackets-example`, and `logos.source.ushmm-nazi-rule`. Each limitation states that the live page was unreachable and the archived copy was inspected.
- 23 publisher HTTP 403 responses with valid DOI/Crossref metadata were left as recorded access limitations.

## Runtime limitations and residual gaps

- **No native-human Persian proof.** The editorial passes were independent AI reviews; a native Persian human editor did not read the final corpus.
- **The holdout bank is not secret.** Holdout items are published in a static JSON asset. The UI excludes them from ordinary practice and search, but the separation is presentational, not cryptographic. All 60 holdouts are objective; open-response synthesis holdouts are not supported.
- **No learner-outcome study.** Completion, retention, transfer, and learning gains were not measured with learners. The release proves content and runtime contracts, not efficacy.
- Scenario steps grade fixed choices and allow a final self-reflection; per-round open responses with rubrics are not supported.
- At the time of the Logos release, a path listed at most 16 concepts (the current shared cap is 120) and the app does not enforce per-concept prerequisites. The 10 published paths cover 129 concepts; the full prerequisite graph remains authoring metadata.
- Evidence access was verified, not every interpretation: full texts behind 403/paywalls were not read end-to-end, and no single fresh independent review sampled 50 bundles across all 14 domains.
- Field INP, real-device/PWA installation, and a screen-reader session were not measured; lab Lighthouse, emulated Chrome, axe, and keyboard tests are the current evidence.

## Executed verification (2026-12-04)

| Check                      | Command                                 | Status | Exit and evidence                                                                                                                                                              |
| -------------------------- | --------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Content schema and graph   | `pnpm content:validate`                 | passed | Exit 0. 1 academy, 520 concepts, 1,560 cards, 530 exercises, 60 holdout items; all references valid.                                                                           |
| Non-root production build  | `BASE_PATH=/Athena-template pnpm build` | passed | Exit 0. 1,139 pages, 1,072 Pagefind pages, one offline manifest with 2,353 files / 64.29 MiB / hash `6456b1226296db10`, 1,139 catalog links and 52,225 internal links checked. |
| Public artifact            | `pnpm verify:public`                    | passed | Exit 0. 14/14 checks, base `/Athena-template`, one public offline manifest, 0 escaped links, no QA gallery or retired academy.                                                 |
| Bundle budget              | `pnpm audit:bundle`                     | passed | Exit 0. Today 15.1 KiB; settings 83.1/90; review 67.3/75; practice 57.6/65; first concept 16.4/40; first path 15.6/40 (KiB gzip).                                              |
| Browser suite              | `pnpm test:e2e`                         | passed | Exit 0. 65/65 Playwright checks in 4.8 min on the QA build: accessibility light/dark, five overflow widths, journeys, offline/update, settings, review recovery.               |
| Performance                | `pnpm audit:perf`                       | passed | Exit 0. Today median performance 98, LCP 1.95 s; first concept 99, LCP 1.65 s; CLS 0.000 and TBT 0 ms on both. Field INP is unmeasured.                                        |
| Source reachability        | `pnpm audit:sources`                    | passed | Exit 0. 467 records, 0 blocking failures; two SEP slugs corrected; four archived snapshots; 403/Crossref access limits recorded.                                               |
| Unit and integration suite | `pnpm test`                             | passed | Exit 0. 17 files, 110 tests passed in 4.76 s.                                                                                                                                  |
| Formatting                 | `pnpm format` and `pnpm format:check`   | passed | Exit 0 after the documentation edits.                                                                                                                                          |

## Editorial and source review record

Independent AI reviews read the authored slices across logic, epistemology, ethics, politics, economics, statistics, science, religion, history, psychology, progress, AI, and decision modelling. Repairs addressed ambiguous wording, scope and direction of evidential support, exercise answer sets, and source locators. The market and agency review clarified the market cost comparison, surplus quantities, substitution option sets, price-floor binding, elasticity revenue cases, and confidentiality/timing limits. Politics reviews set Mill’s necessary condition, separated collective control from individual veto in Pettit, bounded the available rules, corrected Singer’s distance claim, and tested both ways a maxim can fail Kant’s test. Statistics reviews stated the initial cohort, both directions of nonresponse bias, and removed a numerical coincidence that rewarded the wrong denominator. Religion reviews fixed the direction of absence-of-evidence reasoning, timeless-knowledge access, and priority/depth alignment.

The final ETH, POL, and ECO batches and the closing ten lessons were reviewed against inspected sources; identified ambiguities and locators were repaired. Full-text access limits and archived-page substitutions are recorded in each evidence entry and in the [claim ledger](LOGOS-RESEARCH-LEDGER.md). No human native-Persian sign-off is claimed.

## Reproduction

```sh
pnpm content:validate
pnpm test
BASE_PATH=/Athena-template pnpm build
pnpm verify:public
pnpm audit:bundle
pnpm test:e2e
pnpm audit:sources
pnpm audit:perf
pnpm format && pnpm format:check
```

`pnpm audit:perf` needs a production-style `dist/` and Chrome. `pnpm test:e2e` builds and serves the QA site itself. Source URLs can change independently of this repository; the audit must be repeated at release time.
