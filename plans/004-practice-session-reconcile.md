# Plan 004: Reconcile resumed practice sessions with current content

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
> grep -n "function cleanSession" src/islands/ReviewSession.tsx
> grep -n "getActiveSession(academyId, kind)" src/islands/PracticeRunner.tsx
> grep -n "تمرینی برای نمایش نیست" src/islands/PracticeRunner.tsx
> grep -n "export function createSession" src/engine/learning/session.ts
> ls tests/unit/session.test.ts 2>/dev/null || true
> ```
>
> Expected: matches for the first four; `tests/unit/session.test.ts` does not
> exist yet. If the code differs from the excerpts below, STOP.
>
> **Git note**: HEAD `fcdbcf9` predates the Athena tree; all source files are
> untracked. Do not run `git clean`, `git checkout -- .`, or `git stash`.
>
> **Ordering**: Plan 002 also edits `src/islands/ReviewSession.tsx` (preview
> error state). Execute this plan after 002 to avoid a conflict in that file.

## Status

- **Priority**: P1
- **Effort**: S/M
- **Risk**: MED
- **Depends on**: `plans/002-fsrs-import-date-validation.md` (same file)
- **Category**: bug (session recovery)
- **Planned at**: commit `fcdbcf9`, 2026-12-01, working tree (untracked)
- **Issue**: not published

## Why this matters

The architecture promises that removed content is skipped without corrupting
history (`docs/ARCHITECTURE.md:146`). Review sessions honor that: they filter
their saved queue against the current card set and persist the repaired
session. Practice sessions do not. When an exercise is removed or renamed
after a session was saved, `PracticeRunner` reloads the stale session, looks up
only its first queue item, finds nothing, and renders "تمرینی برای نمایش نیست"
— permanently. The stale session stays `active`, keeps winning
`getActiveSession`, and the "تمرین آمیخته" button reopens the same dead end.
The only recovery is opening a specific exercise by URL or wiping learning
data.

This plan extracts the review island's repair into a tested domain function
and runs it in both islands. The behavior becomes: a resumed session keeps the
items that still exist, preserves the user's progress up to the cursor, and
completes cleanly if nothing remains.

## Current state

- `src/islands/ReviewSession.tsx` — the working repair, currently private to
  the island (lines 663–683; the call is at lines 97–99):

  ```ts
  // src/islands/ReviewSession.tsx:97
  if (active) {
    nextSession = cleanSession(active, cardIds);
    if (nextSession !== active) await saveSession(nextSession);
  }

  // src/islands/ReviewSession.tsx:663
  function cleanSession(session: SessionRecord, cardIds: Set<string>): SessionRecord {
    const queue = session.queue.filter(
      (item) => item.kind === 'review' && cardIds.has(item.cardId)
    );
    const originalPrefix = session.queue.slice(0, session.cursor);
    const keptPrefix = originalPrefix.filter(
      (item) => item.kind === 'review' && cardIds.has(item.cardId)
    );
    const cursor = Math.min(keptPrefix.length, queue.length);
    if (queue.length === session.queue.length && cursor === session.cursor) return session;
    return {
      ...session,
      queue,
      cursor,
      status:
        queue.length > 0 && cursor >= queue.length
          ? 'complete'
          : queue.length === 0
            ? 'complete'
            : 'active',
      updatedAt: Date.now()
    };
  }
  ```

- `src/islands/PracticeRunner.tsx:111-155` — the unreconciled boot:

  ```ts
  // src/islands/PracticeRunner.tsx:111
  const kind = isAssessment ? 'assessment' : 'practice';
  const explicitSelection = Boolean(params.get('exercise') || params.get('focus'));
  const active = explicitSelection ? undefined : await getActiveSession(academyId, kind);
  let next: SessionRecord | undefined = active;

  if (!next) {
    // ... build a new session ...
  } else {
    setResumed(true);
  }

  // ...
  const firstItem = next.cursor < next.queue.length ? next.queue[next.cursor] : undefined;
  const firstId = firstItem?.kind === 'exercise' ? firstItem.exerciseId : undefined;
  setExercise(loaded.exercises.find((item) => item.id === firstId) ?? null);
  setPhase(next.status === 'complete' || next.cursor >= next.queue.length ? 'summary' : 'ready');
  ```

  When `firstId` is missing from `loaded.exercises`, `setExercise(null)` and
  `phase = 'ready'` render the dead end at lines 363–375:

  ```tsx
  if (!session || !exercise || !dataset) {
    return (
      <div class="practice-runner">
        <div class="empty-state">
          <h2>تمرینی برای نمایش نیست.</h2>
          <p>از صفحهٔ تمرین یک تمرین یا جلسهٔ آمیخته انتخاب کن.</p>
          <a class="btn btn-secondary btn-sm" href={`${base}${academySlug}/practice/`}>
            بازگشت
          </a>
        </div>
      </div>
    );
  }
  ```

- `src/engine/learning/session.ts` — the pure session module, currently only
  `createSession`, `dedupeQueue`, `sessionItemAt`, `isSessionComplete`,
  `sessionProgress`, `countRatings`. `SessionRecord` and `SessionQueueItem`
  are imported at the top. This is the right home for the repair: it has no
  Dexie/Preact dependency.

- Conventions: domain functions take explicit `now`/`idFactory` for
  determinism; tests live in `tests/unit/` and import without file extensions
  (`../../src/engine/learning/session`); `updatedAt` uses `Date.now()` by
  default but tests pass a fixed `now`.

## Commands you will need

| Purpose        | Command                                                    | Expected on success |
| -------------- | ---------------------------------------------------------- | ------------------- |
| New unit tests | `pnpm exec vitest run tests/unit/session.test.ts`          | all pass            |
| Full tests     | `pnpm test`                                                | all pass            |
| Practice E2E   | `pnpm exec playwright test tests/e2e/interactions.spec.ts` | all pass            |
| Journey E2E    | `pnpm exec playwright test tests/e2e/journey.spec.ts`      | all pass            |
| Typecheck      | `pnpm check`                                               | 0 errors            |
| Lint / format  | `pnpm lint`, `pnpm format:check`                           | exit 0              |
| Build          | `pnpm build`                                               | exit 0              |

Playwright builds the QA site itself and takes 1–3 minutes per run. If Chrome
is unavailable, report the E2E as blocked; do not skip it silently.

## Scope

**In scope**:

- `src/engine/learning/session.ts` — add the exported repair function.
- `src/islands/ReviewSession.tsx` — replace the local `cleanSession` with the
  shared function.
- `src/islands/PracticeRunner.tsx` — reconcile the resumed session at boot.
- `tests/unit/session.test.ts` — create; unit tests for the repair.

**Out of scope**:

- `src/engine/storage/repository.ts` — do not change `getActiveSession` or
  delete sessions.
- `src/engine/learning/types.ts` — do not add fields or new queue kinds.
- `src/islands/ScenarioRunner.tsx` — it does not use sessions; leave it alone.
- Do not change the practice page's copy, the "تمرینی برای نمایش نیست" state
  (it remains valid for a genuinely empty session), or session IDs.
- Do not prune abandoned sessions in this plan (a separate concern).

## Git workflow

- Branch `advisor/004-practice-session-reconcile` if the operator instructs
  branching.
- Do not commit, push, or open a PR unless explicitly asked (`AGENTS.md`).
- If a commit is requested: `fix: repair resumed practice queues after content changes`.

## Steps

### Step 1: Add the shared repair function

Edit `src/engine/learning/session.ts`. Add after `createSession` (or after
`dedupeQueue`):

```ts
/**
 * Drops queue items whose content no longer exists and re-derives the cursor
 * from the kept prefix. A session that loses its last item becomes complete;
 * a completed session stays complete. Returns the same object when nothing
 * changed, so callers can skip a write.
 */
