# Plan 003: Enforce published-only references and skill/category invariants in content validation

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan in
> `plans/README.md` unless a reviewer dispatched you and told you they maintain
> the index.
>
> **Drift check (run first)**:
>
> ```sh
> grep -n "for (const concept of academy.concepts)" src/engine/content/validate.ts
> grep -n "for (const card of academy.cards)" src/engine/content/validate.ts
> grep -n "for (const category of academy.categories)" src/engine/content/validate.ts
> grep -n "function checkRefs" src/engine/content/validate.ts
> grep -n "for (const skill of academy.skills)" src/engine/content/validate.ts
> ```
>
> Expected: the first four match; the **fifth has no match** (that is the gap
> this plan closes). If the first four do not match the excerpts below, STOP.
>
> **Git note**: HEAD `fcdbcf9` predates the Athena tree; all source files are
> untracked. Do not run `git clean`, `git checkout -- .`, or `git stash`.

## Status

- **Priority**: P2
- **Effort**: S/M
- **Risk**: LOW
- **Depends on**: none
- **Category**: content contract / build gate
- **Planned at**: commit `fcdbcf9`, 2026-12-01, working tree (untracked)
- **Issue**: not published

## Why this matters

`pnpm content:validate` is the build gate that is supposed to make invalid
content impossible to ship (`AGENTS.md`: only published content enters the
public output; `docs/ARCHITECTURE.md:89` lists "published-only references" as
one of the checks). In reality only two entity types enforce it: flashcards
and learning paths. A published exercise, scenario, comparison, playbook,
challenge, or skill can reference a draft concept (or a missing skill) and the
validator stays green. The build then filters the draft row out of
`loadAcademyContent`, which produces two concrete defects:

- a published concept whose category is still draft disappears from the
  library while still counting in the header (the library groups concepts
  under published categories only);
- a published exercise whose skill is draft prints the raw skill ID in the
  practice UI instead of a title.

The same gap lets a published concept point at a draft evidence entry, which
silently removes its sources. Skills are never validated at all, and duplicate
category `order` values are accepted even though the architecture doc says
slug/order are unique.

This plan adds one status-aware reference check, applies it to every entity
type, validates skills and category order, and proves it with the existing
negative fixture. The real Logos content is all published and passes today; the
new checks are exercised by `tests/fixtures/invalid-content/`.

## Current state

- `src/engine/content/validate.ts` — the validator. It builds maps that include
  draft rows (lines 365–370):

  ```ts
  const categoryById = new Map(academy.categories.map((item) => [item.data.id, item]));
  const skillById = new Map(academy.skills.map((item) => [item.data.id, item]));
  const conceptById = new Map(academy.concepts.map((item) => [item.data.id, item]));
  const sourceById = new Map(academy.evidence.map((item) => [item.data.id, item]));
  const exerciseById = new Map(academy.exercises.map((item) => [item.data.id, item]));
  const pathById = new Map(academy.paths.map((item) => [item.data.id, item]));
  ```

- The only publication-aware checks are ad hoc, for cards (lines 437–445) and
  paths (lines 521–529). Everything else calls `checkRefs`, which only checks
  existence (lines 654–666):

  ```ts
  function checkRefs<T>(
    file: string,
    ids: string[],
    known: Map<string, Loaded<T>>,
    label: string,
    errors: ValidationIssue[]
  ): void {
    for (const id of ids) {
      if (!known.has(id)) {
        errors.push({ file, message: `${label} ${id} در آکادمی وجود ندارد.` });
      }
    }
  }
  ```

- There is **no** loop over `academy.skills` in `validateAcademy`; skill
  `conceptIds` is therefore never checked. Category `order` is checked for
  integrality only (lines 411–415), not uniqueness.

- The negative fixture lives in `tests/fixtures/invalid-content/academies/broken/`.
  It already has one published concept, one published skill, a broken exercise,
  a broken path, and a missing source. `tests/integration/content-validation.test.ts`
  runs the real CLI against it and asserts on the combined output. Study those
  two files before editing.

- `src/engine/content/repository.ts:114-127` filters every collection to
  `status === 'published'`; `src/pages/[academy]/learn/index.astro:18-21`
  groups concepts only under published categories. That is why a published
  concept in a draft category becomes unreachable.

