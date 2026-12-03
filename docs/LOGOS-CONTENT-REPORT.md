# Logos curriculum production checkpoint

Updated 2026-12-03, Asia/Tehran. This is a partial production checkpoint. The [curriculum specification](LOGOS-CURRICULUM.md) sets the release acceptance criteria. The [manifest and sequencing](LOGOS-CONTENT-MANIFEST.md), [per-concept mapping](LOGOS-CONTENT-MANIFEST.tsv), [claim ledger](LOGOS-RESEARCH-LEDGER.md), and [actual inventory](CONTENT-INVENTORY.md) record the integrated slices and work still needed.

## Release criteria

The request and specification number several criteria differently. The second column gives the equivalent v2 specification entry.

| Request criterion     | Specification | Status   | Evidence and remaining work                                                                                                                                                                                                                                                                            |
| --------------------- | ------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A1 Complete coverage  | A1            | failed   | All 520 targets are planned with exact domain quotas and an acyclic prerequisite graph. 90 have stable content IDs and verified publication. See the remaining inventory below.                                                                                                                        |
| A2 Research integrity | A3            | unproven | Authored slices have inspected locators and concrete claim mappings. 77 evidence records passed reachability and DOI metadata checks. Legacy records and future bundles still require passage-level audits. The release minimum of 50 independently sampled bundles across 14 domains remains unmet.   |
| A3 Practical learning | A2            | unproven | All 90 concepts have three distinct card kinds and an ordinary exercise. Sampled browser journeys verified search, feedback, review, persistence, the holdout partition and offline access. Required inventories and domain-level transfer coverage remain incomplete. Learning gains were unmeasured. |
| A4 Persian quality    | A6            | unproven | Sampled lessons from four new batches rendered in RTL at 390px and 1440px. Independent reviews corrected the latest lesson slices. Full Persian review across all 14 domains remains incomplete.                                                                                                       |
| A5 Integration        | A4            | unproven | The non-root build, 65 browser regressions, targeted production learning journeys and the schema passed. The unit suite still fails on its original exact demo inventory assertion. Dossiers, open holdouts and per-round open scenario responses need a separate content-contract decision.           |
| A6 Scope integrity    | A5            | passed   | All 96 original content identities and original card prompts and relationships were checked against HEAD. The diff comprises Logos content plus its documentation and inventories. The approved specification file remains the original untracked user file. No commits, pushes or deployment.         |

## Publication map and remaining production

`planned` awaits authored content. `legacy-published` identifies an existing demo page that is mapped but still needs a v2 editorial review. `slice-published` marks authored or revised content in the checked-in collection format. Verification applies to the actual commands and slices recorded below. A repository status of `published` makes content eligible for a static build.

| Domain | Target | Slice published | Legacy published | Planned |
| ------ | -----: | --------------: | ---------------: | ------: |
| LOG    |     45 |               6 |                2 |      37 |
| EPI    |     70 |              15 |                0 |      55 |
| ETH    |     55 |              11 |                0 |      44 |
| POL    |     65 |              11 |                0 |      54 |
| ECO    |     65 |              19 |                0 |      46 |
| PSY    |     30 |               0 |                0 |      30 |
| STA    |     25 |              10 |                0 |      15 |
| SCI    |     25 |               5 |                1 |      19 |
| REL    |     35 |               6 |                0 |      29 |
| PRO    |     20 |               0 |                0 |      20 |
| DEB    |     30 |               0 |                4 |      26 |
| AI     |     20 |               0 |                0 |      20 |
| MOD    |     20 |               0 |                0 |      20 |
| HIS    |     15 |               0 |                0 |      15 |
| Total  |    520 |              83 |                7 |     430 |

Completed slices cover LOG-001–006, EPI-029–043, ETH-001–003 and 008–015, POL-001–011, ECO-001–013 and 025–030, STA-001–010, SCI-001–005, and REL-001–006. The next coherent batches are EPI-044–047 on Stoic and Epicurean practice, ECO-014–019 on market structure and market failures, and REL-007 on faith and trust. For REL-008–009, author EPI-001 and EPI-003 first, then EPI-006 and EPI-009 so the prerequisite chain is available. The market skill links all seven new lessons. P07 uses four as anchors because its schema permits sixteen in total; the full manifest holds the other three. The seven legacy entries still require revised learning bundles. P09 and P10 are the two paths still to author. The TSV identifies every planned key and its prerequisites.

