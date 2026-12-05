# MIDAS content and integration report

**Date:** 2026-12-05 · **Academy:** `midas` · **Status:** public, uncommitted and undeployed

This report records the actual MIDAS inventory, the mapping method, the editorial/source approach, and the executed verification. The canonical curriculum is [`MIDAS-CURRICULUM.md`](MIDAS-CURRICULUM.md); the product scope is [`ATHENA-SCOPE.md`](ATHENA-SCOPE.md); the shared engineering rules are in [`AGENTS.md`](../AGENTS.md). This is implementation evidence, not a second curriculum or a second source of truth.

## 1. What shipped

| Target from the curriculum                                     |                                                                   Delivered | Evidence                                                            |
| -------------------------------------------------------------- | --------------------------------------------------------------------------: | ------------------------------------------------------------------- |
| Published concepts, exactly the 100-module/500-target manifest |                                                                     **500** | `academies/midas/content/concepts/`, parsed inventory               |
| Flashcards, at least 3 per concept                             |                              **1,524** (1,500 core + 24 reverse/production) | `flashcards.json`; all five kinds                                   |
| Standalone exercises, at least 250                             | **280** ordinary + **60** held-out (48 objective + 12 rubric self-assessed) | `exercises.json`                                                    |
| Multi-stage scenarios                                          |                                                                      **50** | `scenarios.json`; 3–5 stages each                                   |
| Comparisons                                                    |                                                                      **30** | `comparisons.json`; every page has a non-holdout practice ID        |
| Business case dossiers                                         |                                                                      **30** | `dossiers.json`; mapped from the 30 cases in §9                     |
| Reusable playbooks                                             |                                                                      **24** | `playbooks/`; body length above the validator minimum               |
| Field challenges                                               |                                                                      **24** | `challenges.json`                                                   |
| Learning paths                                                 |                                                                      **12** | `paths.json`; full module sequences (up to 105 concepts per path)   |
| Verified evidence records                                      |                                                                      **51** | `content/evidence/`; source ledger at `artifacts/midas/sources.tsv` |
| Categories / skills                                            |                                                                **12 / 100** | one category per domain, one skill per module                       |

Domain coverage is exactly the curriculum: SAL 60, OUT 55, NEG 50, OFF 45, MKT 45, RES 40, FIN 40, OPS 35, STR 35, PRD 35, WEA 30, AUT 30.

## 2. Stable IDs and coverage mapping