- Conventions: `ValidationIssue` is `{ file, message }`; messages are Persian;
  helpers take `errors` as the last argument; the validator is synchronous and
  pure apart from filesystem reads.

## Commands you will need

| Purpose            | Command                                                     | Expected on success                    |
| ------------------ | ----------------------------------------------------------- | -------------------------------------- |
| Content validation | `pnpm content:validate`                                     | exit 0                                 |
| Negative fixture   | `pnpm test -- tests/integration/content-validation.test.ts` | all pass                               |
| Full tests         | `pnpm test`                                                 | all pass                               |
| Typecheck          | `pnpm check`                                                | 0 errors                               |
| Lint               | `pnpm lint`                                                 | exit 0                                 |
| Format             | `pnpm format:check`                                         | exit 0; `pnpm format` once if it fails |
| Build              | `pnpm build`                                                | exit 0                                 |

`pnpm test -- <path>` passes the path through to Vitest; if your pnpm version
does not forward it, use `pnpm exec vitest run tests/integration/content-validation.test.ts`.

## Scope

**In scope**:

- `src/engine/content/validate.ts` — the new helper, per-entity checks, skills
  loop, and category-order uniqueness.
- `tests/fixtures/invalid-content/academies/broken/content/concepts/two.md` —
  create one draft concept.
- `tests/fixtures/invalid-content/academies/broken/content/exercises.json` —
  point the published exercise at the draft concept.
- `tests/fixtures/invalid-content/academies/broken/content/skills.json` —
  point the skill at a missing concept.
- `tests/fixtures/invalid-content/academies/broken/content/categories.json` —
  add a duplicate `order` value.
- `tests/integration/content-validation.test.ts` — assertions for the new
  messages.

**Out of scope**:

- `src/schemas/content.ts` — do not change schemas; this is a cross-reference
  rule, not a shape rule.
- All content under `academies/logos/` — the real library is valid. If the new
  checks fail on it, that is a STOP condition, not a reason to edit the
  lessons.
- `src/engine/content/repository.ts`, pages, and UI — do not filter drafts
  differently or add fallbacks.