export function reconcileSessionQueue(
  session: SessionRecord,
  isCurrent: (item: SessionQueueItem) => boolean,
  now = Date.now()
): SessionRecord {
  const queue = session.queue.filter(isCurrent);
  if (queue.length === session.queue.length) return session;
  const keptPrefix = session.queue.slice(0, session.cursor).filter(isCurrent).length;
  const cursor = Math.min(keptPrefix, queue.length);
  const complete = session.status === 'complete' || cursor >= queue.length;
  return {
    ...session,
    queue,
    cursor,
    status: complete ? 'complete' : 'active',
    updatedAt: now,
    completedAt: complete ? (session.completedAt ?? now) : undefined
  };
}
```

Notes for correctness:

- `keptPrefix` counts only surviving items **before** the old cursor, so the
  next unread item remains the next unread item.
- A session whose status was `complete` must not become active just because
  the queue shrank below the cursor.
- When everything is removed, `queue.length === 0`, `cursor === 0`, and
  `status === 'complete'`; this is exactly the state Plan 001 makes valid for
  backup.

**Verify**:

```sh
pnpm check
```

Expected: exit 0. If `SessionQueueItem` is not imported, add it to the existing
type import at the top of the file.

### Step 2: Use it in the review island

Edit `src/islands/ReviewSession.tsx`.

1. Add `reconcileSessionQueue` to the existing import from
   `../engine/learning/session`:

   ```ts
   import { createSession, reconcileSessionQueue } from '../engine/learning/session';
   ```

2. Replace `nextSession = cleanSession(active, cardIds);` with:

   ```ts
   nextSession = reconcileSessionQueue(
     active,
     (item) => item.kind === 'review' && cardIds.has(item.cardId)
   );
   ```

3. Delete the entire local `cleanSession` function at the bottom of the file
   (lines 663–683). Leave `cleanSession`'s behavior otherwise identical: the
   `if (nextSession !== active) await saveSession(nextSession)` guard stays.

**Verify**:

```sh
pnpm check
grep -n "cleanSession" src/islands/ReviewSession.tsx
```

Expected: check exits 0; the grep returns no matches.

### Step 3: Reconcile in the practice island

Edit `src/islands/PracticeRunner.tsx`.

1. Import the helper:

   ```ts
   import { createSession, reconcileSessionQueue } from '../engine/learning/session';
   ```

2. In the boot function, after `let next: SessionRecord | undefined = active;`
   and **before** the `if (!next)` block, insert:

   ```ts
   if (next) {
     const validExerciseIds = new Set(loaded.exercises.map((exercise) => exercise.id));
     const reconciled = reconcileSessionQueue(
       next,
       (item) => item.kind === 'exercise' && validExerciseIds.has(item.exerciseId)
     );
     if (reconciled !== next) {
       await saveSession(reconciled);
       next = reconciled;
     }
   }
   ```

   `loaded` and `saveSession` are already in scope at that point; do not
   change their declarations.

3. Do not special-case an empty reconciled queue: the existing
   `next.queue.length` checks at lines 149–154 already route it to `summary`,
   which is the correct "session complete" surface.

**Verify**:

```sh
pnpm check
pnpm exec playwright test tests/e2e/interactions.spec.ts
```

Expected: check 0 errors; the existing practice/resume tests pass.

### Step 4: Add unit tests

Create `tests/unit/session.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { createSession, reconcileSessionQueue } from '../../src/engine/learning/session';
import type { SessionQueueItem, SessionRecord } from '../../src/engine/learning/types';