| Entity                         | Current |            Target |                             Remaining to reach raw count |
| ------------------------------ | ------: | ----------------: | -------------------------------------------------------: |
| Concepts                       |      90 |               520 |                                                      430 |
| Cards                          |     270 |             1,560 |                                                    1,290 |
| Ordinary exercises             |      99 |               210 |                                                      111 |
| Separate multi-stage scenarios |       8 |                40 |                                                       32 |
| Objective holdouts             |      12 | 60 total holdouts |           48, including unsupported open synthesis slots |
| Comparisons                    |       5 |                30 |                                                       25 |
| Dossiers                       |       0 |                30 |                                                       30 |
| Evidence records               |      77 |      100 distinct | At least 23, subject to work identity and evidence scope |
| Paths                          |       8 |                10 |                                2, plus remaining anchors |
| Playbook techniques            |       7 |                15 |                                                        8 |
| Challenges                     |       8 |                14 |          At least 6, with further domain coverage checks |

These are raw validator counts. The ordinary practice and scenario records still need complete domain and transfer classification. The holdout objective and free-response measures cannot be combined. Evidence entries with a shared bibliographic identity or a narrowly checked abstract should not be used to inflate distinct verified coverage.

## Runtime limitations

- The schema has no debate dossier collection. A separate content-contract decision is needed for discovery and source-linked dossiers. Existing playbooks are technique records. A Markdown draft outside public runtime can be reviewed editorially, but does not count toward the published 30.
- The validator requires an objective answer for holdouts. Publishing free-response synthesis in that bank fails. The minimum separate change is an open holdout path that records completion and rubric self-assessment separately from objective accuracy and preserves exclusion from ordinary practice and search.
- Scenario steps currently grade fixed choices and can offer alternate angles. Learners can speak before choosing and self-assess in the final reflection. Per-round open responses with rubrics are not supported. An extension would need to retain objective metrics and distinguish author feedback from learner self-ratings.
- A guided path lists at most 16 concepts and displays one recommended prerequisite path. The full prerequisite graph and remaining content sequence are in the manifest. The app does not enforce per-concept prerequisites. Finished paths can offer a sequence of anchor lessons plus independent library exploration.
- Assessment JSON is a static asset. UI separation avoids ordinary practice and search exposure but is not secrecy. External reference pages can still require an internet connection.
- `tests/integration/content-validation.test.ts` hardcodes the full demo inventory `3 | 12 | 36 | 17 | 3 | 2 | 4 | 2 | 4 | 3 | 6`. The current content inventory differs intentionally. Leave this existing assertion intact while working inside the content-only boundary. A separately scoped test change should keep an exact contract for the currently approved baseline and preserve the negative fixture checks.

## Executed verification

Commands ran in `/home/danial/Documents/GitHub/Athena-template` unless stated. All source access used public material. Chrome ran against a loopback-only server.

