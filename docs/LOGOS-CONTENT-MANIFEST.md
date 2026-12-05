# Logos curriculum manifest

The [curriculum specification](LOGOS-CURRICULUM.md) sets the quotas and editorial contract. The [manifest data](LOGOS-CONTENT-MANIFEST.tsv) contains the 520 concept targets, including the stable runtime IDs that exist today. The [source ledger](LOGOS-RESEARCH-LEDGER.md) records research access and claim support. The [checkpoint](LOGOS-CONTENT-REPORT.md) records production and verification results.

## Selecting and sequencing concepts

A candidate earns a place through its usefulness in real decisions or public argument, the number of later skills it enables, how often it recurs across contexts, and whether good readings and examples are available. These are editorial criteria. Priority separates concepts the learner should encounter early or reuse frequently, concepts that extend those skills, and concepts for optional depth. Difficulty reflects the number and nature of prerequisites, the abstraction of the material, and the task expected of the learner.

MIT's Logic I syllabus supplies a formal progression from validity and translation to truth functions and quantifiers. Logos pairs selected parts of that progression with reconstructing real arguments and checking plausible near-neighbors, following OpenStax's introductory sequence and Van Cleave's emphasis on informal reconstruction. Coverage omits formal completeness proofs. The dialogue sequence draws on the pragma-dialectical stages, with oral practice, concessions, and position revision drawn from the actual tasks in the program. These sequences also establish prerequisites outside the reasoning domains.

The EPI foundation occupies EPI-001–028. EPI-029–070 then treats practical philosophy and philosophy of life, from competing accounts of well-being to agency, mortality, and philosophical approaches to a life. ETH-027–055 applies ethical theory to concrete cases. POL treats legitimacy and institutional design, including Iranian constitutional material. ECO develops household and work decisions alongside macroeconomics and policy. PSY addresses judgment behavior, STA handles calculations and interpretation, and SCI addresses research design and evidence. PRO and AI use separate measurements, observations, estimates, and scenarios. HIS concentrates on interpreting historical and social evidence. Topic-specific selections and limitations are in the research ledger.

Neighboring targets have separate tasks. In EPI-004, learners revise a belief when its justification is defeated. In LOG-044, learners compose two properly matched conditional propositions. POL-012 assesses legal restrictions on choice and institutional alternatives. ETH-029 examines intervention in an interpersonal care relationship. SCI-008 addresses the limits of causal inference from association, whereas STA-020 addresses measuring an association. Economics teaches the value of the best forgone alternative, while MOD teaches how to structure a decision and test its sensitivity. Source candidates are pointers to inspect before drafting, regardless of earlier discovery access.

## Row contract

