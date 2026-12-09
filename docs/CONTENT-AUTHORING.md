# Content authoring

This document owns the authoring workflow, examples, and editorial rules. The machine contract is `src/schemas/content.ts`; the demo inventory and source audit are in [`CONTENT-INVENTORY.md`](CONTENT-INVENTORY.md). If a schema changes, update this guide in the same change.

## Principles

- Write for retrieval and action, not content consumption. A concept must help someone notice, explain, or do something specific.
- Distinguish **claim**, **interpretation**, **hypothetical example**, and **uncertainty**. Never present an example number as data.
- Sources must be real, reviewed, and linked. A file existing in the content tree is not evidence that a source is correct.
- No placeholders in published pages. No fabricated citations, DOIs, quotes, statistics, outcomes, or credentials.
- Financial, negotiation, health-adjacent, or performance claims must not promise income, results, or certainty, and must not replace professional advice.
- Persian must be native and readable: correct ZWNJ, no unnecessary English, no marketing tone, no emoji, no lorem/TODO.
- English technical terms are allowed when they add precision. Make them visually/linguistically distinguishable in the UI through `titleEn` or inline backticks; do not apply Persian letter-spacing.
- Use the provided real sources. You may add a source only after verifying its title, author/org, year, URL/DOI, and the specific claim it can plausibly support.

## Where content lives