- Each target was assigned a stable runtime ID `midas.<domain>.<english-kebab-term>` and a unique slug. The canonical mapping lives in the editorial manifest used during the build (`artifacts/midas/manifest.json`, generated from the curriculum's module rows) and is evidenced by the parsed inventory in `artifacts/midas/reports/inventory-audit.json`: 500 expected, 500 published, 0 missing, 0 extra, 0 duplicate IDs.
- Modules map to skills `midas.skill.<module-code>` and to the 12 domain categories. Module-level skill mapping is what the exercise progress breakdown uses.
- The 12 paths follow the curriculum's module sequences in order and now include every concept in those sequences. The shared path contract was extended from 16 to 120 concepts (a one-line schema limit, not an engine fork) because the original cap could not represent the curriculum's required sequences. The path UI renders long paths as a linear list, and completion still comes from reviewed cards.
- The 50 practice scenarios keep the curriculum case order S01–S50; the 30 comparisons keep the §8 order; the 30 dossiers keep the §9 order; playbooks and challenges keep PB01–PB24 and C01–C24.
- The 30 dossiers use Athena's decision-dossier contract (positions, definitions, shared premises, fact/value/forecast distinctions, cruxes, decision memo) as the supported equivalent of the curriculum's "business case dossier". The learning outcome — decide before seeing a model answer, include alternatives, calculations, risks and falsifiers — is preserved. This mapping is explicit, not a claim that the schema is identical.

## 3. Editorial and research method

- **Original Persian writing.** Each concept has a Persian title, a canonical English term, measurable objectives, a substantive core body (batch-written concepts are 1,346–1,900 characters; the five pilot lessons are longer, up to 3,304), and the required sections (تعریف، چرا مهم است، مثال، کاربرد و قاعده تصمیم، خطاهای رایج، مرزها). Examples are original and use clearly hypothetical businesses and numbers; currency units are stated.
- **Practical first.** The sales, acquisition, negotiation, offer, marketing and discovery domains account for 295 concepts (59%); scenarios, challenges and playbooks are weighted toward those domains. The content emphasizes questions, calculations, stop rules, scope/payment control and cash flow rather than vocabulary.
- **Evidence discipline.** Fifty-one evidence records give author/org, title, year, type, stable URL and DOI where available, a precise claim, limitations, and `checkedAt`. The 51-source reachability audit checked every URL/DOI; 33 returned HTTP 200, 18 publisher 403s were treated as access limits, and DOI metadata was checked where a DOI exists. No inaccessible full text is represented as read. Domain source packs follow the curriculum's R01–R23 assignments, supplemented with OpenStax, SBA, CFPB, Investor.gov, NIST, OWASP, Google, FTC (archived snapshot), ICO and other public guidance.
- **Jurisdiction and uncertainty.** US/UK guidance is explicitly not presented as Iranian law. Tax, contract enforceability, investment and current platform-policy claims carry caveats or are omitted. No income, investment-return, conversion-rate or legal outcome is guaranteed.
- **Calculations.** The worked examples state units and assumptions and were checked during authoring and in the stratified editorial audit (including break-even, contribution, real return, CAC payback, cohort retention, inflation discounting, and ZOPA/BATNA arithmetic). A sample of arithmetic was rechecked independently; this is not a proof of every prose sentence.
- **No fabricated evidence or private data.** No real client records, testimonials, personal profiles, statistics or citations were invented. The content does not send messages, scrape restricted data, transact, or connect to a backend.

## 4. Learning architecture

- **Daily ritual:** due review first, one short concept, applied practice, and an optional reflection. New cards default to five per day; the daily budget is 18 minutes. The first path prioritizes first revenue rather than reading all 500 lessons.
- **Cards:** every core concept has definition/mechanism, discrimination/error, and application/decision cards. Reverse and production cards cover the remaining kinds without inflating every lesson.
- **Practice:** all eight renderers are present; 170 exercises carry numeric/data work and 80 are open-response or scenario/reflection. Holdouts are separated from ordinary practice (48 objective + 12 rubric-scored free-response) and never leaked into regular content.
- **Scenarios:** 50 multi-stage cases with a correct choice per stage, plausible alternatives, feedback and a debrief, including no-deal, delay, referral and disqualification outcomes. Ethical/privacy cases require consent, stop-on-opt-out and no live sending.
- **Dossiers:** 30 business decision cases with two or three defensible alternatives, a decision memo, calculations, risks, falsifiers and discussion prompts. The learner must choose before seeing the answer.
- **Playbooks and challenges:** 24 reusable templates and 24 real-world tasks with time budgets, evidence of completion, reflection and retry/revision. Completion is self-reported, never treated as proof of mastery.
- **Paths:** 12 curated sequences with prerequisites; completion is based on reviewed cards, not page visits.

## 5. Integration

- MIDAS is discovered through the existing `academies/*/config.ts` glob; no engine branch names an academy slug.
- The academy is `release: 'public'`, uses the existing `amber` theme and `value` motif, and has an original SVG mark.
- All academy-specific nouns, labels and copy come from `academies/midas/config.ts`; the shared engine, storage, review, offline, search and design components were not forked. Two documented minimal contract extensions were required by the curriculum: the path concept cap (16→120) and free-response holdout support (with rubric self-assessment). Both are covered by the validator and tests; no other engine behavior changed.
- The public build contains two offline manifests, one per public academy, and the hub/switcher render from data. Logos content, IDs and progress keys were not edited.
- Two necessary integration-test updates were made: the inventory test now expects the second public academy, and the E2E journey opens Logos or MIDAS from the hub instead of assuming a single-academy redirect. `scripts/verify-public-build.mjs` now derives the expected public set from the configs and checks one manifest per public academy; no check was removed. The only shared contract extensions are the path cap (16 → 120) and free-response holdout support; both are documented and tested by the validator run.

## 6. Verification summary

Exact commands, exit codes and logs are recorded in [`VERIFICATION.md`](VERIFICATION.md) under the 2026-12-05 section. The key executed gates are: `pnpm content:validate`, `pnpm check`, `pnpm lint`, `pnpm format:check`, `pnpm test`, a public build at `/Athena-template`, `verify:public`, `audit:bundle`, browser navigation/search/review/practice checks, axe on representative pages, and the E2E suite.

## 7. Residual limitations

- No native-human Persian editor read the final corpus; editorial review is independent AI review plus automated checks.
- No learner-outcome study was run; the evidence proves content and runtime contracts, not retention, sales skill or business outcomes.
- The held-out bank is static and presentational, not a security boundary. Objective items are scored automatically; 12 free-response items use a visible rubric and self-assessment, and are reported separately from objective accuracy. This supports the curriculum's open-response intent without pretending prose is auto-graded.
- 18 sources returned publisher 403s; they are accessible-limit records, not proof that every interpretation is correct. Some sources support general principles rather than each detailed technique.
- The 12 paths contain 35–105 concepts each and together cover all 500 concepts; per-concept prerequisites are not enforced by the app.
- Authoring was delegated in isolated batches under a fixed manifest/style contract; a single primary writer assembled, reviewed and validated the tree. Stratified independent review did not read every prose sentence.
- Browser verification used Chromium/Chrome, not a real device or screen reader. Lab performance/field INP and a live deployment were not part of this work.
- Nothing was committed, pushed, opened as a PR, published, deployed or released.