function reviewSession(
  queue: SessionQueueItem[],
  cursor = 0,
  overrides: Partial<SessionRecord> = {}
): SessionRecord {
  const session = createSession({
    academyId: 'logos',
    kind: 'review',
    mode: 'scheduled',
    queue,
    now: 1_000,
    idFactory: () => 'session-1'
  });
  return { ...session, cursor, ...overrides };
}

const card = (cardId: string): SessionQueueItem => ({
  kind: 'review',
  cardId,
  origin: 'new'
});
const exercise = (exerciseId: string): SessionQueueItem => ({ kind: 'exercise', exerciseId });

describe('reconcileSessionQueue', () => {
  it('returns the same session when every item still exists', () => {
    const session = reviewSession([card('a'), card('b')]);
    const result = reconcileSessionQueue(session, (item) => item.kind === 'review');
    expect(result).toBe(session);
  });

  it('drops a removed item before the cursor and shifts the cursor back', () => {
    const session = reviewSession([card('a'), card('b'), card('c')], 1);
    const result = reconcileSessionQueue(
      session,
      (item) => item.kind === 'review' && item.cardId !== 'a',
      2_000
    );
    expect(result.queue.map((item) => (item.kind === 'review' ? item.cardId : ''))).toEqual([
      'b',
      'c'
    ]);
    expect(result.cursor).toBe(0);
    expect(result.status).toBe('active');
    expect(result.updatedAt).toBe(2_000);
  });

  it('keeps the next unread item when an earlier unread item is removed', () => {
    const session = reviewSession([card('a'), card('b'), card('c')], 2);
    const result = reconcileSessionQueue(
      session,
      (item) => item.kind === 'review' && item.cardId !== 'b'
    );
    expect(result.queue.map((item) => (item.kind === 'review' ? item.cardId : ''))).toEqual([
      'a',
      'c'
    ]);
    expect(result.cursor).toBe(1);
    expect(result.status).toBe('active');
  });

  it('completes a session when every queued item is removed', () => {
    const session = reviewSession([card('a')], 1, { status: 'complete', completedAt: 1_500 });
    const result = reconcileSessionQueue(session, () => false, 2_000);
    expect(result.queue).toEqual([]);
    expect(result.cursor).toBe(0);
    expect(result.status).toBe('complete');
    expect(result.completedAt).toBe(1_500);
  });

  it('does not reactivate a completed session when its queue shrinks', () => {
    const session = reviewSession([card('a'), card('b')], 2, {
      status: 'complete',
      completedAt: 1_500
    });
    const result = reconcileSessionQueue(
      session,
      (item) => item.kind === 'review' && item.cardId === 'a',
      2_000
    );
    expect(result.queue).toHaveLength(1);
    expect(result.cursor).toBe(1);
    expect(result.status).toBe('complete');
    expect(result.completedAt).toBe(1_500);
  });

  it('applies the predicate to exercise sessions too', () => {
    const session = createSession({
      academyId: 'logos',
      kind: 'practice',
      mode: 'mixed',
      queue: [exercise('e1'), exercise('e2')],
      now: 1_000,
      idFactory: () => 'session-p'
    });
    const result = reconcileSessionQueue(
      session,
      (item) => item.kind === 'exercise' && item.exerciseId === 'e2'
    );
    expect(result.queue).toEqual([exercise('e2')]);
    expect(result.cursor).toBe(0);
    expect(result.status).toBe('active');
  });
});
```

The union narrowing expressions above are intentionally explicit; keep them
if `strict` complains, or simplify with a small helper. Do not cast to `any`.

**Verify**:

```sh
pnpm exec vitest run tests/unit/session.test.ts
```

Expected: 6 passed.

### Step 5: Full gates and E2E

```sh
pnpm format:check
pnpm format        # only if needed
pnpm check
pnpm lint
pnpm test
pnpm exec playwright test tests/e2e/interactions.spec.ts
pnpm exec playwright test tests/e2e/journey.spec.ts
pnpm build
```

Expected: all pass.

## Test plan

- **New unit tests** (`tests/unit/session.test.ts`): unchanged no-op; removal
  before cursor; removal between cursor and end; all removed completes;
  completed session never reactivates; exercise queues.
- **Existing E2E**: `interactions.spec.ts` covers practice start/resume and
  scenario flows; `journey.spec.ts` covers review resume. Both must stay green.
- **Manual reasoning check** (not a substitute for tests): after the change,
  a practice session whose first item was removed resumes at the next surviving
  item, and a fully orphaned session shows the completion summary rather than
  the dead end.
- No new E2E is required because simulating a content removal in the built
  site would require rebuilding with changed content mid-test; the unit tests
  pin the repair logic and the existing browser tests pin integration.

## Done criteria

- [ ] `grep -n "export function reconcileSessionQueue" src/engine/learning/session.ts`
      returns one match.
- [ ] `grep -n "cleanSession" src/islands/ReviewSession.tsx src/islands/PracticeRunner.tsx`
      returns no matches.
- [ ] `tests/unit/session.test.ts` exists and its 6 tests pass.
- [ ] `pnpm test` exits 0 with no failures.
- [ ] `pnpm check` exits 0 with 0 errors; `pnpm lint` and `pnpm format:check`
      exit 0.
- [ ] `pnpm exec playwright test tests/e2e/interactions.spec.ts` passes.
- [ ] `pnpm exec playwright test tests/e2e/journey.spec.ts` passes.
- [ ] `pnpm build` exits 0.
- [ ] No files outside the in-scope list are modified.

## STOP conditions

- The review island's current cleanup behavior differs from the excerpt (for
  example it already uses a shared helper). Reuse the existing helper instead
  of duplicating; if unsure, stop.
- A unit test shows the cursor moving forward past unread items after
  reconciliation. That is a correctness failure; stop and report the case.
- The practice E2E starts failing because a legitimately resumed session now
  completes early. Capture the failing session (queue, cursor, valid ids) and
  report; do not relax the predicate.
- `getActiveSession` returns a session whose `cursor` is already greater than
  `queue.length` (corrupt data). The helper clamps, but report the case: it
  means a different invariant broke.
- The change appears to require a Dexie schema or storage-repository change.

## Maintenance notes

- Every new `SessionQueueItem` kind must be handled by both predicates. Add a
  test when the union grows.
- `reconcileSessionQueue` deliberately treats `complete` as sticky. If a
  future feature reopens completed sessions, revisit that line.
- Reviewers should check that the helper never discards counts or attempt
  history; it only edits `queue`, `cursor`, `status`, `updatedAt`, and
  `completedAt`.
- Deferred: abandoned active sessions are still never pruned. A future
  retention job should use this helper before deleting anything, so partially
  completed work is not lost.
