# Plan 002: Reject invalid FSRS instants at import and make review recover from a bad stored state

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
> grep -n "dueAt: z.string().min(1).max(40)" src/schemas/backup.ts
> grep -n "function deserializeCard" src/engine/review/fsrs.ts
> grep -n "setPreviews(result)" src/islands/ReviewSession.tsx
> grep -n "previews.length === 0" src/islands/ReviewSession.tsx
> ```
>
> Expected: one match in `fsrsStateSchema`/`reviewEventSchema` context for the
> first grep (two lines may match if `reviewEvent` still uses the same pattern),
> one match in `fsrs.ts`, and the preview/rating guards in `ReviewSession.tsx`.
> If the excerpt no longer exists, STOP and report.
>
> **Git note**: HEAD `fcdbcf9` predates the Athena tree; all source files are
> untracked. Do not run `git clean`, `git checkout -- .`, or `git stash`.
>
> **Ordering**: Plan 001 also edits `src/schemas/backup.ts`. Execute this plan
> after 001 has landed (or rebase your change on it) to avoid a merge conflict
> in that file.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: `plans/001-backup-empty-session-export.md` (same schema file;
  no logical dependency)
- **Category**: security / correctness (untrusted input, stuck UI)
- **Planned at**: commit `fcdbcf9`, 2026-12-01, working tree (untracked)
- **Issue**: not published

## Why this matters

Backups are explicitly untrusted input in this project. The strict Zod schema
validates almost every field, but the two FSRS timestamps (`state.dueAt` and
`state.lastReviewAt`) are only length-checked strings. A crafted or corrupted
backup can therefore plant a review state whose date is not a date. On the next
scheduled review, `ts-fsrs` throws while computing the interval previews; the
review island catches the error, silently clears previews, and leaves every
rating button disabled. The session cannot advance and reloading resumes the
same card, so the only recovery is deleting learning history.

The same silent failure also masks any real adapter/import failure in normal
use. This plan fixes both sides: reject unparseable instants and inconsistent
numeric/ISO due dates before any write (schema), and give the review screen a
visible, retryable error state if an invalid stored state still reaches it.

## Current state

- `src/schemas/backup.ts:7-20` — the FSRS state schema. Note the contrast with
  `exportedAt`, which does parse:

  ```ts
  const fsrsStateSchema = z.strictObject({
    cardId: z.string().min(1).max(200),
    dueAt: z.string().min(1).max(40),
    lastReviewAt: z.string().max(40).nullable(),
    stability: z.number().finite(),
    stabilityFast: z.number().finite(),
    difficulty: z.number().finite(),
    state: z.number().int().min(0).max(3),
    scheduleStatus: z.string().min(1).max(40),
    reps: z.number().int().min(0),
    lapses: z.number().int().min(0),
    scheduledDays: z.number().finite().min(0),
    learningStep: z.number().int().min(0)
  });

  const reviewStateSchema = z.strictObject({
    academyId: z.string().min(1).max(64),
    cardId: z.string().min(1).max(200),
    dueAt: z.number().int().nonnegative(),
    updatedAt: z.number().int().nonnegative(),
    state: fsrsStateSchema
  });
  ```

  `reviewEventSchema.dueAtAfter` (lines 39) has the same problem:
  `z.string().max(40).nullable()`.

- `src/schemas/backup.ts:233-244` — `validateBackupShape` checks that each
  review state belongs to the right academy and card, and that the FSRS
  `cardId` matches the record, but not that the dates parse or agree with the
  numeric `dueAt`.

- `src/engine/review/fsrs.ts:122-128` — dates are converted blindly:

  ```ts
  function deserializeCard(state: FsrsState): Record<string, unknown> {
    return {
      ...state,
      dueAt: new Date(state.dueAt),
      lastReviewAt: state.lastReviewAt ? new Date(state.lastReviewAt) : null
    };
  }
  ```

  With the installed `ts-fsrs` 6.0.1, `preview()`/`review()` throw
  `SRSSchemaError: Expected valid Date fields` for an invalid Date.

- `src/islands/ReviewSession.tsx:187-207` — the preview effect swallows every
  error:

  ```ts
  useEffect(() => {
    if (!revealed || !session || !currentCard || freeMode) {
      setPreviews([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const adapter = await getFsrsAdapter();
        const existing = states.get(currentCard.id);
        const baseState = existing?.state ?? adapter.newState(currentCard.id, new Date());
        const result = adapter.preview(baseState, new Date());
        if (!cancelled) setPreviews(result);
      } catch {
        if (!cancelled) setPreviews([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [revealed, session, currentCard, freeMode, states]);
  ```

  `src/islands/ReviewSession.tsx:249-253` refuses to rate when previews are
  empty, and lines 604-608 disable every rating button in that state. The only
  error UI (lines 634-647) is rendered from `rate()`'s catch, which can never
  run because the buttons are disabled.

- `src/engine/review/fsrs.ts:130-138` — the adapter promise is memoized. If the
  scheduler import rejects once, `appAdapter` stays a rejected promise, so a
  retry would keep failing:

  ```ts
  let appAdapter: Promise<FsrsAdapter> | undefined;

  export async function getFsrsAdapter(): Promise<FsrsAdapter> {
    appAdapter ??= DefaultScheduler({ enableFuzz: false, version: 'FSRS-7' }).then(
      (scheduler) => new FsrsAdapter(scheduler)
    );
    return appAdapter;
  }
  ```

- Conventions: schema refinements use `z.string().refine(...)` (see
  `bookmarkSchema.url` in the same file); Persian UI strings; Vitest schema
  tests build a `validBackup()` fixture and refresh `counts` with
  `totalCounts`; E2E tests open IndexedDB directly (see
  `tests/e2e/zz-update.spec.ts:55-76` for the raw-IDB pattern).

## Commands you will need

| Purpose             | Command                                                               | Expected on success |
| ------------------- | --------------------------------------------------------------------- | ------------------- |
| Unit + integration  | `pnpm test`                                                           | all pass            |
| Schema tests        | `pnpm exec vitest run tests/unit/backup-schema.test.ts`               | all pass            |
| Backup integration  | `pnpm exec vitest run tests/integration/backup.test.ts`               | all pass            |
| New browser test    | `pnpm exec playwright test tests/e2e/review-recovery.spec.ts`         | 1 passed            |
| Existing review E2E | `pnpm exec playwright test tests/e2e/journey.spec.ts --grep "review"` | 1 passed            |
| Typecheck           | `pnpm check`                                                          | 0 errors            |
| Lint                | `pnpm lint`                                                           | exit 0              |
| Format              | `pnpm format:check`                                                   | exit 0              |
| Build               | `pnpm build`                                                          | exit 0              |

`pnpm exec playwright test …` builds the QA site automatically
(`playwright.config.ts:25-29`, base `/athena/`, Chrome channel unless `CI` is
set) and takes 1–3 minutes. If Chrome is not installed, report it as a blocked
verification instead of switching browsers or skipping the test.

## Scope

**In scope**:

- `src/schemas/backup.ts` — validate instant strings and the numeric/ISO dueAt
  agreement.
- `src/engine/review/fsrs.ts` — reset the memoized adapter promise on failure.
- `src/islands/ReviewSession.tsx` — preview error state + retry UI.
- `tests/unit/backup-schema.test.ts` — rejection cases.
- `tests/integration/backup.test.ts` — import rejects before writing.
- `tests/e2e/review-recovery.spec.ts` — create; regression for the recoverable
  error state.

**Out of scope**:

- `src/engine/storage/backup.ts` — do not change export/import ordering,
  messages, or the byte limit. The schema is the validation boundary.
- `src/islands/PracticeRunner.tsx`, `SettingsPanel.tsx` — do not change error
  handling there.
- Do not attempt to "repair" invalid states by dropping rows during import;
  the contract is reject-before-write. The user can restore an older valid
  backup.
- Do not change `formatVersion` or the wire format.

## Git workflow

- Branch `advisor/002-fsrs-date-validation` if the operator instructs branching.
- Do not commit, push, or open a PR unless explicitly asked (`AGENTS.md`).
- If a commit is requested, use `fix: reject invalid FSRS instants in backups`
  and keep it one commit.

## Steps

### Step 1: Validate instant strings in the backup schema

Edit `src/schemas/backup.ts`.

Add one helper above `fsrsStateSchema`:

```ts
const instantString = z
  .string()
  .min(1)
  .max(40)
  .refine((value) => !Number.isNaN(Date.parse(value)), 'invalid instant');
```

Use it for:

- `fsrsStateSchema.dueAt` → `instantString`
- `fsrsStateSchema.lastReviewAt` → `instantString.nullable()`
- `reviewEventSchema.dueAtAfter` → `instantString.nullable()`

Keep `cardId`, numbers, and every other field unchanged. Do not add a
`formatVersion` check; the format version is already literal `1`.

**Verify**:

```sh
pnpm check
```

Expected: exit 0, 0 errors.

### Step 2: Enforce numeric/ISO agreement in `validateBackupShape`

Edit the `for (const state of academy.reviewStates)` loop in
`src/schemas/backup.ts` (around lines 233-244). After the existing `cardId`
match check and before the duplicate-key check, add:

```ts
if (Date.parse(state.state.dueAt) !== state.dueAt) {
  return {
    ok: false,
    error: 'زمان مرور کارت با وضعیت FSRS هم‌خوان نیست.'
  };
}
```

Explanation: the app always writes `dueAt: Date.parse(nextState.dueAt)` (see
`src/engine/storage/repository.ts:130`), so a mismatch means the row is
corrupt or forged. Do not add tolerance or rounding — both values are exact
milliseconds.

**Verify**:

```sh
pnpm exec vitest run tests/unit/backup-schema.test.ts
```

Expected: existing tests pass; the new ones come in Step 3.

### Step 3: Add schema tests

Edit `tests/unit/backup-schema.test.ts`. Reuse `validBackup()` and the
`totalCounts` refresh convention. Add three cases:

1. **Accepts a valid state whose numeric and ISO due dates agree.** Push a
   review state:

   ```ts
   const dueAt = new Date('2026-11-30T10:00:00.000Z').toISOString();
   backup.academies[0]!.reviewStates.push({
     academyId: 'logos',
     cardId: 'card-1',
     dueAt: Date.parse(dueAt),
     updatedAt: 1,
     state: {
       cardId: 'card-1',
       dueAt,
       lastReviewAt: null,
       stability: 1,
       stabilityFast: 1,
       difficulty: 5,
       state: 2,
       scheduleStatus: 'review',
       reps: 1,
       lapses: 0,
       scheduledDays: 1,
       learningStep: 0
     }
   });
   backup.counts = totalCounts(backup.academies);
   expect(validateBackupShape(backup).ok).toBe(true);
   ```

2. **Rejects an unparseable FSRS date.** Start from the valid object, set
   `state.dueAt = 'not-a-date'`, refresh counts (counts are unchanged but
   refresh anyway for consistency), and assert `.ok` is false. Also add a
   separate case for `state.lastReviewAt = 'not-a-date'`.

3. **Rejects a numeric/ISO dueAt mismatch.** Keep both strings valid but set
   `record.dueAt = Date.parse(state.dueAt) + 1000`; assert false.

Do not assert on the exact Zod message text; assert `ok` (the UI wraps the
first issue into a Persian sentence).

**Verify**:

```sh
pnpm exec vitest run tests/unit/backup-schema.test.ts
```

Expected: all pass, including the new cases.

### Step 4: Add the import regression test

Edit `tests/integration/backup.test.ts`. Use `seedData()` (it creates one
review state via `commitReview`), then export and craft the row:

```ts
it('rejects a backup with an invalid FSRS instant before writing', async () => {
  await seedData();
  const backup = await exportBackup({ academyIds: [ACADEMY], scope: 'academy', now: NOW });
  const crafted = structuredClone(backup);
  crafted.academies[0]!.reviewStates[0]!.state.dueAt = 'not-a-date';

  expect(previewBackup(crafted, [ACADEMY]).ok).toBe(false);
  await expect(
    importBackup(crafted, {
      target: { kind: 'academy', academyId: ACADEMY },
      allowedAcademyIds: [ACADEMY],
      now: NOW + 1000
    })
  ).rejects.toThrow();

  // The pre-existing valid row is untouched.
  expect(await getReviewStates(ACADEMY)).toHaveLength(1);
  expect((await getReviewState(ACADEMY, 'card-1'))?.state.dueAt).toBe(
    backup.academies[0]!.reviewStates[0]!.state.dueAt
  );
});
```

`structuredClone` is available in the Node version this repo requires (24+).
If `previewBackup` is not already imported in this file, it is (line 23).

**Verify**:

```sh
pnpm exec vitest run tests/integration/backup.test.ts
```

Expected: all pass.

### Step 5: Reset the memoized FSRS adapter on failure

Edit `src/engine/review/fsrs.ts`, replacing the `getFsrsAdapter` body:

```ts
export async function getFsrsAdapter(): Promise<FsrsAdapter> {
  if (!appAdapter) {
    appAdapter = DefaultScheduler({ enableFuzz: false, version: 'FSRS-7' })
      .then((scheduler) => new FsrsAdapter(scheduler))
      .catch((error: unknown) => {
        appAdapter = undefined;
        throw error;
      });
  }
  return appAdapter;
}
```

Do not add logging or a retry loop; the next explicit call should simply try
again.

**Verify**:

```sh
pnpm check && pnpm test
```

Expected: check 0 errors; all tests pass.

### Step 6: Add the preview error state and retry to the review island

Edit `src/islands/ReviewSession.tsx`.

1. Add state next to `previews` (around line 55):

   ```ts
   const [previewError, setPreviewError] = useState('');
   const [previewRetry, setPreviewRetry] = useState(0);
   ```

2. Rewrite the preview effect (lines 187-207) to clear the error, set it in
   `catch`, and depend on `previewRetry`:

   ```ts
   useEffect(() => {
     if (!revealed || !session || !currentCard || freeMode) {
       setPreviews([]);
       setPreviewError('');
       return;
     }
     let cancelled = false;
     setPreviewError('');
     (async () => {
       try {
         const adapter = await getFsrsAdapter();
         const existing = states.get(currentCard.id);
         const baseState = existing?.state ?? adapter.newState(currentCard.id, new Date());
         const result = adapter.preview(baseState, new Date());
         if (!cancelled) setPreviews(result);
       } catch {
         if (!cancelled) {
           setPreviews([]);
           setPreviewError(
             'پیش‌نمایش زمان‌بندی برای این کارت در دسترس نیست. ممکن است دادهٔ ذخیره‌شدهٔ این کارت آسیب دیده باشد.'
           );
         }
       }
     })();
     return () => {
       cancelled = true;
     };
   }, [revealed, session, currentCard, freeMode, states, previewRetry]);
   ```

3. Inside `.review-answer`, immediately after the closing `</div>` of
   `.rating-grid` (around line 627), render the error with a retry button:

   ```tsx
   {
     previewError && (
       <div class="review-error" role="alert">
         <p>{previewError}</p>
         <button
           type="button"
           class="btn btn-secondary btn-sm"
           onClick={() => setPreviewRetry((value) => value + 1)}
         >
           تلاش دوباره برای پیش‌نمایش
         </button>
       </div>
     );
   }
   ```

   The existing `.review-error` styles already cover the layout. Do not
   enable the rating buttons when previews are missing: scheduled rating must
   keep a valid interval preview. The retry is the recovery path; if it keeps
   failing, the user can leave (session state is already persisted) or restore
   a valid backup.

4. Do not change the free-review path or the completion summary.

**Verify**:

```sh
pnpm check
pnpm test
```

Expected: 0 type errors; unit/integration tests still pass.

### Step 7: Add the browser regression test

Create `tests/e2e/review-recovery.spec.ts` with this content:

```ts
import { expect, test } from '@playwright/test';

test('a corrupted stored review state shows a recoverable preview error', async ({ page }) => {
  await page.goto('logos/review/');
  await expect(page.getByRole('button', { name: 'نمایش پاسخ' })).toBeVisible({
    timeout: 20_000
  });

  // Corrupt the state of the card at the current session cursor, then reload
  // so the island reads the bad row into its in-memory map.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('athena');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const session = await new Promise<{
      cursor: number;
      queue: Array<{ kind: string; cardId?: string }>;
    }>((resolve, reject) => {
      const transaction = db.transaction('sessions', 'readonly');
      const request = transaction.objectStore('sessions').getAll();
      request.onsuccess = () => {
        const active = (
          request.result as Array<{
            kind: string;
            status: string;
            cursor: number;
            queue: Array<{ kind: string; cardId?: string }>;
          }>
        ).find((row) => row.kind === 'review' && row.status === 'active');
        if (!active) reject(new Error('no active review session'));
        else resolve(active);
      };
      request.onerror = () => reject(request.error);
    });
    const cardId = session.queue[session.cursor]?.cardId;
    if (!cardId) throw new Error('no card at cursor');
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('reviewStates', 'readwrite');
      transaction.objectStore('reviewStates').put({
        academyId: 'logos',
        cardId,
        dueAt: Date.now(),
        updatedAt: Date.now(),
        state: {
          cardId,
          dueAt: 'not-a-date',
          lastReviewAt: null,
          stability: 1,
          stabilityFast: 1,
          difficulty: 5,
          state: 2,
          scheduleStatus: 'review',
          reps: 1,
          lapses: 0,
          scheduledDays: 1,
          learningStep: 0
        }
      });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
    db.close();
  });

  await page.reload();
  await expect(page.getByRole('button', { name: 'نمایش پاسخ' })).toBeVisible({
    timeout: 20_000
  });
  await page.getByRole('button', { name: 'نمایش پاسخ' }).click();

  await expect(page.getByRole('alert')).toContainText('پیش‌نمایش', { timeout: 10_000 });
  await expect(page.getByRole('button', { name: 'تلاش دوباره برای پیش‌نمایش' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^خوب/ })).toBeDisabled();
});
```

Why the reload: the island caches `states` at boot; injecting the row after
boot would not affect the in-memory map. Wait for the reveal button before
injecting, because that guarantees the session row has been created.

**Verify**:

```sh
pnpm exec playwright test tests/e2e/review-recovery.spec.ts
```

Expected: 1 passed. Before Step 6 this test fails (no `role="alert"`); use
that to confirm the test actually exercises the fix.

### Step 8: Re-run the existing review journey

**Verify**:

```sh
pnpm exec playwright test tests/e2e/journey.spec.ts --grep "review"
```

Expected: 1 passed (reveal, rating, resume still work).

## Test plan

- **Unit schema** (`tests/unit/backup-schema.test.ts`): valid instant accepted;
  invalid `dueAt` rejected; invalid `lastReviewAt` rejected; numeric/ISO
  mismatch rejected.
- **Integration** (`tests/integration/backup.test.ts`): `previewBackup` rejects
  and `importBackup` throws before any write, leaving the seeded state intact.
- **Browser** (`tests/e2e/review-recovery.spec.ts`): a corrupted stored state
  produces a visible alert and a retry control; rating stays disabled.
- **Regression**: the full `pnpm test` suite and the existing review journey.

## Done criteria

- [ ] `grep -n "dueAt: z.string().min(1).max(40)" src/schemas/backup.ts` returns
      no matches (replaced by `instantString`).
- [ ] `pnpm check` exits 0 with `0 errors`.
- [ ] `pnpm lint` and `pnpm format:check` exit 0.
- [ ] `pnpm test` exits 0; new schema/import tests pass.
- [ ] `pnpm exec playwright test tests/e2e/review-recovery.spec.ts` passes.
- [ ] `pnpm exec playwright test tests/e2e/journey.spec.ts --grep "review"`
      passes.
- [ ] `pnpm build` exits 0.
- [ ] No files outside the in-scope list are modified.

## STOP conditions

- The drift-check greps do not match the excerpts, or `ts-fsrs` `preview()`
  does **not** throw for an invalid `dueAt` when you probe it (the premise of
  the UI test is then wrong). Report the actual behavior; do not weaken the
  test to "no crash".
- A valid state in the real database or in `tests/fixtures` fails the new
  numeric/ISO equality check. Report the values; do not add rounding.
- The Playwright test cannot create the session because the review page's
  initial state differs (e.g. no active session is written). Report the page
  state instead of changing production code to accommodate the test.
- `getFsrsAdapter`'s reset causes a test to see two different adapter instances
  in a way that changes deterministic output. Report it; do not remove the
  reset.
- The fix appears to require touching `backup.ts` import logic or the storage
  repository. That is out of scope; stop.

## Maintenance notes

- Any new timestamp added to the backup format must be validated the same way;
  a free-string date is an untrusted-input hole.
- The numeric `ReviewStateRecord.dueAt` and ISO `FsrsState.dueAt` must stay
  derived from each other. If a migration ever rewrites one, it must rewrite
  both and keep this equality check meaningful.
- Reviewers should scrutinize that the rating gate (`previews.length === 0`)
  still prevents a scheduled rating with no computed interval, and that the
  retry cannot double-submit a rating.
- Deferred: the imported-backup preview screen does not name the offending
  card. The generic error is acceptable because nothing is written.