| Check                                      | Command                                                                                                                                                                 | Status     | Exit and evidence                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Content schema and graph                   | `node --import tsx scripts/validate-content.ts --academy logos --no-demo`                                                                                               | passed     | 0. Every isolated integration passed after repair. The current payload contains 90 concepts, 270 cards, 99 ordinary exercises, 12 holdouts, 8 scenarios, 8 paths, 77 evidence records, 5 comparisons, 7 playbook techniques and 8 challenges.                                                                                                                                              |
| Mapping and original identities            | Python block in “Reproduce the coverage check”                                                                                                                          | passed     | 0. All 520 keys meet revised quotas, 90 published concepts map one-to-one, each lesson has three distinct card kinds and at least one ordinary exercise, and 96 original IDs and routes or card associations remain stable.                                                                                                                                                                |
| Unit suite                                 | `pnpm test`                                                                                                                                                             | failed     | 1. 106 passed. One integration assertion still requires the exact 12-lesson demo inventory. The validator itself exited 0 in that test.                                                                                                                                                                                                                                                    |
| Type and lint                              | `pnpm check`, `pnpm lint`                                                                                                                                               | passed     | 0 each. Type check reports eight existing hints.                                                                                                                                                                                                                                                                                                                                           |
| Formatting                                 | `pnpm format:check`                                                                                                                                                     | failed     | 1. The repository-wide check flags the user-supplied `docs/LOGOS-CURRICULUM.md`. This specification was left intact.                                                                                                                                                                                                                                                                       |
| Foundational and 79-lesson browser suite   | `pnpm test:e2e`                                                                                                                                                         | passed     | 0 per run. All 65 tests passed on the foundation, at 62 concepts, and at 79 concepts after lesson repairs.                                                                                                                                                                                                                                                                                 |
| 79-lesson production and offline smoke     | `node scripts/serve-static.mjs dist --base /Athena-template --port 4367` and `node /tmp/logos-79-smoke.cjs`                                                             | passed     | 0 on the second run. Four lessons at 390px and 1440px, Persian search, Kant exercise with delayed model answer and self-rating, downloaded library, offline base-rate article and one IndexedDB review event after offline reload. Focused links open a new free-review session on reload by design. The first run failed on an incorrect expectation of a resumed focused-session cursor. |
| 90-lesson browser regressions              | `pnpm test:e2e`                                                                                                                                                         | passed     | 0. 65 Playwright checks, including standard scheduled review resumption, backup/restore, axe, responsive layout and offline/update failure recovery. The compiled QA artifact preceded the final agency copy and rubric adjustments.                                                                                                                                                       |
| Non-root production build                  | `BASE_PATH=/Athena-template pnpm build`                                                                                                                                 | passed     | 0. 216 pages, 182 indexed, 211 catalog links and 9,406 internal links checked. Offline manifest contains 482 files totaling 12.27 MiB, hash `1d2f5f3574157ce6`. The demo baseline had 43 pages, 23 indexed and 142 offline files totaling 3.19 MiB.                                                                                                                                        |
| Public artifact                            | `pnpm verify:public`                                                                                                                                                    | passed     | 0. One manifest and no retired or QA academy entry. All checked HTML links stayed within the base.                                                                                                                                                                                                                                                                                         |
| Bundle budget                              | `pnpm audit:bundle`                                                                                                                                                     | passed     | 0. Today 15.0 KiB, settings 83.1 KiB, review 67.3 KiB, practice 57.6 KiB, first concept 16.4 KiB, first path 15.6 KiB compressed JS.                                                                                                                                                                                                                                                       |
| Diff and authored documentation formatting | `git diff --check` and `pnpm exec prettier --check docs/CONTENT-INVENTORY.md docs/LOGOS-CONTENT-MANIFEST.md docs/LOGOS-CONTENT-REPORT.md docs/LOGOS-RESEARCH-LEDGER.md` | passed     | 0 each. Tracked and untracked path inspection confirmed only Logos content and the applicable documentation and inventories.                                                                                                                                                                                                                                                               |
| Performance                                | `pnpm audit:perf`                                                                                                                                                       | passed     | 0. Today median performance 100 and LCP 1.50 s. First concept 99 and 1.65 s. Both had zero CLS and TBT. Field INP was unmeasured.                                                                                                                                                                                                                                                          |
| Final production learning session          | `node scripts/serve-static.mjs dist --base /Athena-template --port 4367` and `node /tmp/logos-90-smoke.cjs`                                                             | passed     | 0. Six lessons rendered at 390px and 1440px with native RTL and no horizontal overflow. Inspected screenshots of the elasticity and Stoic lessons. Persian search, open response and self-rating, new three-round scenario, 12 holdout IDs excluded from training and the specific holdout deep link, and one offline review event persisted after reload.                                 |
| Standalone visual capture command          | `pnpm audit:visual`                                                                                                                                                     | unexecuted | The custom production Chrome run captured and inspected representative desktop and mobile lessons.                                                                                                                                                                                                                                                                                         |
| 90-lesson source reachability              | `pnpm audit:sources`                                                                                                                                                    | passed     | 0. 77 records, zero blocking failures. Some publisher URLs returned HTTP 403 with independently verified Crossref metadata. This confirms citation identity or access, not interpretation.                                                                                                                                                                                                 |
| Completeness of release review             | Independent review of 50 bundles with all 14 domains, and source/format completeness checks                                                                             | unexecuted | Required inventory still incomplete. Completed reviews are recorded below.                                                                                                                                                                                                                                                                                                                 |