- Do not convert existing warnings into errors (e.g. the "unpublished concept
  is not built" warning) or change the demo minimums.

## Git workflow

- Branch `advisor/003-content-publication-refs` if the operator instructs
  branching.
- Do not commit, push, or open a PR unless explicitly asked (`AGENTS.md`).
- If a commit is requested: `test: reject published content that references drafts`.

## Steps

### Step 1: Add the status-aware reference helper

Edit `src/engine/content/validate.ts`, immediately after `checkRefs` (around
line 666):

```ts
/**
 * A published entity may only point at published rows: the repository drops
 * drafts before rendering, so a published→draft reference silently removes
 * content or prints a raw id. Draft entities may reference anything.
 */
function checkPublishedRefs<T extends { status: string }>(
  file: string,
  ids: string[],
  known: Map<string, Loaded<T>>,
  label: string,
  ownerStatus: string,
  errors: ValidationIssue[]
): void {
  if (ownerStatus !== 'published') return;
  for (const id of ids) {
    const entity = known.get(id);
    if (entity && entity.data.status !== 'published') {
      errors.push({
        file,
        message: `${label} ${id} منتشر نشده است و نمی‌تواند از محتوای منتشرشده ارجاع بگیرد.`
      });
    }
  }
}
```

If the TypeScript compiler rejects `Map<string, Loaded<T>>` at a call site
because the entity type is wider than `{ status: string }`, keep the generic
and pass the same map; do not cast with `as any`. Report the compiler error
instead.

**Verify**:

```sh
pnpm check
```

Expected: exit 0 (the helper is unused at this point; that is fine).

### Step 2: Validate skills and category-order uniqueness

1. Inside `validateAcademy`, replace the existing category loop (lines 411–415)
   with one that also tracks order values:

   ```ts
   const categoryOrders = new Map<number, string>();
   for (const category of academy.categories) {
     if (!Number.isInteger(category.data.order)) {
       errors.push({ file: category.file, message: 'ترتیب دسته باید عدد صحیح باشد.' });
     }
     const previous = categoryOrders.get(category.data.order);
     if (previous) {
       errors.push({
         file: category.file,
         message: `ترتیب دسته ${category.data.order} تکراری است (قبلاً در ${previous}).`
       });
     } else {
       categoryOrders.set(category.data.order, category.file);
     }
   }
   ```

2. Add a skills loop before the concept loop (after the category loop):

   ```ts
   for (const skill of academy.skills) {
     checkRefs(skill.file, skill.data.conceptIds, conceptById, 'conceptId', errors);
     checkPublishedRefs(
       skill.file,
       skill.data.conceptIds,
       conceptById,
       'conceptId',
       skill.data.status,
       errors
     );
   }
   ```

**Verify**:

```sh
pnpm content:validate
```

Expected: exit 0. The real Logos content has all skills/concepts published and
category orders `1, 2, 3`, so no new error appears.

### Step 3: Apply the check to every published entity

Add the calls below next to the existing `checkRefs` calls. For cards and
paths, **delete the existing ad-hoc publication loops** and use the helper
instead. Keeping both would emit two errors for the same defect, and the
existing test does not assert those old messages, so replacement is safe.

- **Concept** (inside the concept loop):

  ```ts
  checkPublishedRefs(
    concept.file,
    concept.data.categoryId ? [concept.data.categoryId] : [],
    categoryById,
    'categoryId',
    concept.data.status,
    errors
  );
  checkPublishedRefs(
    concept.file,
    concept.data.sourceIds,
    sourceById,
    'sourceId',
    concept.data.status,
    errors
  );
  ```

- **Card**: call the helper for `conceptIds` and `sourceIds ?? []` with
  `card.data.status`. Replace the existing inner `for (const conceptId of …)`
  loop with the helper call.

- **Exercise** (inside the exercise loop):

  ```ts
  checkPublishedRefs(
    exercise.file,
    exercise.data.conceptIds,
    conceptById,
    'conceptId',
    exercise.data.status,
    errors
  );
  checkPublishedRefs(
    exercise.file,
    exercise.data.skillIds,
    skillById,
    'skillId',
    exercise.data.status,
    errors
  );
  checkPublishedRefs(
    exercise.file,
    exercise.data.sourceIds ?? [],
    sourceById,
    'sourceId',
    exercise.data.status,
    errors
  );
  ```

- **Scenario**: the same three calls with `scenario.file`,
  `scenario.data.conceptIds`, `scenario.data.skillIds`,
  `scenario.data.sourceIds`, `scenario.data.status`.

- **Comparison**: helper calls for `conceptIds`, `sourceIds`, and

  ```ts
  checkPublishedRefs(
    comparison.file,
    comparison.data.practiceExerciseId ? [comparison.data.practiceExerciseId] : [],
    exerciseById,
    'exerciseId',
    comparison.data.status,
    errors
  );
  ```

- **Path**: helper calls for `conceptIds` and
  `prerequisitePathIds ?? []`. Replace the existing published-concept loop
  with the helper.

- **Playbook**: helper calls for `relatedConceptIds`,
  `relatedExerciseIds ?? []`, and `sourceIds`.

- **Challenge**: helper call for `conceptIds`.

Keep every existing existence check (`checkRefs`) as well: an unknown id and a
draft id are different failures, and both messages are useful.

**Verify**:

```sh
pnpm content:validate
pnpm test
```

Expected: content validation exit 0; all current tests pass. If the real
content fails, see STOP conditions.

### Step 4: Extend the negative fixture

1. Create
   `tests/fixtures/invalid-content/academies/broken/content/concepts/two.md`:

   ```md
   ---
   id: broken.concept.two
   slug: two
   title: مفهوم پیش‌نویس
   categoryId: broken.category.one
   difficulty: beginner
   priority: essential
   estimatedMinutes: 3
   objectives:
     - هدف اول این مفهوم
     - هدف دوم این مفهوم
   sourceIds: []
   status: draft
   updatedAt: 2026-11-30
   ---

   متن کوتاه پیش‌نویس برای آزمون منفی.
   ```

2. In `tests/fixtures/invalid-content/academies/broken/content/exercises.json`,
   change the first exercise's `conceptIds` from
   `["broken.concept.one"]` to `["broken.concept.two"]`. Leave its
   `correctOptionId: "missing"` and the second malformed exercise untouched.

3. In `tests/fixtures/invalid-content/academies/broken/content/skills.json`,
   change `conceptIds` from `["broken.concept.one"]` to
   `["broken.concept.missing"]`.

4. In `tests/fixtures/invalid-content/academies/broken/content/categories.json`,
   add a second object with the same `order` as the first:

   ```json
   {
     "id": "broken.category.two",
     "slug": "two",
     "title": "دستهٔ دوم",
     "description": "دستهٔ دوم برای آزمون ترتیب تکراری ساخته شده است.",
     "order": 1,
     "status": "published"
   }
   ```

   Keep valid JSON (comma-separated array).

**Verify**:

```sh
pnpm content:validate --root tests/fixtures/invalid-content
```

Expected: non-zero exit. The output must contain the new messages
`منتشر نشده`, `broken.concept.missing`, and `ترتیب دسته` in addition to the
pre-existing schema/HTML errors.

### Step 5: Update the integration assertions

Edit `tests/integration/content-validation.test.ts`, in the negative-fixture
test. Keep every existing assertion and add:

```ts
expect(output).toContain('منتشر نشده');
expect(output).toContain('broken.concept.missing');
expect(output).toContain('ترتیب دسته');
```

Do not assert the full Persian sentence; the message includes ids and line
paths that may change.

**Verify**:

```sh
pnpm exec vitest run tests/integration/content-validation.test.ts
```

Expected: 2 passed.

### Step 6: Full gates

```sh
pnpm format:check
pnpm format        # only if needed
pnpm check
pnpm lint
pnpm test
pnpm content:validate
pnpm build
```

Expected: all exit 0. `pnpm build` validates content again and prints the
postbuild summary.

## Test plan

- **Negative fixture (new assertions)**: a published exercise referencing a
  draft concept → `منتشر نشده`; a published skill referencing a missing
  concept → `broken.concept.missing`; duplicate category order → `ترتیب دسته`.
- **Positive regression**: `pnpm content:validate` on the real repository must
  stay exit 0 (all 12 concepts, 4 skills, 3 categories, and every published
  reference are published).
- **Structural pattern**: keep using the real CLI through
  `tests/integration/content-validation.test.ts`; do not unit-test the helper
  in isolation. The point is that the command fails with actionable reasons.

## Done criteria

- [ ] `grep -n "for (const skill of academy.skills)" src/engine/content/validate.ts`
      returns exactly one match.
- [ ] `grep -n "checkPublishedRefs" src/engine/content/validate.ts` shows the
      helper definition plus calls for concepts, cards, skills, exercises,
      scenarios, comparisons, paths, playbooks, and challenges.
- [ ] `pnpm content:validate` exits 0 on the real repository.
- [ ] `pnpm content:validate --root tests/fixtures/invalid-content` exits
      non-zero and the output contains the three new messages.
- [ ] `pnpm test` exits 0.
- [ ] `pnpm check` exits 0 with 0 errors.
- [ ] `pnpm lint` and `pnpm format:check` exit 0.
- [ ] `pnpm build` exits 0.
- [ ] No files under `academies/logos/` are modified.

## STOP conditions

- The real Logos content fails a new check. Do not weaken the check or edit
  the lesson. Report the exact `file` and message: either the content or the
  documented contract is wrong, and that needs an owner decision.
- A new check needs entity fields that do not exist on the schema (e.g. a
  singular reference stored as an object). Stop and report; do not add
  structural casts.
- Extending the fixture breaks the existing assertions (`HTML خام`,
  `گزینهٔ صحیح`, `Invalid discriminator value`, `content/paths.json`). Report
  which assertion and why; do not delete existing assertions.
- `pnpm check` complains about the generic helper's map variance. Report the
  exact call site; do not silence it with `any`.
- The build fails because Astro's own collection schema rejects the draft
  fixture. The fixture is only read by the standalone validator, not by the
  Astro build; if that changed, stop.

## Maintenance notes

- Any new cross-reference field added to a content schema must decide its
  publication semantics. Default expectation in this repo: a published row may
  only reference published rows, and drafts may reference drafts.
- The negative fixture is deliberately one academy with one file per failure
  class. Add new failure classes there rather than creating new fixture trees.
- Reviewers should check that the helper never reports a draft owner
  referencing a draft target (valid authoring state) and that existence checks
  still fire for unknown ids before the publication check.
- Deferred: the validator does not check that every option has per-option
  feedback, nor that `correctOptionIds` has unique entries. Those are content
  quality nits, not publication leaks.
