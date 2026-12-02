# Plan 001: Keep backup export and restore working after a session's queue is emptied by content changes

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**:
>
> ```sh
> grep -n "queue: z.array(queueItemSchema).min(1).max(300)" src/schemas/backup.ts
> grep -rn "ساختار پشتیبان داخلی معتبر نیست" src/engine/storage/backup.ts
> grep -n "function cleanSession" src/islands/ReviewSession.tsx
> ```
>
> Expected: exactly one match for each command (the first inside
> `sessionSchema`, the second in `exportBackup`, the third in `ReviewSession.tsx`).
> If any is missing or has already changed, compare the live code with the
> "Current state" excerpts. On a semantic mismatch, STOP.
>
> **Git note**: this repository's HEAD (`fcdbcf9`) predates the entire Athena
> source tree; all `src/`, `tests/`, and `docs/` files are currently untracked
> (`git status` shows `??`). That is expected. Do **not** run `git clean`,
> `git checkout -- .`, or `git stash`. The only reliable drift check is the
> excerpt/grep check above.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug (data integrity)
- **Planned at**: commit `fcdbcf9`, 2026-12-01, working tree (untracked)
- **Issue**: not published

## Why this matters

A learner can lose the ability to back up or restore all local data after a
routine content update. `ReviewSession.cleanSession` filters a persisted review
queue down to cards that still exist; if every card in the session was removed
or renamed, it saves a **completed session with `queue: []`**. The backup
schema requires every session queue to contain at least one item, and
`exportBackup` runs the whole backup through that schema before returning. One
such row makes export throw. The Settings UI then reports a generic storage
error, and because import always takes a fresh safety export before replacing
data, restore is blocked too. The only in-app recovery is "reset learning
data", which destroys exactly the history the user was trying to save.

The fix is to make the backup contract accept this legitimate degenerate state
(a completed session with an empty queue and cursor 0) while still rejecting
incoherent sessions. No user data is dropped, and the repair applies to rows
that already exist in IndexedDB.

## Current state