### Earlier runs

Commands ran in `/home/danial/Documents/GitHub/Athena-template` unless stated. All source access used public material. Chrome ran against a loopback-only server.

| Stage                                  | Command                                                                                                   | Status     | Exit and evidence                                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Baseline inventory and tests           | `pnpm test && pnpm content:inventory`                                                                     | passed     | 0 with local IPC enabled. 107 tests across 16 files. 12 concepts, 36 cards, 17 ordinary exercises, 3 scenarios, 6 holdouts.                                                                                                                                                                                                                                                                 |
| Baseline non-root                      | `BASE_PATH=/Athena-template sh -c 'pnpm exec astro build && node scripts/postbuild.mjs'`                  | passed     | 0. 43 pages, 23 Pagefind pages, 142 offline files and 3.19 MiB, 1,737 internal links checked. Identical validators also ran directly with `node --import tsx scripts/validate-content.ts --inventory` (0).                                                                                                                                                                                  |
| Initial sandbox attempt                | `pnpm content:inventory`, `BASE_PATH=/Athena-template pnpm build`, `pnpm test`                            | blocked    | 1 in the default sandbox. The tsx launcher could not bind its local Unix socket. Recovered via direct Node for the content validator and local IPC for subsequent standard commands.                                                                                                                                                                                                        |
| Original format                        | `pnpm format:check`                                                                                       | failed     | 1. User-supplied untracked `docs/LOGOS-CURRICULUM.md` was the only file reported. It was present before edits. Prettier passes on the new and edited documents when checked directly.                                                                                                                                                                                                       |
| Foundation inventory                   | `node --import tsx scripts/validate-content.ts --inventory`                                               | passed     | 0. 17 concepts, 51 cards, 23 ordinary, 8 holdouts. First attempt flagged an open holdout and a published reference to a draft source. The repaired slice used the supported objective holdout form and resolved all references.                                                                                                                                                             |
| Foundation build                       | `BASE_PATH=/Athena-template sh -c 'pnpm exec astro build && node scripts/postbuild.mjs'`                  | passed     | 0. 54 pages, 32 indexed, 162 offline files and 3.76 MiB, 2,233 internal links checked.                                                                                                                                                                                                                                                                                                      |
| Foundation browser actions             | `node scripts/serve-static.mjs dist --base /Athena-template --port 4359` plus `node /tmp/logos-smoke.cjs` | passed     | 0. Desktop path link and RTL, focused review reveal/rating/reload, wrong-answer practice feedback, open response before sample answer, three scenario steps and reflection, holdout endpoint partition, mobile Persian search and no overflow at 390 px. Screenshots inspected. Changed Persian-digit list markers to Markdown ordinals when the examples rendered into a single paragraph. |
| Foundation regression suite            | `pnpm test:e2e`                                                                                           | passed     | 0. 65 Playwright checks, including persistence, six offline cases, updates, accessibility and responsive widths from 320 to 1440 px.                                                                                                                                                                                                                                                        |
| Integrated first batches               | `BASE_PATH=/Athena-template pnpm build`                                                                   | passed     | 0 at 37 concepts. 99 pages, 71 indexed, 248 offline files and 6.14 MiB, 4,239 internal links checked.                                                                                                                                                                                                                                                                                       |
| Public build and bundle at 37 concepts | `pnpm verify:public && pnpm audit:bundle && pnpm check`                                                   | passed     | 0. Public verifier passes including zero escaped base-path links. Bundle budgets pass. Astro check reported 0 errors, 0 warnings and 8 existing hints.                                                                                                                                                                                                                                      |
| Performance at 37 concepts             | `pnpm audit:perf`                                                                                         | passed     | 0. Today performance 100 with LCP 1.50 s. First concept 99 with LCP 1.65 s. Both CLS 0.000 and TBT 0 ms. Lab run supplies no INP field data.                                                                                                                                                                                                                                                |
| Unit suite after expansion             | `pnpm test`                                                                                               | failed     | 1 at 37 concepts, with local IPC enabled. 106 passed, 1 failed. The only failure is the exact demo inventory assertion. The negative content fixture passed.                                                                                                                                                                                                                                |
| Source reachability at 37 concepts     | `pnpm audit:sources`                                                                                      | failed     | 1. Crossref returned Fletcher's correct DOI in lowercase while the record used uppercase. Normalized the record and scheduled a rerun. Publisher bot responses do not establish full-text access.                                                                                                                                                                                           |
| Later batch schema and graph           | `node --import tsx scripts/validate-content.ts --inventory`                                               | passed     | 0 after each integration. Economics 26 concepts, ethics 31, first philosophy 37, politics 42, prices 48, second philosophy 53, and scientific reasoning 56.                                                                                                                                                                                                                                 |
| Manifest and IDs                       | `python /tmp/logos-audit-manifest.py`                                                                     | passed     | 0. Exact quotas, 520 unique normalized Persian and English titles, source keys present, no prerequisite cycles, all 56 published concepts mapped, at least three cards and one ordinary exercise each, existing IDs/slugs and card prompts preserved.                                                                                                                                       |
| Diff and lint                          | `git diff --check` and `pnpm lint`                                                                        | passed     | 0 in the slices checked. History and user-supplied spec were preserved.                                                                                                                                                                                                                                                                                                                     |
| Full release review                    | Required 50 independent bundles and all release-format sampling                                           | unexecuted | Requires the unbuilt curriculum. A native-human editorial proof and learner outcomes study were not performed.                                                                                                                                                                                                                                                                              |

