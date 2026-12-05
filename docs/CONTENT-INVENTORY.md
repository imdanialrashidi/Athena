# Content inventory and source audit

Final workspace inventory as of **2026-12-04** (Asia/Tehran). The [Logos final report](LOGOS-CONTENT-REPORT.md) records the release evidence, and the [claim-to-source ledger](LOGOS-RESEARCH-LEDGER.md) gives passage-level support for the authored slices.

## Current public inventory (2026-12-05)

The public build now ships two academies. MIDAS is the second public academy; its canonical curriculum is [`MIDAS-CURRICULUM.md`](MIDAS-CURRICULUM.md) and the implementation/evidence summary is [`MIDAS-CONTENT-REPORT.md`](MIDAS-CONTENT-REPORT.md).

| Academy | Release | Categories | Concepts | Cards | Ordinary practice | Holdouts | Scenarios | Paths | Evidence | Comparisons | Playbooks | Challenges | Dossiers |
| ------- | ------- | ---------: | -------: | ----: | ----------------: | -------: | --------: | ----: | -------: | ----------: | --------: | ---------: | -------: |
| Logos   | public  |         13 |      520 | 1,560 |               530 |       60 |        40 |    10 |      467 |          30 |        15 |         14 |       30 |
| Midas   | public  |         12 |      500 | 1,524 |               280 |       60 |        50 |    12 |       51 |          30 |        24 |         24 |       30 |

- MIDAS covers exactly the 500 canonical manifest targets, one-to-one, across 100 modules and 12 domains. Its source-backed content is in `academies/midas/content/`; the evidence library contains 51 checked records.
- MIDAS has 1,500 core cards (three per concept) plus 24 reverse/production coverage cards; all five card kinds are present.
- 280 ordinary exercises include all eight renderers; 170 are numeric/data-bearing and 80 are open-response or scenario/reflection. 60 held-out items: four objective + one rubric-scored free-response per domain. Objective accuracy is reported separately from rubric self-assessment.
- 50 scenarios, 30 comparisons (each linked to a non-holdout distinction exercise), 30 business-case dossiers, 24 playbooks, 24 field challenges, and 12 paths. The paths follow the 12 curriculum module sequences and include every concept in those sequences; the path contract now allows up to 120 concepts, and the UI renders them as a linear list.
- The 51 evidence records support general principles; specific heuristics are framed as original practical rules. The 2026-12-05 reachability audit checked all 51 with 0 blocking failures (33 HTTP 200, 18 publisher 403s treated as access limits/Crossref or archive verified where applicable).
- Logos inventory and research ledger are unchanged; this section is additive.

## Final Logos inventory

Measured with `pnpm content:inventory` and `node --import tsx scripts/validate-content.ts --academy logos --no-demo`.

| Categories | Concepts | Cards | Ordinary practice | Holdouts | Scenarios | Paths | Evidence records | Comparisons | Playbooks | Challenges | Dossiers |
| ---------: | -------: | ----: | ----------------: | -------: | --------: | ----: | ---------------: | ----------: | --------: | ---------: | -------: |
|         13 |      520 | 1,560 |               530 |       60 |        40 |    10 |              467 |          30 |        15 |         14 |       30 |

- All 520 planned curriculum keys are published and mapped one-to-one to stable runtime IDs; the 14 manifest domains cover the 13 learner-facing categories.
- Debate dossiers: **30 published** in the JSON collection `dossiers.json`; the public validator enforces the 30-dossier curriculum minimum.
- Card counts by renderer kind: {'definition': 520, 'discrimination': 517, 'application': 516, 'production': 4, 'reverse': 3}.
- Ordinary practice counts by renderer type: {'single-choice': 21, 'multiple-choice': 3, 'free-response': 464, 'comparison': 9, 'worked-example': 18, 'scenario': 12, 'multi-step-scenario': 1, 'reflection': 2}. Separate multi-stage scenarios use their own collection; the 60 objective holdouts are 54 single-choice, 5 multiple-choice and 1 comparison item.
- Evidence counts are record counts. Passage checks, reused works and publisher reachability are tracked separately; the 2026-12-04 reachability audit checked all 467 records with 0 blocking failures.
- The [curriculum mapping](LOGOS-CONTENT-MANIFEST.tsv) covers all 520 planned keys and maps all 520 published lessons to their stable runtime IDs.

## Historical demo inventory and review

