# Plan 005: Make Today's reflection step a working, persisted reflection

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
> grep -n "cta: 'ثبت بازنگری'" 'src/pages/[academy]/index.astro'
> grep -n "href: academyUrl(academy.slug, 'progress')" 'src/pages/[academy]/index.astro'
> grep -n "aria-labelledby=\"notes-title\"" src/islands/ProgressDashboard.tsx
> grep -n "export default function ProgressDashboard" src/islands/ProgressDashboard.tsx
> grep -n "test('the root opens the only academy" tests/e2e/journey.spec.ts
> ```
>
> Expected: all match. If the Today plan array or the notes section no longer
> looks like the excerpts below, STOP.
>
> **Git note**: HEAD `fcdbcf9` predates the Athena tree; all source files are
> untracked. Do not run `git clean`, `git checkout -- .`, or `git stash`.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: MED
- **Depends on**: none
- **Category**: UX / dead control
- **Planned at**: commit `fcdbcf9`, 2026-12-01, working tree (untracked)
- **Issue**: not published

## Why this matters

Today's four-step plan is the product's daily ritual. Its fourth step says
"یک جمله بنویس: دفعهٔ بعد چه کاری را متفاوت انجام می‌دهم؟" and its CTA is
"ثبت بازنگری", but it links to `/<academy>/progress/`, a read-only dashboard.
There is no composer anywhere on that page; the only way to write a reflection
is to navigate to a concept (a note) or to an exercise that happens to end with
a reflection textarea. A core daily action therefore cannot be completed, which
directly violates the project's "no dead controls" quality bar
(`docs/QUALITY.md`, definition of done #1).

This plan adds a small, persisted reflection composer to the Notes section of
the progress page, points the Today step at it, and respects the academy's
`journal` feature flag (the same flag that gates concept notes today). It
reuses the existing `notes` table, `NoteKind: 'reflection'`, and `saveNote`
domain function — no schema or storage migration.

## Current state

- `src/pages/[academy]/index.astro:20-65` — the Today plan array. The
  reflection entry is unconditional and points at the dashboard:

  ```ts
  // src/pages/[academy]/index.astro:57
  {
    key: 'reflection',
    label: 'بازنگری',
    minutes: academy.learning.reflectionMinutes,
    text: 'یک جمله بنویس: دفعهٔ بعد چه کاری را متفاوت انجام می‌دهم؟',
    href: academyUrl(academy.slug, 'progress'),
    cta: 'ثبت بازنگری'
  }
  ```

  The array is rendered as a list of links at lines 100-117; the whole row is
  the anchor, so a query string on `href` works without changing markup.

- `src/islands/ProgressDashboard.tsx` — the progress island. It already loads
  every note (`getNotes`) and renders them (lines 414-446):

  ```tsx
  // src/islands/ProgressDashboard.tsx:425
  <section class="progress-section" aria-labelledby="notes-title">
    <div class="section-label">
      <h2 id="notes-title">یادداشت‌ها</h2>
      <span class="section-count">{fa(notes.length)} مورد</span>
    </div>
    {notes.length === 0 ? (
      <p class="progress-muted">
        هنوز یادداشتی ذخیره نکرده‌ای. در صفحهٔ هر مفهوم می‌توانی یکی بنویسی.
      </p>
    ) : (
      <ul class="note-list">
        {notes.slice(0, 6).map((note) => (
          <li>
            <div class="note-copy">
              <p>{note.text}</p>
              <span>{formatDateTime(note.updatedAt)}</span>
            </div>
            <button
              type="button"
              class="icon-btn note-delete"
              aria-label="حذف یادداشت"
              onClick={() => removeNote(note.noteId)}
            >
              <Icon name="trash" size={15} />
            </button>
          </li>
        ))}
      </ul>
    )}
  </section>
  ```

  Imports at lines 1-22 include `deleteNote`, `getNotes`, and
  `storageErrorMessage`. `NoteRecord` is imported from
  `../engine/storage/db`. The island has no textarea or `useRef` yet.

- `src/engine/storage/repository.ts:317-343` — `saveNote` is the storage
  boundary. It trims, rejects empty text, caps at 12,000 characters, uses
  `newRecordId('note')`, and accepts `contentId: null`:

  ```ts
  export async function saveNote(input: {
    noteId?: string;
    academyId: string;
    contentId: string | null;
    kind: NoteKind;
    text: string;
    now?: number;
  }): Promise<NoteRecord>;
  ```

  `NoteKind` already includes `'reflection'` (`src/engine/storage/db.ts:22`).
  The multi-step practice exercise already saves reflections with
  `contentId: exercise.id` (`src/islands/PracticeRunner.tsx:1404-1418`), so the
  storage shape is proven; this plan uses `contentId: null` for a session-level
  reflection.

- `src/islands/StudyTools.tsx:150-225` — the existing note composer pattern:
  label, `.textarea`, primary save button, a status line with `role="status"`.
  Match that structure and class vocabulary.

- `academies/logos/config.ts:32` sets `journal: true`. The `journal` flag
  currently gates StudyTools notes (`src/pages/[academy]/learn/concept/[slug].astro:110`).
  A reflection composer should obey the same flag so an academy that disables
  journaling does not get a second write surface.

- Conventions: Persian labels and status copy; `aria-live`/`role="status"` for
  async feedback; `.btn`, `.textarea`, `.progress-muted`, `--text-*` tokens;
  islands are server-rendered, so a query-string focus effect must run after
  the island's `loading` state flips (the composer does not exist in the
  initial loading markup).

## Commands you will need

| Purpose       | Command                                               | Expected on success |
| ------------- | ----------------------------------------------------- | ------------------- |
| Typecheck     | `pnpm check`                                          | 0 errors            |
| Full tests    | `pnpm test`                                           | all pass            |
| Journey E2E   | `pnpm exec playwright test tests/e2e/journey.spec.ts` | all pass            |
| Lint / format | `pnpm lint`, `pnpm format:check`                      | exit 0              |
| Build         | `pnpm build`                                          | exit 0              |

The Playwright run builds and serves the QA site automatically (base
`/athena/`, Chrome channel unless `CI` is set). It takes 1–3 minutes.

## Scope

**In scope**:

- `src/pages/[academy]/index.astro` — point the reflection step at the
  composer and hide the step when `journal` is false.
- `src/islands/ProgressDashboard.tsx` — add the composer, save handler, focus
  effect, note-kind label, and the `journalEnabled` prop.
- `src/pages/[academy]/progress/index.astro` — pass `journalEnabled`.
- `src/styles/progress.css` — styles for the composer/status/label.
- `tests/e2e/journey.spec.ts` — one new test for the Today→reflection flow.

**Out of scope**:

- `src/engine/storage/*`, `src/schemas/*` — no new note kind, table, or backup
  change. `'reflection'` and `contentId: null` already exist and round-trip.
- `src/islands/StudyTools.tsx`, `PracticeRunner.tsx`, `ScenarioRunner.tsx` —
  do not change concept/exercise reflection behavior.
- Do not add a new route, a modal/dialog, or a rich-text editor.
- Do not change the Notes delete behavior or the notes sort order.
- Do not change Today's other three steps or their copy.

## Git workflow

- Branch `advisor/005-today-reflection` if the operator instructs branching.
- Do not commit, push, or open a PR unless explicitly asked (`AGENTS.md`).
- If a commit is requested: `fix: make the Today reflection step persist`.

## Steps

### Step 1: Point the Today step at the composer

Edit `src/pages/[academy]/index.astro`.

1. Change the reflection entry's `href` to:

   ```ts
   href: `${academyUrl(academy.slug, 'progress')}?reflect=1`,
   ```

2. Make the step conditional on the journal flag. Wrap the object in a spread
   so the array type stays uniform:

   ```ts
   const plan = [
     // review, lesson, practice entries unchanged
     ...(academy.features.journal
       ? [
           {
             key: 'reflection',
             label: 'بازنگری',
             minutes: academy.learning.reflectionMinutes,
             text: 'یک جمله بنویس: دفعهٔ بعد چه کاری را متفاوت انجام می‌دهم؟',
             href: `${academyUrl(academy.slug, 'progress')}?reflect=1`,
             cta: 'ثبت بازنگری'
           }
         ]
       : [])
   ];
   ```

   Keep the existing indentation/style of the file; `pnpm format` will settle
   it. Do not remove the reflection step for Logos (`journal: true`).

**Verify**:

```sh
pnpm check
grep -n "reflect=1" 'src/pages/[academy]/index.astro'
```

Expected: check exits 0; one match.

### Step 2: Pass the journal flag to the dashboard

Edit `src/pages/[academy]/progress/index.astro`:

```astro
<ProgressDashboard
  client:load
  academyId={academy.id}
  academySlug={academy.slug}
  journalEnabled={academy.features.journal}
/>
```

Edit the `Props` interface in `src/islands/ProgressDashboard.tsx`:

```ts
interface Props {
  academyId: string;
  academySlug: string;
  journalEnabled: boolean;
}
```

and the component signature:

```ts
export default function ProgressDashboard({ academyId, academySlug, journalEnabled }: Props) {
```

No other mount site exists (`grep -rn "ProgressDashboard" src` should show only
the progress page and the island file).

**Verify**:

```sh
pnpm check
```

Expected: exit 0.

### Step 3: Add the composer state and save handler

Edit `src/islands/ProgressDashboard.tsx`.

1. Imports:

   ```ts
   import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
   // ...
   import {
     deleteNote,
     getAttempts,
     getBookmarks,
     getNotes,
     getReviewEvents,
     getReviewStates,
     saveNote
   } from '../engine/storage/repository';
   ```

   (`useRef` and `saveNote` are the only additions.)

2. State, next to `notes`:

   ```ts
   const [reflection, setReflection] = useState('');
   const [reflectionStatus, setReflectionStatus] = useState('');
   const [reflectionError, setReflectionError] = useState('');
   const [reflectionBusy, setReflectionBusy] = useState(false);
   const reflectionRef = useRef<HTMLTextAreaElement | null>(null);
   ```

3. Focus effect, after the data-loading effect:

   ```ts
   useEffect(() => {
     if (loading) return;
     if (!new URLSearchParams(window.location.search).has('reflect')) return;
     const field = reflectionRef.current;
     if (!field) return;
     field.scrollIntoView({ block: 'center' });
     field.focus({ preventScroll: true });
   }, [loading]);
   ```

   Do not use smooth scrolling here; the design system's reduced-motion rule
   is easier to honor with no animation. The `loading` guard is required
   because the island's first render is the loading state.

4. Save handler, next to `removeNote`:

   ```ts
   async function saveReflection() {
     if (reflectionBusy) return;
     const text = reflection.trim();
     if (!text) {
       setReflectionError('بازنگری خالی را نمی‌شود ذخیره کرد.');
       return;
     }
     setReflectionBusy(true);
     setReflectionError('');
     setReflectionStatus('');
     try {
       const note = await saveNote({
         academyId,
         contentId: null,
         kind: 'reflection',
         text
       });
       setNotes((current) => [note, ...current]);
       setReflection('');
       setReflectionStatus('بازنگری ذخیره شد.');
       reflectionRef.current?.focus();
     } catch (cause) {
       setReflectionError(storageErrorMessage(cause));
     } finally {
       setReflectionBusy(false);
     }
   }
   ```

   `storageErrorMessage` and `NoteRecord` are already imported. Do not add a
   `setTimeout` to clear the status; the always-mounted live region in Step 4
   is the feedback.

**Verify**:

```sh
pnpm check
```

Expected: exit 0.

### Step 4: Render the composer and label reflections

In the Notes section (around lines 425-446), insert the composer **before**
the `{notes.length === 0 ? ...}` branch, inside the section:

```tsx
{
  journalEnabled && (
    <div class="reflection-composer" id="reflection">
      <label class="label" for="reflection-text">
        بازنگری امروز
      </label>
      <p class="progress-muted">یک جمله: دفعهٔ بعد چه کاری را متفاوت انجام می‌دهم؟</p>
      <textarea
        id="reflection-text"
        ref={reflectionRef}
        class="textarea"
        maxLength={8000}
        value={reflection}
        placeholder="مثلاً: این هفته تمرین را کوتاه‌تر و دقیق‌تر انجام می‌دهم."
        onInput={(event) => setReflection((event.target as HTMLTextAreaElement).value)}
      />
      <div class="reflection-actions">
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          disabled={reflectionBusy}
          onClick={() => void saveReflection()}
        >
          {reflectionBusy ? 'در حال ذخیره…' : 'ذخیرهٔ بازنگری'}
        </button>
      </div>
      <p class="reflection-status" role="status" aria-live="polite">
        {reflectionStatus}
      </p>
      {reflectionError && (
        <p class="form-error" role="alert">
          {reflectionError}
        </p>
      )}
    </div>
  );
}
```

Also update the empty-state copy to mention reflections:

```tsx
هنوز یادداشت یا بازنگری‌ای ذخیره نکرده‌ای. در صفحهٔ هر مفهوم می‌توانی یادداشت بنویسی یا از همین‌جا بازنگری ثبت کنی.
```

Finally, distinguish reflections in the list. Inside `.note-copy`, after the
timestamp span, add:

```tsx
{
  note.kind === 'reflection' && <span class="note-kind">بازنگری</span>;
}
```

Keep the delete button and list structure unchanged.

**Verify**:

```sh
pnpm check
```

Expected: exit 0.

### Step 5: Add the styles

Edit `src/styles/progress.css`, near the existing `.note-list` rules (around
line 184), and add:

```css
.reflection-composer {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding-block: 0.75rem 1rem;
  border-block-end: 1px solid var(--border);
}
.reflection-composer .progress-muted {
  margin: 0;
}
.reflection-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.reflection-status {
  min-block-size: 1.2em;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-small);
}
.note-kind {
  color: var(--accent);
  font-size: var(--text-micro);
  font-weight: var(--weight-medium);
}
```

Use logical properties only (`border-block-end`, `padding-block`). Do not add
raw `font-size` values; the tokens already exist in `src/styles/global.css`.

**Verify**:

```sh
pnpm format:check
pnpm lint
```

Expected: exit 0.

### Step 6: Add the browser test

Edit `tests/e2e/journey.spec.ts`. Add one test after the existing "root opens
the only academy" test:

```ts
test('the Today reflection step opens a working, persisted composer', async ({ page }) => {
  await page.goto('');
  await page.getByRole('link', { name: /ثبت بازنگری/ }).click();
  await expect(page).toHaveURL(/\/athena\/logos\/progress\/\?reflect=1$/);

  const field = page.locator('#reflection-text');
  await expect(field).toBeVisible({ timeout: 20_000 });
  await expect(field).toBeFocused();
  await field.fill('این هفته تمرین را کوتاه‌تر و دقیق‌تر انجام می‌دهم.');
  await page.getByRole('button', { name: 'ذخیرهٔ بازنگری' }).click();

  await expect(page.getByText('بازنگری ذخیره شد.')).toBeVisible();
  await expect(page.locator('.note-list')).toContainText(
    'این هفته تمرین را کوتاه‌تر و دقیق‌تر انجام می‌دهم.'
  );

  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('.note-list')).toContainText(
    'این هفته تمرین را کوتاه‌تر و دقیق‌تر انجام می‌دهم.',
    { timeout: 20_000 }
  );
});
```

The fresh browser context per test means the note list starts empty; no
cleanup is required.

**Verify**:

```sh
pnpm exec playwright test tests/e2e/journey.spec.ts
```

Expected: all journey tests pass, including the new one. Run it twice once to
confirm the focus behavior is not order-dependent.

### Step 7: Full gates

```sh
pnpm format:check
pnpm format        # only if needed
pnpm check
pnpm lint
pnpm test
pnpm build
```

Expected: all exit 0.

## Test plan

- **New E2E** (`tests/e2e/journey.spec.ts`): Today CTA navigates to
  `?reflect=1`, the textarea is focused, saving persists a reflection, and it
  survives a reload.
- **Regression**: the rest of `journey.spec.ts` (Today, review, practice,
  progress metrics) must stay green. The progress page already has a "no data"
  test; the new composer must not change its empty-state assertions.
- **Feature-flag check** (manual, one line): temporarily set
  `journal: false` in a scratch copy of the config and confirm the Today
  reflection step and the composer disappear; restore the file. Do not commit
  the change. If this is too risky in the working tree, skip it and note it as
  unexecuted rather than editing `academies/logos/config.ts` permanently.
- **Accessibility**: the label is associated with the textarea, and status and
  error use `role="status"`/`role="alert"`. Do not rely on the visual presence
  of the status line alone.

## Done criteria

- [ ] `grep -n "reflect=1" 'src/pages/[academy]/index.astro'` returns one
      match.
- [ ] `grep -n "journalEnabled" src/islands/ProgressDashboard.tsx src/pages/[academy]/progress/index.astro`
      shows the prop passed and used.
- [ ] `grep -n "saveNote" src/islands/ProgressDashboard.tsx` shows the import
      and the call with `kind: 'reflection'` and `contentId: null`.
- [ ] `pnpm check` exits 0 with 0 errors.
- [ ] `pnpm lint` and `pnpm format:check` exit 0.
- [ ] `pnpm test` exits 0.
- [ ] `pnpm exec playwright test tests/e2e/journey.spec.ts` passes, including
      the new reflection test.
- [ ] `pnpm build` exits 0.
- [ ] No files outside the in-scope list are modified.

## STOP conditions

- The Today plan is no longer an array of link objects, or the notes section
  has changed enough that the excerpt-based insertion is ambiguous.
- `saveNote` no longer accepts `contentId: null` or `kind: 'reflection'`.
  Report it; do not add a schema change in this plan.
- The E2E focus assertion fails because the island remounts or the URL is
  normalized differently. Report the observed URL/DOM; do not drop the focus
  requirement silently.
- The composer would need a new CSS component/design token that does not exist.
  Report it instead of inventing a visual pattern.
- ProgressDashboard's initial JS grows past the documented content-page budget
  in a way that requires lazy-loading (it already imports the storage
  repository statically, so this plan should not change the chunk graph
  materially). If `pnpm build` or `node scripts/audit-bundle.mjs` shows a
  regression, report it; do not add a dynamic-import refactor here.

## Maintenance notes

- `journal: false` now hides both concept notes and the reflection composer.
  Any future "journal" page must read the same flag.
- Reflections are ordinary notes with `kind: 'reflection'` and
  `contentId: null`; backup/restore, export counts, and the notes list already
  cover them. Do not add a parallel table.
- If Today's plan becomes dynamic (per-day), the reflection href must keep the
  `?reflect=1` contract that the progress island reads.
- Reviewers should check that the save path cannot double-submit (the busy
  guard) and that a failed save leaves the typed text in the textarea.
- Deferred: reflections have no edit affordance on the progress page (they can
  be deleted only). Editing could reuse `saveNote` with the existing
  `noteId`, but the UX needs a decision first.