### Independent review

The market and agency reviews covered eleven more complete bundles. Repairs clarified the scope of the market cost comparison, the required quantities in the surplus card and the option sets in the substitution exercise. A card now tests a binding price floor, and the elasticity lesson explains all three revenue cases. Practical judgment practice now makes the confidentiality permission, timing comparison and rehearsal fallback explicit.

Fresh reviews covered the six new politics bundles, six ethics bundles and five statistics bundles, including each lesson, card and practice prompt. Repairs set the necessary condition in Mill’s principle, distinguished collective control from individual veto in Pettit, bounded the available rules in the ethics exercise, corrected the role of distance in Singer, and tested both ways that a maxim can fail Kant’s test. The statistical exercises now state the initial cohort, show both possible directions of nonresponse bias and avoid a numerical coincidence that rewarded the wrong denominator. The independent religion review checked six more lesson bundles. Repairs restored the direction of evidence in an absence-of-evidence argument, distinguished the fixity of timeless knowledge from access to it, and aligned lesson priority and depth with the manifest.

Two agents independently reviewed the foundational lessons, cards, scenarios and holdouts. Repaired the difference between a possible countermodel and real empirical evidence, the source of causal uncertainty, the near-duplicate holdout, an unnecessary validity-card overlap and ambiguous Persian wording. The reviewers confirmed the corrections in round two. A later consistency review found the same counterexample mistake in a legacy exercise. Its premise, answer and rubric now require real support for empirical falsification while preserving the original exercise ID and skill.

The economics review checked arithmetic, model assumptions and the landlord repair incentive. The purchase and worksheet cases now state the rewarded event precisely. An independent ethics review checked exact source locators, the distinction between rule acceptance and compliance, Hume's cited passage, the meaning of permission and revision of considered judgments. Its second round confirmed the repairs. The price batch audit independently recalculated the examples, cards and practice and found one ambiguity about which transit price rose. It now specifies each equivalent trip. Agent-authored philosophy, politics and science note any abstract-only access in the ledger. Further independent review of these bundles is pending.