Inventory date: **2026-12-01** (Asia/Tehran). Generated from the repository with `pnpm content:inventory`; independently recounted by a separate editorial reviewer (see review section). This document owns the actual demo inventory and source-verification record. Authoring rules live in [`CONTENT-AUTHORING.md`](CONTENT-AUTHORING.md).

### Actual demo inventory

`pnpm content:inventory` output (generated, not hand-maintained):

| Academy | Release | Categories | Concepts | Flashcards | Exercises | Scenarios | Paths | Evidence | Comparisons | Playbooks | Challenges | Holdout |
| ------- | ------- | ---------: | -------: | ---------: | --------: | --------: | ----: | -------: | ----------: | --------: | ---------: | ------: |
| Logos   | public  |          3 |       12 |         36 |        17 |         3 |     2 |        4 |           2 |         4 |          3 |       6 |

- **Exercises** excludes the 6 holdout items; Logos has 23 practice items in total (17 regular + 6 holdout).
- **12 concepts, 36 cards, 17 regular exercises, 6 holdout items, 3 scenarios, 2 paths, 4 evidence entries, 2 comparisons, 4 playbooks, 3 challenges.**
- Every published concept has at least one practice item, and no holdout item is referenced outside the holdout bank. `pnpm content:validate` is the authoritative check.
- The inventory previously covered a second public academy (Midas) and a QA fixture (Aletheia). Both were removed at the owner's request so v1 shipped a single academy at that time; the engine and the validator still discover any number of academies from `academies/*/config.ts`. Midas is public again as of 2026-12-05 (current section above).

### Renderer and card coverage

| Coverage            |  Logos |
| ------------------- | -----: |
| single-choice       |      3 |
| multiple-choice     |      2 |
| free-response       |      4 |
| comparison          |      2 |
| worked-example      |      2 |
| scenario            |      1 |
| multi-step-scenario |      1 |
| reflection          |      2 |
| **Regular total**   | **17** |
| Holdout total       |      6 |

All eight exercise renderers appear in the academy. Card kinds: 12 definition, 9 discrimination, 8 application, 4 production, 3 reverse.

### Uniqueness and references

- At the 2026-12-01 demo baseline, 96 unique content IDs in Logos; 0 duplicate IDs, 0 duplicate slugs in a route group, 0 broken references. `pnpm content:validate` checks every cross-reference on each build.

## Source verification

`pnpm audit:sources` checked all **467** published evidence records on **2026-12-04** and reported **0 blocking failures**. Every URL resolved (or resolved through a dated archive), every DOI record was checked through Crossref, and no source was deleted. Publisher bot blocks are access limitations, not invalid citations.

Two blocking 404s were fixed by correcting the SEP slug to the canonical live entry, with the claim unchanged:

| Entry                                             | Old URL                                                              | Corrected URL                                           | Result   |
| ------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------- | -------- |
| `logos.source.sep-classical-logic`                | `https://plato.stanford.edu/entries/classical-logic/`                | `https://plato.stanford.edu/entries/logic-classical/`   | HTTP 200 |
| `logos.source.sep-principle-of-sufficient-reason` | `https://plato.stanford.edu/entries/principle-of-sufficient-reason/` | `https://plato.stanford.edu/entries/sufficient-reason/` | HTTP 200 |

`logos.source.nist-ai-600-1` returned a Crossref DOI in lowercase while the record used uppercase; the record was normalized to `10.6028/nist.ai.600-1`, with the claim and URL unchanged.

Four records use dated Internet Archive snapshots because their live pages were unreachable from this network; each entry’s `limitations` records the substitution and that the archived copy was inspected: `logos.source.imf-liquidity-solvency`, `logos.source.iran-constitutional-supplement`, `logos.source.irs-tax-brackets-example`, and `logos.source.ushmm-nazi-rule`. 23 records returning HTTP 403 from publishers were left as-is where a valid DOI/Crossref record verified identity.

### Provenance limitations

- The source library distinguishes its display titles (Persian) from the original `titleEn` used in citations. Evidence pages now label the related claim as **«ادعای مرتبط»**, and concept pages label sources as **«منابع و خواندنی بیشتر»**. Sources are not presented as claim-by-claim proof of every sentence in a lesson.
- Some concept `sourceIds` are broader background/context than direct experimental support (e.g. using SEP argumentation as background for Socratic questioning). This is now disclosed in the UI; a future editorial pass should add direct sources for those claims rather than treating them as settled by the existing entry. This remains a **minor content-quality limitation**, not a fabricated-citation issue.
- Publisher full texts behind 403/paywalls were not read end-to-end. Verification used DOI/Crossref/OpenAlex and live metadata/summary pages. Claims are phrased at a level supported by those summaries.
- No native Persian human editor was available. An independent AI editorial reviewer read all current Logos entities and reported; findings and resolutions are below. A second human proof remains a residual editorial limitation.

