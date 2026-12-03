# Content inventory and source audit

Current workspace inventory as of **2026-12-03** (Asia/Tehran). The [Logos checkpoint](LOGOS-CONTENT-REPORT.md) records the release gaps and executed checks. The [claim-to-source ledger](LOGOS-RESEARCH-LEDGER.md) gives passage-level support for the authored slices.

## Current Logos inventory

Measured with `node --import tsx scripts/validate-content.ts --academy logos --no-demo`.

| Categories | Concepts | Cards | Ordinary practice | Holdouts | Scenarios | Paths | Evidence records | Comparisons | Playbook | Challenges |
| ---------: | -------: | ----: | ----------------: | -------: | --------: | ----: | ---------------: | ----------: | -------: | ---------: |
|          8 |       90 |   270 |                99 |       12 |         8 |     8 |               77 |           5 |        7 |          8 |

- Card counts by renderer kind are 90 definition, 86 application, 87 discrimination, 4 production and 3 reverse.
- Ordinary practice features 20 single-choice, 3 multiple-choice, 44 free-response, 7 comparison, 8 scenario, 1 multi-step scenario, 14 worked examples and 2 reflection records. Separate multi-stage scenarios use their own collection.
- Evidence counts are record counts. Passage checks, reused works and publisher reachability are tracked separately.
- The [curriculum mapping](LOGOS-CONTENT-MANIFEST.tsv) covers all 520 planned keys and maps all 90 published lessons to their stable runtime IDs.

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
- The inventory previously covered a second public academy (Midas) and a QA fixture (Aletheia). Both were removed at the owner's request so v1 ships a single academy; the engine and the validator still discover any number of academies from `academies/*/config.ts`.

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

- 96 unique content IDs in Logos; 0 duplicate IDs, 0 duplicate slugs in a route group, 0 broken references. `pnpm content:validate` checks every cross-reference on each build.

## Source verification

All four cited works are real and resolve to live metadata/pages. None is fabricated. `checkedAt` is **2026-11-30**. DOI/publisher bot blocks are recorded as access limitations, not treated as invalid citations; Crossref metadata was used for DOI verification.

| Entry                                | Citation                                                                                                                                        | Verified result                                                                                                    |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `logos.source.sep-argument`          | Catarina Dutilh Novaes & Marcin Lewiński, “Argument and Argumentation,” _Stanford Encyclopedia of Philosophy_, rev. 2026 (first published 2021) | HTTP 200; live page metadata confirms both authors, first publication 2021-07-16, substantive revision 2026-11-15  |
| `logos.source.sep-fallacies`         | Hans Hansen, “Fallacies,” _Stanford Encyclopedia of Philosophy_, rev. 2024 (first published 2015)                                               | HTTP 200; author, title, 2015 first publication and 2024-08-30 revision match                                      |
| `logos.source.bradford-hill-1965`    | Austin Bradford Hill, “The Environment and Disease: Association or Causation?”, _Proc. R. Soc. Med._ 58(5):295–300, 1965                        | Crossref 200: title/author/year/journal match. DOI 302 → publisher 403 (SAGE bot protection), metadata verified    |
| `logos.source.tversky-kahneman-1974` | Amos Tversky & Daniel Kahneman, “Judgment under Uncertainty: Heuristics and Biases,” _Science_ 185(4157):1124–1131, 1974                        | Crossref 200: title/authors/year/volume/pages match. DOI 302 → science.org 403 (bot protection), metadata verified |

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