- `src/islands/ReviewSession.tsx` — the review island. Its local
  `cleanSession` produces the empty-queue row and persists it (lines 97–99,
  663–683):

  ```ts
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

  At lines 97–99 the island saves the cleaned session:

  ```ts
  // src/islands/ReviewSession.tsx:97
  if (active) {
    nextSession = cleanSession(active, cardIds);
    if (nextSession !== active) await saveSession(nextSession);
  }
  ```

- `src/schemas/backup.ts` — the strict backup schema. `sessionSchema` requires
  a non-empty queue (line 73):

  ```ts
  // src/schemas/backup.ts:68
  const sessionSchema = z.strictObject({
    sessionId: z.string().min(1).max(200),
    academyId: z.string().min(1).max(64),
    kind: z.enum(['review', 'practice', 'assessment']),
    mode: z.enum(['scheduled', 'free', 'mixed']),
    queue: z.array(queueItemSchema).min(1).max(300),
    cursor: z.number().int().nonnegative(),
    status: z.enum(['active', 'complete'])
    // ... counts, focusConceptId, createdAt, updatedAt, completedAt
  });
  ```

  `validateBackupShape` separately rejects `session.cursor > session.queue.length`
  at lines 265–267, so an empty queue already forces cursor 0 to be coherent.

- `src/engine/storage/backup.ts` — `exportBackup` reads **all** sessions for the
  academy (not just active ones) and refuses to return a file the importer
  would reject (lines 30–54):

  ```ts
  // src/engine/storage/backup.ts:30
  sessions: await db.sessions.where('academyId').equals(academyId).toArray(),
  // ...
  const reparsed = backupFileSchema.safeParse(backup);
  if (!reparsed.success) {
    throw new Error('ساختار پشتیبان داخلی معتبر نیست؛ فایل تولید نشد.');
  }
  return backup;
  ```

  This throw is what the Settings UI maps through `storageErrorMessage`, which
  becomes "ذخیرهٔ داده انجام نشد…" — a misleading storage/quota message.

- Conventions in this codebase:
  - Schemas use `z.strictObject` and strict refinement; Persian user-facing
    messages, English schema messages where the existing code already does so
    (e.g. `'bookmark URL must be a relative path'`).
  - Schema tests live in `tests/unit/backup-schema.test.ts` and build a
    `validBackup()` object, then mutate it. **Whenever you push rows into
    `backup.academies[0]`, you must refresh `backup.counts` with
    `totalCounts(backup.academies)`** or the count check rejects the fixture.
  - Integration tests live in `tests/integration/backup.test.ts`; they use
    `resetDatabase()` before/after each test and `seedData()` to create one
    completed review session plus a note/bookmark/challenge.
  - `tests/unit/backup-schema.test.ts:61-86` is the pattern for a session-row
    test: push a valid session, refresh counts, assert.

## Commands you will need

| Purpose            | Command                                                 | Expected on success                                      |
| ------------------ | ------------------------------------------------------- | -------------------------------------------------------- |
| Dependencies       | `pnpm install --frozen-lockfile`                        | exit 0 (already installed in this workspace)             |
| Unit + integration | `pnpm test`                                             | all tests pass, 0 failed                                 |
| One test file      | `pnpm exec vitest run tests/unit/backup-schema.test.ts` | all tests in the file pass                               |
| One test file      | `pnpm exec vitest run tests/integration/backup.test.ts` | all tests in the file pass                               |
| Typecheck          | `pnpm check`                                            | exit 0, `0 errors`                                       |
| Lint               | `pnpm lint`                                             | exit 0                                                   |
| Format             | `pnpm format:check`                                     | exit 0; if it fails, run `pnpm format` once and re-check |
| Content validation | `pnpm content:validate`                                 | exit 0                                                   |
| Production build   | `pnpm build`                                            | exit 0; `postbuild: … internal links checked`            |

Do not run `pnpm test:e2e` for this plan; it rebuilds the QA site and is not
needed for a schema/export change.

## Scope

**In scope** (the only files you should modify):

- `src/schemas/backup.ts` — relax the session queue requirement and add the
  coherence refinement.
- `tests/unit/backup-schema.test.ts` — add schema acceptance/rejection tests.
- `tests/integration/backup.test.ts` — add the export→reset→import regression.

**Out of scope** (do NOT touch, even though they look related):

- `src/engine/storage/backup.ts` — do not change export/import behavior,
  byte limits, error strings, or the size contract. This plan changes only
  what counts as a valid session.
- `src/islands/ReviewSession.tsx` — do not remove or rewrite `cleanSession`
  (another plan handles session reconciliation). The saved row is legitimate;
  the schema must accept it.
- `src/islands/SettingsPanel.tsx` — do not change backup UI copy.
- `docs/` and `README.md` — document updates are not required for this plan.
- Do not bump `formatVersion`; the wire format does not change.

## Git workflow

- Work on branch `advisor/001-backup-empty-session-export` if the operator
  instructs branching. Do not commit, push, or open a PR unless the operator
  explicitly asks (repository rule in `AGENTS.md`). Leave the changes in the
  working tree and report `git status --short`.
- If a commit is explicitly requested, use one logical commit with a message
  such as `fix: allow completed sessions with an empty backup queue`.

## Steps

### Step 1: Relax `sessionSchema` and add its coherence refinement

Edit `src/schemas/backup.ts`.

1. Change the queue declaration from
   `z.array(queueItemSchema).min(1).max(300)` to
   `z.array(queueItemSchema).max(300)`.
2. Add a `.superRefine(...)` to `sessionSchema` after the object, so the rule
   is expressed once and applies to both export and import:

   ```ts
   const sessionSchema = z
     .strictObject({
       // ... existing fields unchanged ...
       queue: z.array(queueItemSchema).max(300),
       cursor: z.number().int().nonnegative(),
       status: z.enum(['active', 'complete'])
       // ... existing fields unchanged ...
     })
     .superRefine((session, context) => {
       if (session.queue.length > 0) return;
       if (session.status !== 'complete') {
         context.addIssue({
           code: 'custom',
           path: ['queue'],
           message: 'an empty queue is only valid for a completed session'
         });
       }
       if (session.cursor !== 0) {
         context.addIssue({
           code: 'custom',
           path: ['cursor'],
           message: 'a completed session with an empty queue must have cursor 0'
         });
       }
     });
   ```

   Keep the existing `z.ZodIssueCode`-free style if the installed Zod version
   accepts the `'custom'` literal (Zod 4.6.7 does). If TypeScript rejects the
   literal, use `code: z.ZodIssueCode.custom`; do not change the rule.

3. Do not touch `academyBackupSchema`'s `.max(5000)` sessions cap or any other
   schema.

**Verify**:

```sh
pnpm check
```

Expected: exit 0, `0 errors`. A type error here almost always means the
`superRefine` changed the inferred type in a way `academyBackupSchema` cannot
consume; see the STOP conditions.

### Step 2: Add unit tests for the schema contract

Edit `tests/unit/backup-schema.test.ts`, inside
`describe('backup schema and preview', ...)`. Reuse the existing
`validBackup()` helper and its `counts` bookkeeping.

Add these cases (write them as separate `it(...)` blocks):

1. **Accepts a completed session with an empty queue.**
   Push:

   ```ts
   backup.academies[0]!.sessions.push({
     sessionId: 's-empty',
     academyId: 'logos',
     kind: 'review',
     mode: 'scheduled',
     queue: [],
     cursor: 0,
     status: 'complete',
     counts: {
       again: 1,
       hard: 0,
       good: 0,
       easy: 0,
       correct: 0,
       incorrect: 0,
       selfAssessed: 0
     },
     createdAt: 1,
     updatedAt: 2,
     completedAt: 2
   });
   backup.counts = totalCounts(backup.academies);
   expect(validateBackupShape(backup).ok).toBe(true);
   ```

2. **Rejects an empty queue on an active session.** Same object with
   `status: 'active'`; refresh counts; `expect(...ok).toBe(false)`.

3. **Rejects an empty completed queue with a non-zero cursor.** Same object
   with `cursor: 1`; refresh counts; `expect(...ok).toBe(false)`.

Do not duplicate the existing "session cursor outside the queue" test; keep
this focused on empty queues.

**Verify**:

```sh
pnpm exec vitest run tests/unit/backup-schema.test.ts
```

Expected: all tests pass, including the 3 new ones (file count grows from 6
to 9). If the new "accepts" case fails, Step 1's refinement or the counts
refresh is wrong.

### Step 3: Add the export→reset→import regression test

Edit `tests/integration/backup.test.ts`. Use the existing imports and
`seedData()`; `getDb` and `saveSession` are already imported.

Add one test to `describe('backup export and restore', ...)`:

```ts
it('exports and restores a completed session whose queue was emptied by content changes', async () => {
  await seedData();
  const db = getDb();
  const [stored] = await db.sessions.toArray();
  expect(stored).toBeDefined();
  // This is the exact shape ReviewSession.cleanSession persists when every
  // card in a saved queue has been removed from the content.
  await saveSession({ ...stored!, queue: [], cursor: 0, status: 'complete' });

  const backup = await exportBackup({ academyIds: [ACADEMY], scope: 'academy', now: NOW });
  expect(backup.counts.sessions).toBe(1);
  expect(backup.academies[0]?.sessions).toHaveLength(1);
  expect(backup.academies[0]?.sessions[0]?.queue).toEqual([]);
  expect(backup.academies[0]?.sessions[0]?.status).toBe('complete');

  await resetLearningData({ academyIds: [ACADEMY] });
  const restored = await importBackup(backup, {
    target: { kind: 'academy', academyId: ACADEMY },
    allowedAcademyIds: [ACADEMY],
    now: NOW + 1000
  });
  expect(restored.restoredAcademies).toEqual([ACADEMY]);

  const rows = await db.sessions.toArray();
  expect(rows).toHaveLength(1);
  expect(rows[0]?.queue).toEqual([]);
  expect(rows[0]?.status).toBe('complete');
  expect(rows[0]?.cursor).toBe(0);
});
```

Do not weaken the existing rollback or collision tests.

**Verify**:

```sh
pnpm exec vitest run tests/integration/backup.test.ts
```

Expected: all tests pass, including the new one (file count grows from 6 to 7).
Before Step 1 this test must fail at `exportBackup` with
`ساختار پشتیبان داخلی معتبر نیست`; after Step 1 it passes. If it passes for a
different reason, inspect the export path.

### Step 4: Run the full gates

**Verify**:

```sh
pnpm format:check
pnpm format        # only if the previous command failed
pnpm check
pnpm lint
pnpm test
pnpm content:validate
pnpm build
```

Expected: every command exits 0. `pnpm test` reports more than the current 41
tests and 0 failures. `pnpm build` ends with the postbuild summary line
(`… offline manifests generated, … internal links checked`).

## Test plan

- **Unit (new, `tests/unit/backup-schema.test.ts`)**: completed/empty/cursor-0
  accepted; active/empty rejected; completed/empty/cursor-1 rejected.
- **Integration (new, `tests/integration/backup.test.ts`)**: the real
  production shape survives `exportBackup` → `resetLearningData` →
  `importBackup` with the empty queue and complete status intact.
- **Existing suites as regression**: all 41 current tests must still pass,
  especially `rejects session cursors outside the queue` and the backup
  collision/rollback cases.
- **Model the new integration test on** the existing round-trip test at
  `tests/integration/backup.test.ts:100-126` (same `seedData`, `exportBackup`,
  `resetLearningData`, `importBackup` sequence).

## Done criteria

All must hold:

- [ ] `pnpm check` exits 0 with `0 errors`.
- [ ] `pnpm lint` exits 0.
- [ ] `pnpm format:check` exits 0.
- [ ] `pnpm test` exits 0; the three new schema tests and the new export/import
      test exist and pass.
- [ ] `grep -n "queue: z.array(queueItemSchema)" src/schemas/backup.ts` shows
      `.max(300)` and no `.min(1)`.
- [ ] `pnpm content:validate` exits 0.
- [ ] `pnpm build` exits 0.
- [ ] No files outside the three in-scope files are modified (check
      `git status --short`; all pre-existing `??` entries remain, nothing new
      outside `plans/`).
- [ ] `plans/README.md` status row for 001 updated to `DONE` (or left for the
      reviewer if they said they maintain the index).

## STOP conditions

Stop and report (do not improvise) if:

- Any drift-check command does not match the "Current state" excerpts.
- `pnpm check` fails because `sessionSchema`'s inferred type is no longer
  usable by `academyBackupSchema`, and the `z.ZodIssueCode.custom` fallback
  does not fix it. Report the exact error; do not switch to a plain
  `z.object` or remove strictness.
- An existing test expects an empty-queue session to be rejected for a reason
  other than `cursor > queue.length`. Report which test and why before
  changing it; the security intent of the original schema must be preserved.
- You discover a code path that stores an empty queue with `status: 'active'`
  (not just `cleanSession`'s completed row). That would be a different bug;
  stop rather than broadening the schema.
- `pnpm test` produces failures outside the two touched test files.

## Maintenance notes

- Any future session pruning/retention feature must preserve the invariant:
  **an empty queue is only valid on a completed session with cursor 0.**
  `validateBackupShape` still rejects `cursor > queue.length` independently.
- If the backup `formatVersion` is ever bumped, this allowance must be carried
  into the new schema and the migration must keep existing empty completed
  sessions importable. Users may already have such rows in IndexedDB.
- Reviewers should scrutinize that the change does not make `status: 'active'`
  with an empty queue importable: the review UI would treat it as a resumable
  session with no current card and could dead-end. The superRefine is the
  guard.
- Deferred follow-up: the export failure still surfaces as a generic storage
  message for _other_ invalid rows. Better error attribution was deliberately
  left out of this plan to keep the diff small.