## Review record

This review ran before the second academy (Midas) and the QA fixture were removed, so the Midas-specific rows below are a historical record of repairs that no longer apply to the shipped content. The Logos findings still describe the shipped content.

An independent fresh-context editorial review read all 190 Logos/Midas entities present at round 1 plus configs on 2026-12-01. Round 1 found two blockers, four major issues, and three minor issues. The following repairs were made before the final verification run:

| Finding                                                                                        | Resolution                                                                                                                                                                                                                                                             |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **B1** Midas `scope-creep` scenario duplicated a regular exercise                              | Replaced the scenario with a distinct pre-signing **compliance/hosting requirement** case (new context, four decisions, feedback, reflection); the original accounting/report exercise remains as a separate exercise.                                                 |
| **B2** Three comparison pages did not compare their titled concepts; practice links mismatched | Realigned comparison IDs/slugs/titles/cells/exercises: Midas BATNA↔ZOPA, Midas value proposition↔value pricing, Logos causal claims↔reading statistics. Each linked comparison exercise now uses the same concept IDs/axes.                                            |
| **M1** 60 redundant ZWNJs in Midas (21 files)                                                  | Removed all detected redundant ZWNJ after non-joining letters; final scan reports 0 in Midas content. Logos had 0.                                                                                                                                                     |
| **M2** Midas instructional voice switched between «تو» and «شما»                               | Normalized learner-directed prompts/feedback/instructions to «تو»; retained «شما» only where a customer/other party is being addressed. Grammar spot-checked; see residual risk.                                                                                       |
| **M3** Source-to-concept mapping overstated provenance                                         | UI now says «منابع و خواندنی بیشتر» / «ادعای مرتبط» with an explicit non-blanket-support note. Direct sources remain a future editorial improvement, documented above.                                                                                                 |
| **M4** Recognition-heavy holdout items                                                         | Rewrote three holdout items (two Midas, one Logos) as applied cases with plausible near-miss distractors; rewrote four leading Midas cards as open prompts.                                                                                                            |
| **m1** Source metadata                                                                         | Added SEP coauthor and 2026 revision year; PON byline/date; fixed leaked Midas phrase in a Logos limitation; evidence types for magazine/web articles; Logos evidence Persian display titles + `titleEn`. HBR/PON remain reference-like but are more accurately typed. |
| **m2** Listed Persian defects                                                                  | Fixed «هشتاد درصد», disagreement clause, ZOPA range phrasing, BATNA title, «اعتماد به نفس», and price-objection phrase.                                                                                                                                                |
| **m3** Gaps                                                                                    | Added a Logos free-response exercise for Socratic questions; Midas cards still mostly omit `sourceIds` (schema-optional; traceability gap remains, not a broken reference).                                                                                            |

Round 2 read-only re-audit by the same independent reviewer: **all blockers and majors resolved**. The reviewer rechecked B1/B2/M1–M4 and m1–m3 against the changed files: Midas **16 regular + 6 holdout**, Logos **17 regular + 6 holdout**, 191 unique IDs, 520 references, 0 broken references. Residual minors: two holdout items still relatively recognition-oriented; some Midas cards lack optional sourceIds; some sources are broader background than direct claim support; no native-human second proof. These are recorded in [`VERIFICATION.md`](VERIFICATION.md) and are not blockers for the demo release, but they are not claimed as a full editorial sign-off by a human native editor.

## Commands

```sh
pnpm content:validate        # authoritative schema/reference/editorial/demo validation
pnpm content:inventory       # markdown inventory
pnpm test                    # includes negative content fixture and source/reference checks
pnpm build                   # validates again, then builds public output
pnpm audit:sources           # read-only URL/DOI/Crossref reachability check
```

Source verification was performed with read-only `curl` requests to Crossref (`https://api.crossref.org/works/<doi>`), publisher/SEP/PON/HBR pages, and DOI resolution. Use `pnpm content:validate` for repo-level integrity; source URLs can change independently of this repository.