| Field                      | Meaning                                                                                                                                                                                                               |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`                      | Stable editorial identifier, e.g. `LOG-001`.                                                                                                                                                                          |
| `title_fa`, `title_en`     | Persian teaching title and English term.                                                                                                                                                                              |
| `domain`                   | One primary domain. This is separate from the existing runtime category.                                                                                                                                              |
| `objective`, `application` | Observable learning objective and a usable context.                                                                                                                                                                   |
| `priority`, `difficulty`   | Runtime-compatible editorial labels.                                                                                                                                                                                  |
| `prerequisites`            | Earlier learning dependencies by key, comma-separated. A dash means no prerequisite. Use this graph to schedule work across domains.                                                                                  |
| `source_candidates`        | Keys in the research ledger.                                                                                                                                                                                          |
| `status`                   | `planned` awaits production. `legacy-published` is existing mapped content awaiting v2 bundle review. `slice-published` entered or was revised in a v2 batch. Review and test results are recorded in the checkpoint. |
| `path`                     | Primary pedagogical home. Other paths can reuse a concept.                                                                                                                                                            |
| `runtime_id`               | Existing namespaced concept ID. A dash means no runtime record has been assigned.                                                                                                                                     |

## Guided paths

These are ordered anchor lessons. At the time of this manifest, Athena displayed at most 16 lessons per path (the current shared cap is 120) and one prerequisite path. Prerequisite keys in the manifest can be followed through the library. Existing P01 and P02 IDs are retained. The other paths below require their anchors to be authored before publication.

| Key | Path                        | Exit task                                                                                                                  | Ordered anchors                                                                                                                                |
| --- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| P01 | قدرت استدلال پایه           | Reconstruct an argument and test its support with an objection or counterexample.                                          | LOG-001, LOG-002, LOG-003, LOG-004, LOG-005, LOG-006, LOG-012, LOG-013, SCI-008, DEB-001, ECO-001                                              |
| P02 | مناظره و تفکر انتقادی       | Answer the strongest credible objection aloud and state what would change your position.                                   | DEB-001, DEB-002, DEB-003, DEB-004, DEB-005, DEB-006, DEB-008, DEB-010, DEB-011, DEB-012, DEB-015, DEB-016, DEB-017, DEB-028, DEB-029          |
| P03 | چگونه بدانیم؟               | Justify a belief using appropriate evidence and distinguish support, uncertainty, and causal explanation.                  | EPI-001, EPI-003, EPI-004, SCI-001, SCI-002, STA-001, STA-002, STA-005, STA-008, STA-009, STA-020, SCI-004, SCI-008, SCI-009, PSY-001, PSY-002 |
| P04 | فلسفهٔ زندگی و آزادی فردی    | Defend a choice after weighing experience, agency, relationships, and what makes a life go well.                           | EPI-029, EPI-030, EPI-031, EPI-032, EPI-034, EPI-035, EPI-036, EPI-040, EPI-043, EPI-046, EPI-047, EPI-048, EPI-049, EPI-051, EPI-052, EPI-054 |
| P05 | اخلاق در زندگی واقعی        | Explain the conflict in a dilemma and evaluate it through competing ethical frameworks.                                    | ETH-001, ETH-002, ETH-003, ETH-008, ETH-009, ETH-010, ETH-013, ETH-017, ETH-019, ETH-022, ETH-027, ETH-028, ETH-029, ETH-031, ETH-052, ETH-053 |
| P06 | سیاست، آزادی و نهادها       | Compare how two institutional designs affect rights, power, and accountability.                                            | POL-001, POL-002, POL-003, POL-007, POL-008, POL-009, POL-010, POL-019, POL-020, POL-022, POL-023, POL-027, POL-028, POL-034, POL-049, HIS-014 |
| P07 | اقتصاد برای زندگی و کار     | Evaluate a work or purchasing decision in real terms and defend the trade-off.                                             | ECO-001, ECO-002, ECO-004, ECO-005, ECO-006, ECO-007, ECO-009, ECO-024, ECO-025, ECO-026, ECO-027, ECO-028, ECO-030, ECO-038, ECO-043, ECO-046 |
| P08 | فلسفهٔ دین و جهان‌بینی       | Reconstruct serious arguments on more than one side and distinguish a criticism of a claim from a criticism of its holder. | REL-001, REL-002, REL-006, REL-007, REL-008, REL-009, REL-013, REL-015, REL-016, REL-020, REL-022, REL-024, REL-025, REL-027, REL-031, REL-034 |
| P09 | شناخت جهان و آینده          | Interpret a dated trend and a technology forecast, and identify what would change each interpretation.                     | PRO-001, PRO-002, PRO-003, PRO-004, PRO-005, PRO-008, PRO-009, AI-001, AI-002, AI-003, AI-004, AI-005, AI-008, AI-009, AI-014, AI-019          |
| P10 | تصمیم‌گیری و مناظرهٔ پیشرفته | Make and revise a multi-criterion decision in response to new evidence and a fair objection.                               | MOD-001, MOD-002, MOD-003, MOD-004, MOD-005, MOD-006, MOD-007, MOD-008, MOD-009, MOD-013, EPI-036, ETH-008, POL-013, ECO-024, DEB-028, DEB-030 |

## Supporting inventory allocation

Rows allocate targets for production. The legacy inventory needs claim and pedagogical review before being credited toward these targets. Three distinct cards attach to each concept. The guided paths above and 15 playbook techniques are tracked across domains. Each holdout row allocates four domain items, with four additional integrative assessments. The existing validator accepts only objective holdouts, so the proposed open-synthesis portion needs a supported assessment mode.

| Domain      | Concepts | Ordinary practice | Multi-stage scenarios | Comparisons | Dossiers | Evidence | Holdouts | Challenges |
| ----------- | -------: | ----------------: | --------------------: | ----------: | -------: | -------: | -------: | ---------: |
| LOG         |       45 |                18 |                     2 |           2 |        1 |        4 |        4 |          1 |
| EPI         |       70 |                28 |                     5 |           4 |        4 |       14 |        4 |          1 |
| ETH         |       55 |                24 |                     5 |           4 |        4 |       14 |        4 |          1 |
| POL         |       65 |                26 |                     5 |           4 |        4 |       14 |        4 |          1 |
| ECO         |       65 |                26 |                     5 |           4 |        4 |       14 |        4 |          1 |
| PSY         |       30 |                12 |                     2 |           1 |        1 |        4 |        4 |          1 |
| STA         |       25 |                12 |                     2 |           1 |        1 |        4 |        4 |          1 |
| SCI         |       25 |                12 |                     2 |           2 |        2 |        5 |        4 |          1 |
| REL         |       35 |                12 |                     2 |           2 |        2 |        5 |        4 |          1 |
| PRO         |       20 |                 8 |                     2 |           1 |        1 |        4 |        4 |          1 |
| DEB         |       30 |                12 |                     2 |           2 |        2 |        4 |        4 |          1 |
| AI          |       20 |                 8 |                     2 |           1 |        2 |        5 |        4 |          1 |
| MOD         |       20 |                 6 |                     2 |           1 |        1 |        4 |        4 |          1 |
| HIS         |       15 |                 6 |                     2 |           1 |        1 |        5 |        4 |          1 |
| Integrative |          |                   |                       |             |          |          |        4 |            |
| Total       |      520 |               210 |                    40 |          30 |       30 |      100 |       60 |         14 |

Each ordinary practice quota includes at least three transfer exercises. Plan one new context per card application and a different context for the holdout. Within each phase, sequence a worked example, an incomplete or guided problem, and an independent application with specific self-checks. Start contrasting close alternatives after the learner encounters both. Revisit the distinctions using the existing review scheduler and mixed practice. Source and population limitations for these choices are in the research ledger.