```text
academies/<slug>/
  config.ts
  assets/<mark>.svg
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

Every entity belongs to exactly one academy. IDs are namespaced with the academy id. Slugs are stable, lowercase Latin, URL-safe, and are used in routes. Titles and display names may change without breaking progress because persistence uses IDs, not slugs.

Markdown collections are discovered recursively, matching Astro's `**/*.md` loaders. A file nested in a subdirectory is validated with the same frontmatter, body, reference and publication rules as a flat one; it must not rely on a layout the build does not enforce. Academy marks (`assets/<logo>.svg`) may contain only simple static vector elements (`svg`, `g`, `path`, `circle`, `rect`, `line`, `polyline`, `polygon`, gradients, title/desc) and presentation attributes. Scripts, event handlers, `style`, `foreignObject`, external `use`/`href` references and similar markup fail content validation and the build.

## Status lifecycle

`draft` → `reviewed` → `published`.

Only `published` content is included in public pages, catalogs, review/practice endpoints, search, and offline manifests. Published content may only reference other published content. Drafts are not publicly reachable. Do not set a full academy to `public` until its inventory, sources, and editorial checks meet the targets.

## ID and slug strategy

- ID: `academy.entity.local-name`, e.g. `logos.logic.straw-man` or `midas.negotiation.batna`.
- IDs are globally unique across all academies and entity types.
- Slugs are unique within the route group (concept/evidence/playbook/scenario/comparison/path/category).
- Card and exercise option IDs are stable. Do not reuse a semantically changed card/exercise ID; create a new one so review history does not drift.
- If a slug must change, keep the content ID stable and add a route redirect/migration decision before publishing.

## Categories (`categories.json`)

```json
[
  {
    "id": "logos.logic",
    "slug": "logic",
    "title": "ساختار استدلال",
    "description": "ابزارهایی برای جدا کردن مقدمه، نتیجه و فرض‌های پنهان.",
    "order": 1,
    "status": "published"
  }
]
```

`order` controls navigation and library grouping. Avoid empty categories in public builds.

## Skills (`skills.json`)

```json
[
  {
    "id": "logos.skill.analysis",
    "title": "تحلیل استدلال",
    "description": "توانایی بازسازی و ارزیابی ساختار یک استدلال.",
    "conceptIds": ["logos.logic.argument"],
    "status": "published"
  }
]
```

Skills connect exercises to the progress breakdown. Exercise `skillIds` must reference existing skills; a skill must reference at least one concept.

## Concepts (`concepts/*.md`)

Frontmatter:

```yaml
---
id: logos.logic.straw-man
slug: straw-man
title: مغالطهٔ مرد پوشالی
titleEn: Straw Man Fallacy
categoryId: logos.logic
difficulty: beginner
priority: essential
estimatedMinutes: 4
objectives:
  - نسخهٔ تحریف‌شده را از نقد جدی تشخیص بدهی
  - پاسخ سازنده به تحریف را صورت‌بندی کنی
sourceIds:
  - logos.source.sep-fallacies
status: published
updatedAt: 2026-11-30
---
```

Body requirements for public concepts:

- 1,200+ characters (the demo concepts are roughly 400–650 Persian words; target a 2–5 minute read).
- Required sections: definition, why it matters, example, practical use, common error, deeper layer. Use `##` headings; the validator checks key section words.
- At least one concrete example or hypothetical clearly framed as hypothetical.
- At least one blockquote and one list in most concepts.
- No raw executable HTML (`<script>`, event handlers, `javascript:`). Markdown formatting and code fences are fine. The rule applies to nested Markdown as well.
- Sources must be listed in `sourceIds` for published concepts. Empty source lists are allowed only for drafts; the schema enforces publication.

## Flashcards (`flashcards.json`)

```json
[
  {
    "id": "logos.card.straw-man-01",
    "conceptIds": ["logos.logic.straw-man"],
    "kind": "discrimination",
    "prompt": "کدام رفتار به مرد پوشالی نزدیک‌تر است؟",
    "answer": "بازسازی نسخهٔ ضعیف‌تر و سپس نقد آن، بدون پرسیدن اینکه طرف مقابل همان را گفته است.",
    "explanation": "پرسش برای رفع ابهام با تحریف و انتساب آن یکی نیست.",
    "status": "published"
  }
]
```

Kinds: `definition`, `reverse`, `discrimination`, `application`, `production`. Cards are reviewed through FSRS; the answer must be self-assessable after reveal and should not be a one-word trivia lookup. The demo requires 3 cards per concept and coverage of all kinds in each public academy.

## Exercises (`exercises.json`)

The schema is a discriminated union on `type`. Common fields include `id`, `conceptIds`, `skillIds`, `difficulty`, `status`, optional `holdout`, optional `sourceIds`, optional `estimatedMinutes`.

Supported renderers and required data:

| Type                  | Contract                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------- |
| `single-choice`       | `prompt`, options with stable ids, `correctOptionId`, `explanation`, optional per-option feedback |
| `multiple-choice`     | options, `correctOptionIds` (2+), explanation, optional feedback                                  |
| `free-response`       | `prompt`, sample answer, rubric criteria; no auto-grading                                         |
| `comparison`          | buckets + items with a `bucketId` and per-item feedback                                           |
| `worked-example`      | worked problem + steps, then a follow-up objective item                                           |
| `scenario`            | context, free-text prompt, sample answer, constraints, alternatives, rubric                       |
| `multi-step-scenario` | context + 3–5 ordered objective steps with feedback + reflection prompt                           |
| `reflection`          | prompt, guide questions, checklist; stored, not scored                                            |

Objective item rules:

- Options need stable ids, and the correct id(s) must exist. `shuffleOptions` is deterministic and only changes display order; correctness is by id.
- Explain why the wrong options are plausible. Do not rely on “all of the above” or tricks.
- The attempt is recorded only after successful commit; feedback is then revealed. For free text, the written answer is committed before the sample/rubric; self-rating is a separate idempotent update.
- The public demo requires at least 16 regular exercises covering all eight renderers, 6 unseen holdout items, and no holdout references outside the assessment bank. A holdout may be objective or a free-response item with an explicit rubric; objective holdout accuracy is reported separately from rubric self-assessment.

Example objective item:

```json
{
  "id": "midas.exercise.objection-01",
  "type": "single-choice",
  "conceptIds": ["midas.negotiation.objection"],
  "skillIds": ["midas.skill.negotiation"],
  "difficulty": "intermediate",
  "status": "published",
  "holdout": false,
  "prompt": "مشتری می‌گوید قیمت بالاست. اولین پاسخ حرفه‌ای کدام است؟",
  "options": [
    { "id": "discount", "text": "فوراً تخفیف بده." },
    { "id": "discover", "text": "بپرس «بالا» نسبت به چه گزینه‌ای و چه ارزشی مطرح است." },
    { "id": "defend", "text": "فقط بگو کیفیت ما بالاتر است." }
  ],
  "correctOptionId": "discover",
  "explanation": "بدون کشف معیار مقایسه، تخفیف یا دفاع زودهنگام ممکن است ارزش را بی‌دلیل واگذار کند.",
  "optionFeedback": {
    "discount": "تخفیف بدون کشف ارزش، ممکن است قیمت را بدون حفظ رابطه یا دامنه توجیه کند.",
    "defend": "دفاع کلی بدون شنیدن معیار مشتری معمولاً اعتراض را حل نمی‌کند."
  }
}
```

## Scenarios (`scenarios.json`)

A scenario page is an interactive multi-step narrative. It has 3–5 steps; each step has a stable id, title, prompt, 2–4 options, exactly one correct option id, explanatory feedback, and optional alternative angle. The final reflection has a prompt and checklist. Scenario steps are objective; final reflection is stored as a note if written.

Keep the situation realistic and bounded. Do not claim dynamic/automatic evaluation of free text. Avoid sensitive personal data or guaranteed outcomes. Each public academy has 3 scenario pages, and scenario-type items also appear in the separate 16-exercise bank so the renderer is covered in daily practice.

## Comparisons (`comparisons.json`)

```json
{
  "id": "logos.compare.straw-vs-steel",
  "slug": "straw-vs-steel",
  "title": "مرد پوشالی در برابر استیل‌من",
  "description": "دو روش متفاوت بازسازی دیدگاه مقابل.",
  "conceptIds": ["logos.logic.straw-man", "logos.logic.steelman"],
  "dimensions": [
    {
      "id": "goal",
      "label": "هدف بازسازی",
      "cells": {
        "logos.logic.straw-man": "آسان‌کردن رد دیدگاه",
        "logos.logic.steelman": "فهم قوی‌ترین نسخه"
      }
    }
  ],
  "caveats": ["هر نقدی که نسخهٔ مقابل را نمی‌شناسد، ممکن است به هدف نزند."],
  "practiceExerciseId": "logos.exercise.discrimination-01",
  "sourceIds": ["logos.source.sep-fallacies"],
  "status": "published"
}
```

Exactly two concepts. Each dimension must include a non-empty cell for both concept ids. The comparison page renders a horizontally scrollable, keyboard-focusable table with a visible narrow-screen hint and a related distinction exercise. Mobile must not force the page itself to overflow.

## Learning paths (`paths.json`)

```json
{
  "id": "logos.path.reasoning",
  "slug": "reasoning",
  "title": "تفکر نقاد در عمل",
  "description": "مسیری برای خواندن، سنجش و بازسازی استدلال.",
  "objectives": ["ساختار استدلال را ببینی", "شواهد را بسنجی"],
  "conceptIds": ["logos.logic.argument", "logos.logic.burden"],
  "prerequisitePathIds": [],
  "estimatedMinutes": 90,
  "status": "published"
}
```

Paths use real ordered concepts and may list up to 120 concepts; the path page renders long paths as a linear list. Completion is calculated from reviewed cards for those concepts, not page visits. A prerequisite is a recommendation, not a lock. The featured path in config must exist and be published in public builds.

## Evidence (`evidence/*.md`)

Frontmatter:

```yaml
---
id: logos.source.tversky-kahneman-1974
slug: tversky-kahneman-1974
title: Judgment under Uncertainty
titleEn: Heuristics and Biases
authors:
  - Amos Tversky
  - Daniel Kahneman
year: 1974
type: journal-article
url: https://doi.org/10.1126/science.185.4157.1124
doi: 10.1126/science.185.4157.1124
claim: یک منبع کلاسیک برای شناخت سوگیری‌های اکتشافی در قضاوت تحت عدم‌قطعیت.
limitations: یافته‌های دههٔ ۱۹۷۰ زمینه و روش خود را دارند و نباید به هر تصمیم فردی تعمیم داده شوند.
checkedAt: 2026-11-30
status: published
---
```

Rules:

- Verify the source before writing `checkedAt`; a 403 from a publisher bot is not proof of a fake DOI. Use Crossref/DOI resolution or the publisher's canonical page. Record access limitations honestly.
- `claim` is the precise claim the source can support; `limitations` is mandatory and specific.
- Body: at least 300 Persian characters (the validator enforces this); explain what the source is useful for, its scope, and limits, without copying long passages.
- External sources may not be offline. Internal summaries are the offline reading surface.

## Playbooks (`playbooks/*.md`)

Frontmatter: id, slug, title, summary, `useWhen[]`, `avoidWhen[]`, `relatedConceptIds[]`, optional `relatedExerciseIds[]`, `sourceIds[]`, status. Body has practical sections (when, steps, example, limits) and is at least 500 Persian characters (validator-enforced). Tactics are not advice for every context; include trade-offs and a related exercise where possible.

## Challenges (`challenges.json`)

```json
{
  "id": "logos.challenge.explain-friend",
  "slug": "explain-to-friend",
  "title": "توضیح یک استدلال برای یک دوست",
  "description": "یک استدلال از یک متن یا گفت‌وگو را با اجازهٔ طرف مقابل بازسازی کن.",
  "instructions": ["یک نمونه انتخاب کن.", "با اجازهٔ طرف مقابل خلاصه کن."],
  "successCriteria": ["نسخهٔ بازسازی‌شده با متن اصلی مقایسه شد.", "تحریف‌ها یادداشت شد."],
  "estimatedMinutes": 20,
  "reflectionPrompts": ["کجا تحریف کردم؟", "چه چیزی را تغییر می‌دهم؟"],
  "conceptIds": ["logos.logic.straw-man"],
  "consentNote": "بدون اجازه و بدون ضبط صدا؛ داده‌ای از طرف مقابل ذخیره نکن.",
  "status": "published"
}
```

Challenges must be real actions, bounded in scope/time, with explicit success criteria and reflection prompts. No points, punishment, sharing, recording, or data intake about another person. The app stores only the local status/reflection.

## Dossiers (`dossiers.json`)

A dossier records one recurring disagreement without pretending that all sides have equal evidential weight. `question` is neutral; `definitions` fix the terms; `sharedPremises` state what does not need re-litigating; `positions` carry the strongest case for each side plus the direct replies; `distinctions` separates factual, value and forecast disputes; `evidenceIds` link published evidence entries; `cruxes` name what remains unresolved; `shortResponse` and `longResponse` answer in 30 seconds and 2 minutes; `discussionQuestions` keep 2–3 respectful prompts.

```json
{
  "id": "logos.dossier.aid-obligations",
  "slug": "aid-obligations",
  "title": "مرزهای وظیفهٔ کمک به غریبه‌ها",
  "question": "آیا توانگران وظیفهٔ اخلاقی دارند بخشی از درآمدشان را به کاهش فقر جهانی اختصاص دهند؟",
  "summary": "خلاصه‌ای از اختلاف، ارزش‌های رقیب و چیزی که به شواهد وابسته است.",
  "conceptIds": ["logos.ethics.duty-to-aid-strangers"],
  "definitions": [{ "term": "وظیفهٔ مثبت", "definition": "وظیفه‌ای که مستلزم کمک به دیگری است." }],
  "sharedPremises": ["کمک به غریبهٔ دور بی‌معنا نیست."],
  "positions": [
    {
      "label": "وظیفهٔ مثبت قوی",
      "strongestArgument": "فاصله و ملیت، وزن اخلاقی کمک را از بین نمی‌برند.",
      "replies": ["منتقد می‌گوید این معیار بیش از حد سختگیرانه است."]
    }
  ],
  "distinctions": {
    "fact": ["اثربخشی مداخله‌ها متفاوت است."],
    "value": ["آیا تعهدهای ویژه وزن مستقل دارند؟"],
    "forecast": ["اثر کمک به ظرفیت نهادها وابسته است."]
  },
  "evidenceIds": ["logos.source.singer-famine-morality"],
  "cruxes": ["حد فداکاری قابل مطالبه چیست؟"],
  "shortResponse": "پاسخ کوتاه و بی‌طرفانه به اختلاف.",
  "longResponse": "بازسازی مواضع، شواهد و نقاطی که تصمیم را معلق می‌کنند.",
  "discussionQuestions": ["چه چیزی نظر تو را تغییر می‌دهد؟"],
  "status": "published"
}
```

Rules:

- `id` is `logos.dossier.<slug>`; symbols are `logos.dossier.…`. Slugs are unique and URL-safe.
- 2–3 positions, each with at least one reply; definitions must be non-empty and terms unique.
- `conceptIds` and `evidenceIds` must reference published content. A published dossier may not point at drafts.
- Separate fact, value and forecast claims. Do not manufacture balance: the strongest case can be stronger on one side, and the dossier must say so when evidence is unequal.
- Every dossier needs at least two cruxes and 2–3 discussion questions. The public validator enforces a minimum of 30 published dossiers.

## Content inventory targets (v1 public academies)

| Entity                    | Minimum per public academy |
| ------------------------- | -------------------------: |
| Categories                |                          3 |
| Concepts                  |                         12 |
| Flashcards                |                         36 |
| Regular exercises         |                         16 |
| Multi-step scenario pages |                          3 |
| Learning paths            |                          2 |
| Evidence entries          |                          4 |
| Comparisons               |                          2 |
| Playbooks                 |                          4 |
| Challenges                |                          3 |
| Debate dossiers           |                         30 |
| Holdout assessment items  |                          6 |

The validator enforces these on `release: 'public'`. Optional-collection minima apply only when the corresponding feature flag is on; universal collections (categories, concepts, flashcards, exercises, paths) remain required. Distinct items only. All renderers and flashcard kinds must appear in the public bank.

## Adding an academy

1. Scaffold:

   ```sh
   pnpm academy:new studio --name "Studio" --title "هنر ساخت"
   ```

   This creates a QA/draft academy with a valid config, one category/skill/concept/card/exercise/path, empty optional collections, and an SVG mark. It refuses to overwrite an existing directory.

2. Replace draft content with real material and real sources. Add `evidence/*.md` and turn on optional feature flags as they become ready.
3. Run `pnpm content:validate -- --academy studio` (or `pnpm content:validate` for all academies).
4. Build QA with `pnpm build:qa` and inspect `/studio/` routes, theme, search, and review.
5. Set `release: 'public'` and publish content only when the editorial and source audit pass. Public builds must contain only approved demo academies.

The engine discovers `academies/*/config.ts` automatically; no route or registry code change is required. `academies/qa-fixture/` is the checked-in synthetic QA academy: it is built only with `PUBLIC_INCLUDE_FIXTURE=true`, covers discovery/routes/catalog/data/offline-manifest behavior, and is asserted absent from the public artifact by `scripts/verify-public-build.mjs`.

## Validation and negative fixtures

`pnpm content:validate` fails with file paths and reasons for:

- schema/JSON/YAML errors, duplicate ids/slugs, namespace errors;
- missing category/skill/concept/source/exercise references;
- correct option ids absent, invalid comparison buckets/cells, invalid scenario steps;
- published paths/cards referencing drafts;
- raw executable HTML, TODO/placeholders, short bodies, missing sections, future source dates, including nested Markdown;
- unsafe academy-mark SVG elements or attributes;
- feature-flag/content contradictions;
- missing demo minimums for enabled features, renderer/kind coverage, missing featured path, comparisons without a distinction exercise;
- holdout content leaking into regular references.

Negative fixtures and tests live under `tests/fixtures/invalid-content/` and `tests/integration/content-validation.test.ts`. Run them with `pnpm test`.

## Editorial process

1. Draft using draft status.
2. Verify each source and write `checkedAt`; separate source claims from your interpretation.
3. Independent content review (fresh-context agent or human) checks Persian quality, factual support, example honesty, and absence of placeholders.
4. Publish and run `pnpm content:validate`, `pnpm build`, and the QA inventory.
5. Record any residual editorial limitation in the verification document rather than silently accepting it.