### Reproduce the coverage check

Run Athena's authoritative validator and compare the planned keys with actual publication. The following cross-check uses only the standard Python library and can run from the project root.

```sh
node --import tsx scripts/validate-content.ts --inventory
python - <<'PY'
import csv, json, re, subprocess, unicodedata
from collections import Counter
from pathlib import Path
plan = list(csv.DictReader(Path("docs/LOGOS-CONTENT-MANIFEST.tsv").open(), delimiter="\t"))
by_key = {row["key"]: row for row in plan}
assert len(by_key) == len(plan) == 520
assert Counter(row["domain"] for row in plan) == dict(
    LOG=45, EPI=70, ETH=55, POL=65, ECO=65, PSY=30, STA=25, SCI=25,
    REL=35, PRO=20, DEB=30, AI=20, MOD=20, HIS=15
)
def normalized(title):
    title = title.casefold().replace("ي", "ی").replace("ك", "ک")
    return "".join(char for char in unicodedata.normalize("NFKC", title) if char.isalnum())
for field in ("title_fa", "title_en"):
    assert len({normalized(row[field]) for row in plan}) == 520
visited = set()
def visit(key, ancestors=()):
    assert key not in ancestors, ancestors + (key,)
    if key in visited:
        return
    for prerequisite in by_key[key]["prerequisites"].split(","):
        if prerequisite != "-":
            visit(prerequisite, ancestors + (key,))
    visited.add(key)
for key in by_key:
    visit(key)
content = Path("academies/logos/content")
published = {
    re.search(r"^id: (\S+)$", text, re.M)[1]
    for path in (content / "concepts").glob("*.md")
    if "\nstatus: published\n" in (text := path.read_text())
}
mapped = [row["runtime_id"] for row in plan if row["runtime_id"] != "-"]
assert published == set(mapped) and len(mapped) == len(published)
cards = json.loads((content / "flashcards.json").read_text())
count = Counter(cid for card in cards if card["status"] == "published" for cid in card["conceptIds"])
assert all(count[cid] >= 3 for cid in published)
for cid in published:
    attached = [card for card in cards if card["status"] == "published" and cid in card["conceptIds"]]
    assert len({card["kind"] for card in attached}) >= 3, cid
    assert len({normalized(card["prompt"]) for card in attached}) == len(attached), cid
exercises = json.loads((content / "exercises.json").read_text())
practice_concepts = {
    cid for item in exercises if item["status"] == "published" and not item.get("holdout")
    for cid in item["conceptIds"]
}
assert published <= practice_concepts, published - practice_concepts
for row in plan:
    if row["status"] == "slice-published":
        path = next(p for p in (content / "concepts").glob("*.md")
                    if f'id: {row["runtime_id"]}\n' in p.read_text())
        for field in ("priority", "difficulty"):
            assert re.search(rf"^{field}: (.*)$", path.read_text(), re.M)[1] == row[field]
paths = subprocess.check_output(
    ["git", "ls-tree", "-r", "--name-only", "HEAD", str(content)], text=True
).splitlines()
stable = 0
for name in paths:
    prior = subprocess.check_output(["git", "show", f"HEAD:{name}"], text=True)
    current = Path(name).read_text()
    if name.endswith(".md"):
        for field in ("id", "slug"):
            pat = rf"^{field}: .*$"
            assert re.search(pat, prior, re.M)[0] == re.search(pat, current, re.M)[0], name
        stable += 1
    elif name.endswith(".json"):
        by_id = {entry["id"]: entry for entry in json.loads(current)}
        for entry in json.loads(prior):
            fields = ("kind", "prompt", "conceptIds") if name.endswith("/flashcards.json") else ()
            for field in fields + (("slug",) if "slug" in entry else ()):
                assert by_id[entry["id"]][field] == entry[field], entry["id"]
            assert entry["id"] in by_id, entry["id"]
            stable += 1
print(len(plan), "planned;", len(published), "mapped and published;", stable, "original identities")
PY
```
