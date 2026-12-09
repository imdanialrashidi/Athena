import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSession } from '../../src/engine/learning/session';
import { createTestAdapter } from '../../src/engine/review/fsrs';
import { closeDatabase, getDb } from '../../src/engine/storage/db';
import {
  commitAttempt,
  commitReview,
  getAttempts,
  getBookmarks,
  getChallenges,
  getNotes,
  getPreferences,
  getReviewEvents,
  getReviewStates,
  getReviewState,
  getSession,
  saveNote,
  savePreferences,
  saveSession,
  setChallengeState,
  toggleBookmark
} from '../../src/engine/storage/repository';
import {
  applyRestore,
  backupBytes,
  exportBackup,
  importBackup,
  listRestorePoints,
  MAX_BACKUP_BYTES,
  planLegacyExtraction,
  planRestore,
  previewBackup,
  resetLearningData,
  restoreFromPoint
} from '../../src/engine/storage/backup';
import { totalCounts, type BackupFile } from '../../src/schemas/backup';

const NOW = new Date(2026, 5, 10, 12, 0, 0).getTime();
const ACADEMY = 'logos';
const BETA_NOTE_TEXT = 'یادداشت آکادمی دوم که نباید تغییر کند';

async function resetDatabase(): Promise<void> {
  closeDatabase();
  await new Promise<void>((resolve) => {
    const request = indexedDB.deleteDatabase('athena');
    request.onsuccess = () => resolve();
    request.onerror = () => resolve();
    request.onblocked = () => resolve();
  });
}

function backupWithNotes(noteCount: number): BackupFile {
  // One text allocation shared by every note keeps the fixture's memory
  // bounded while its serialized size crosses the byte contract.
  const text = 'x'.repeat(12_000);
  return {
    formatVersion: 1,
    appId: 'athena',
    exportedAt: new Date(NOW).toISOString(),
    scope: 'academy',
    academies: [
      {
        academyId: ACADEMY,
        preferences: null,
        reviewStates: [],
        reviewEvents: [],
        attempts: [],
        sessions: [],
        bookmarks: [],
        notes: Array.from({ length: noteCount }, (_, index) => ({
          noteId: `note-big-${index}`,
          academyId: ACADEMY,
          contentId: 'logos.logic.argument',
          kind: 'note' as const,
          text,
          createdAt: NOW,
          updatedAt: NOW
        })),
        challenges: []
      }
    ],
    counts: {
      preferences: 0,
      reviewStates: 0,
      reviewEvents: 0,
      attempts: 0,
      sessions: 0,
      bookmarks: 0,
      notes: noteCount,
      challenges: 0
    }
  };
}

async function seedData(): Promise<void> {
  const adapter = await createTestAdapter();
  await savePreferences(ACADEMY, { dailyMinutes: 20, newCardsPerDay: 5 });
  const session = createSession({
    academyId: ACADEMY,
    kind: 'review',
    mode: 'scheduled',
    queue: [{ kind: 'review', cardId: 'card-1', origin: 'new' }],
    now: NOW,
    idFactory: () => 'backup-session'
  });
  await saveSession(session);
  const next = adapter.review(adapter.newState('card-1', new Date(NOW)), 'good', new Date(NOW));
  await commitReview({
    academyId: ACADEMY,
    sessionId: session.sessionId,
    cardId: 'card-1',
    rating: 'good',
    mode: 'scheduled',
    now: NOW,
    expectedCursor: 0,
    expectedStateUpdatedAt: null,
    nextState: next.state
  });
  const note = await saveNote({
    academyId: ACADEMY,
    contentId: 'logos.logic.argument',
    kind: 'note',
    text: 'یادداشت پشتیبان',
    now: NOW
  });
  await toggleBookmark({
    academyId: ACADEMY,
    contentId: 'logos.logic.argument',
    type: 'concept',
    title: 'ساختار استدلال',
    url: 'learn/concept/argument/',
    createdAt: NOW
  });
  await setChallengeState({
    academyId: ACADEMY,
    challengeId: 'logos.challenge.audit-headline',
    status: 'done',
    reflection: 'بازنگری چالش',
    now: NOW
  });
  expect(note.noteId).toMatch(/^note:/);
}

interface BetaRows {
  eventId: string;
  attemptId: string;
  sessionId: string;
  noteId: string;
}

async function seedBetaRows(): Promise<BetaRows> {
  const adapter = await createTestAdapter();
  const session = createSession({
    academyId: 'beta',
    kind: 'review',
    mode: 'scheduled',
    queue: [{ kind: 'review', cardId: 'beta-card', origin: 'new' }],
    now: NOW,
    idFactory: () => 'beta-session'
  });
  await saveSession(session);
  const next = adapter.review(adapter.newState('beta-card', new Date(NOW)), 'good', new Date(NOW));
  await commitReview({
    academyId: 'beta',
    sessionId: session.sessionId,
    cardId: 'beta-card',
    rating: 'good',
    mode: 'scheduled',
    now: NOW,
    expectedCursor: 0,
    expectedStateUpdatedAt: null,
    nextState: next.state
  });
  const note = await saveNote({
    academyId: 'beta',
    contentId: 'beta.notes.one',
    kind: 'note',
    text: BETA_NOTE_TEXT,
    now: NOW
  });
  const attempt = await commitAttempt({
    attemptId: 'beta-attempt',
    academyId: 'beta',
    exerciseId: 'beta-exercise-1',
    mode: 'practice',
    response: ['پاسخ'],
    correct: true,
    now: NOW
  });
  expect(attempt.status).toBe('committed');
  return {
    eventId: 'review:beta-session:beta-card',
    attemptId: 'beta-attempt',
    sessionId: 'beta-session',
    noteId: note.noteId
  };
}

function craftedSession(sessionId: string) {
  return createSession({
    academyId: ACADEMY,
    kind: 'review',
    mode: 'scheduled',
    queue: [{ kind: 'review', cardId: 'card-1', origin: 'new' }],
    now: NOW,
    idFactory: () => sessionId
  });
}

function craftedAttempt(attemptId: string, sessionId?: string) {
  return {
    attemptId,
    academyId: ACADEMY,
    exerciseId: 'exercise-1',
    mode: 'practice' as const,
    ...(sessionId ? { sessionId } : {}),
    response: ['پاسخ'],
    correct: null,
    timestamp: NOW
  };
}

const COLLISION_CASES: Array<{
  name: string;
  craft: (backup: BackupFile, beta: BetaRows) => void;
}> = [
  {
    name: 'a review event id',
    craft: (backup, beta) => {
      backup.academies[0]!.reviewEvents[0]!.eventId = beta.eventId;
    }
  },
  {
    name: 'an attempt id',
    craft: (backup, beta) => {
      backup.academies[0]!.attempts = [craftedAttempt(beta.attemptId)];
    }
  },
  {
    name: 'a session id',
    craft: (backup, beta) => {
      backup.academies[0]!.sessions = [craftedSession(beta.sessionId)];
    }
  },
  {
    name: 'a note id',
    craft: (backup, beta) => {
      backup.academies[0]!.notes[0]!.noteId = beta.noteId;
    }
  },
  {
    name: 'an attempt pointing at another academy session',
    craft: (backup, beta) => {
      backup.academies[0]!.attempts = [craftedAttempt('crafted-attempt', beta.sessionId)];
    }
  }
];

beforeEach(async () => {
  await resetDatabase();
});

afterEach(async () => {
  vi.restoreAllMocks();
  await resetDatabase();
});

describe('backup export and restore', () => {
  it('round-trips a full academy scope and preserves records after replace', async () => {
    await seedData();
    const backup = await exportBackup({ academyIds: [ACADEMY], scope: 'academy', now: NOW });
    expect(backup.counts.reviewStates).toBe(1);
    expect(backup.counts.notes).toBe(1);
    expect(backup.counts.bookmarks).toBe(1);
    expect(backup.counts.challenges).toBe(1);

    await resetLearningData({ academyIds: [ACADEMY] });
    expect(await getReviewStates(ACADEMY)).toHaveLength(0);
    expect(await getNotes(ACADEMY)).toHaveLength(0);
    expect(await getPreferences(ACADEMY)).toBeDefined();

    const restored = await importBackup(backup, {
      target: { kind: 'academy', academyId: ACADEMY },
      allowedAcademyIds: [ACADEMY],
      now: NOW + 1000
    });
    expect(restored.restoredAcademies).toEqual([ACADEMY]);
    expect(await getReviewStates(ACADEMY)).toHaveLength(1);
    expect(await getReviewEvents(ACADEMY)).toHaveLength(1);
    expect((await getReviewState(ACADEMY, 'card-1'))?.cardId).toBe('card-1');
    expect((await getNotes(ACADEMY))[0]?.text).toBe('یادداشت پشتیبان');
    expect(await getBookmarks(ACADEMY)).toHaveLength(1);
    expect((await getChallenges(ACADEMY))[0]?.status).toBe('done');
    expect((await getPreferences(ACADEMY))?.dailyMinutes).toBe(20);
  });

  it('plans the same target rules the transaction applies', async () => {
    await seedData();
    const academyBackup = await exportBackup({
      academyIds: [ACADEMY],
      scope: 'academy',
      now: NOW
    });
    expect(previewBackup(academyBackup, [ACADEMY]).ok).toBe(true);

    const matching = planRestore(academyBackup, {
      target: { kind: 'academy', academyId: ACADEMY },
      allowedAcademyIds: [ACADEMY]
    });
    expect(matching.ok).toBe(true);
    expect(
      planRestore(academyBackup, {
        target: { kind: 'all' },
        allowedAcademyIds: [ACADEMY]
      })
    ).toMatchObject({ ok: false });
    expect(
      planRestore(academyBackup, {
        target: { kind: 'academy', academyId: 'beta' },
        allowedAcademyIds: [ACADEMY, 'beta']
      })
    ).toMatchObject({ ok: false });

    if (matching.ok) {
      const applied = await applyRestore(matching.plan, { now: NOW + 1000 });
      expect(applied.restoredAcademies).toEqual([ACADEMY]);
      expect(applied.backup).toEqual(academyBackup);
      expect((await getReviewStates(ACADEMY)).length).toBe(1);
    }

    const fullBackup = await exportBackup({
      academyIds: [ACADEMY],
      scope: 'all',
      now: NOW
    });
    expect(
      planRestore(fullBackup, {
        target: { kind: 'all' },
        allowedAcademyIds: [ACADEMY]
      }).ok
    ).toBe(true);
    expect(
      planRestore(fullBackup, {
        target: { kind: 'academy', academyId: ACADEMY },
        allowedAcademyIds: [ACADEMY]
      }).ok
    ).toBe(false);
  });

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

  it('exports a completed session whose queue was shortened by content removal', async () => {
    await seedData();
    const db = getDb();
    const [stored] = await db.sessions.toArray();
    // Reconciling removed content shifts the cursor back while the historical
    // counts stay on the row; this must remain restorable.
    await saveSession({
      ...stored!,
      queue: [stored!.queue[0]!],
      cursor: 1,
      status: 'complete',
      counts: { ...stored!.counts, good: 2 }
    });
    const backup = await exportBackup({ academyIds: [ACADEMY], scope: 'academy', now: NOW });
    expect(backup.academies[0]?.sessions[0]?.counts.good).toBe(2);
    expect(previewBackup(backup, [ACADEMY]).ok).toBe(true);
  });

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

  it('rejects an invalid backup before mutating existing data', async () => {
    await seedData();
    const before = (await getNotes(ACADEMY))[0]?.text;
    const invalid = {
      formatVersion: 1,
      appId: 'athena',
      exportedAt: new Date().toISOString(),
      scope: 'academy',
      academies: [],
      counts: {
        preferences: 0,
        reviewStates: 0,
        reviewEvents: 0,
        attempts: 0,
        sessions: 0,
        bookmarks: 0,
        notes: 0,
        challenges: 0
      }
    };
    await expect(
      importBackup(invalid, {
        target: { kind: 'academy', academyId: ACADEMY },
        allowedAcademyIds: [ACADEMY]
      })
    ).rejects.toThrow();
    expect((await getNotes(ACADEMY))[0]?.text).toBe(before);
  });

  it('rejects unknown academy ids in preview and wrong-scope targets', async () => {
    await seedData();
    const backup = await exportBackup({ academyIds: [ACADEMY], scope: 'academy', now: NOW });
    const unknown = {
      ...backup,
      academies: [{ ...backup.academies[0], academyId: 'unknown' }]
    };
    expect(previewBackup(unknown, ['logos', 'beta']).ok).toBe(false);
    await expect(
      importBackup(backup, {
        target: { kind: 'all' },
        allowedAcademyIds: ['logos', 'beta'],
        now: NOW
      })
    ).rejects.toThrow();
    expect(await getReviewStates(ACADEMY)).toHaveLength(1);
  });

  it.each(COLLISION_CASES)('rejects a crafted logos file colliding on $name', async ({ craft }) => {
    await seedData();
    const beta = await seedBetaRows();
    const backup = await exportBackup({ academyIds: [ACADEMY], scope: 'academy', now: NOW });
    const crafted = structuredClone(backup);
    craft(crafted, beta);
    crafted.counts = totalCounts(crafted.academies);

    await expect(
      importBackup(crafted, {
        target: { kind: 'academy', academyId: ACADEMY },
        allowedAcademyIds: [ACADEMY, 'beta'],
        now: NOW + 100
      })
    ).rejects.toThrow(/تداخل|آکادمی دیگری/);

    // Neither academy's rows may be replaced or advanced by the rejected import.
    expect((await getNotes('beta'))[0]?.text).toBe(BETA_NOTE_TEXT);
    expect(await getReviewEvents('beta')).toHaveLength(1);
    expect(await getAttempts('beta')).toHaveLength(1);
    expect((await getSession(beta.sessionId))?.cursor).toBe(1);
    expect((await getNotes(ACADEMY))[0]?.text).toBe('یادداشت پشتیبان');
  });

  it('rejects a preference key that belongs to another academy', async () => {
    await seedData();
    const backup = await exportBackup({ academyIds: [ACADEMY], scope: 'academy', now: NOW });
    const crafted = structuredClone(backup);
    crafted.academies[0]!.preferences!.key = 'academy:beta';
    expect(previewBackup(crafted, [ACADEMY, 'beta']).ok).toBe(false);
    await expect(
      importBackup(crafted, {
        target: { kind: 'academy', academyId: ACADEMY },
        allowedAcademyIds: [ACADEMY, 'beta'],
        now: NOW + 100
      })
    ).rejects.toThrow(/کلید تنظیمات/);
    expect((await getPreferences(ACADEMY))?.key).toBe('academy:logos');
  });

  it('rolls back the transaction when a write fails mid-restore', async () => {
    await seedData();
    const backup = await exportBackup({ academyIds: [ACADEMY], scope: 'academy', now: NOW });
    const existingNote = (await getNotes(ACADEMY))[0]!;
    await saveNote({
      noteId: existingNote.noteId,
      academyId: ACADEMY,
      contentId: existingNote.contentId,
      kind: existingNote.kind,
      text: 'نسخهٔ فعلی که باید بماند',
      now: NOW + 10
    });
    const db = getDb();
    const spy = vi
      .spyOn(db.notes, 'bulkPut')
      .mockRejectedValueOnce(new Error('simulated disk failure'));
    await expect(
      importBackup(backup, {
        target: { kind: 'academy', academyId: ACADEMY },
        allowedAcademyIds: [ACADEMY],
        now: NOW + 20
      })
    ).rejects.toThrow();
    spy.mockRestore();
    expect((await getNotes(ACADEMY))[0]?.text).toBe('نسخهٔ فعلی که باید بماند');
    expect(await getReviewStates(ACADEMY)).toHaveLength(1);
  });

  it('enforces the 20 MB restore guard in preview and import without touching rows', async () => {
    await seedData();
    const existingNote = (await getNotes(ACADEMY))[0]?.text;
    const under = backupWithNotes(1600);
    expect(backupBytes(under)).toBeLessThan(MAX_BACKUP_BYTES);
    const accepted = previewBackup(under, [ACADEMY]);
    expect(accepted.ok).toBe(true);

    const over = backupWithNotes(1750);
    expect(backupBytes(over)).toBeGreaterThan(MAX_BACKUP_BYTES);
    const rejected = previewBackup(over, [ACADEMY]);
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) expect(rejected.error).toContain('۲۰ مگابایت');

    await expect(
      importBackup(over, {
        target: { kind: 'academy', academyId: ACADEMY },
        allowedAcademyIds: [ACADEMY],
        now: NOW + 1000
      })
    ).rejects.toThrow(/۲۰ مگابایت/);
    expect((await getNotes(ACADEMY))[0]?.text).toBe(existingNote);
    expect(await getReviewStates(ACADEMY)).toHaveLength(1);
  });
});

describe('replacement safety', () => {
  function twoCardSession(sessionId: string) {
    return createSession({
      academyId: ACADEMY,
      kind: 'review',
      mode: 'scheduled',
      queue: [
        { kind: 'review', cardId: 'card-1', origin: 'new' },
        { kind: 'review', cardId: 'card-2', origin: 'new' }
      ],
      now: NOW,
      idFactory: () => sessionId
    });
  }

  it('exports one consistent snapshot while reviews commit', async () => {
    const adapter = await createTestAdapter();
    const session = twoCardSession('snapshot-session');
    await saveSession(session);

    const exporting = exportBackup({ academyIds: [ACADEMY], scope: 'academy', now: NOW });
    const first = await commitReview({
      academyId: ACADEMY,
      sessionId: session.sessionId,
      cardId: 'card-1',
      rating: 'good',
      mode: 'scheduled',
      now: NOW + 1,
      expectedCursor: 0,
      expectedStateUpdatedAt: null,
      nextState: adapter.review(adapter.newState('card-1', new Date(NOW)), 'good', new Date(NOW))
        .state
    });
    expect(first.status).toBe('committed');
    if (first.status !== 'committed') return;
    const second = await commitReview({
      academyId: ACADEMY,
      sessionId: session.sessionId,
      cardId: 'card-2',
      rating: 'good',
      mode: 'scheduled',
      now: NOW + 2,
      expectedCursor: first.session.cursor,
      expectedStateUpdatedAt: null,
      nextState: adapter.review(adapter.newState('card-2', new Date(NOW)), 'good', new Date(NOW))
        .state
    });
    expect(second.status).toBe('committed');

    const backup = await exporting;
    const academy = backup.academies[0]!;
    const scheduled = academy.reviewEvents.filter((event) => event.mode === 'scheduled');
    const sessionRow = academy.sessions.find((row) => row.sessionId === session.sessionId);
    expect(sessionRow).toBeDefined();
    // Event, FSRS state and cursor are either all from before or all from
    // after each commit; a torn snapshot would violate one of these relations.
    expect(academy.reviewStates).toHaveLength(new Set(scheduled.map((event) => event.cardId)).size);
    expect(sessionRow!.cursor).toBe(scheduled.length);
    expect([0, 1, 2]).toContain(sessionRow!.cursor);
    expect(backup.counts.reviewEvents).toBe(academy.reviewEvents.length);
  });

  it('refuses replacement when another write lands after the snapshot, then restores the point', async () => {
    await seedData();
    const backup = await exportBackup({ academyIds: [ACADEMY], scope: 'academy', now: NOW });
    const planned = planRestore(backup, {
      target: { kind: 'academy', academyId: ACADEMY },
      allowedAcademyIds: [ACADEMY]
    });
    expect(planned.ok).toBe(true);
    if (!planned.ok) return;

    await expect(
      applyRestore(planned.plan, {
        now: NOW + 100,
        beforeCommit: async () => {
          await saveNote({
            academyId: ACADEMY,
            contentId: 'logos.logic.argument',
            kind: 'note',
            text: 'نوشتهٔ تب دوم',
            now: NOW + 99
          });
        }
      })
    ).rejects.toThrow(/تغییر کرده/);

    // Nothing was replaced: both the original and the concurrent note exist.
    const afterFailure = await getNotes(ACADEMY);
    expect(afterFailure.map((note) => note.text)).toEqual(
      expect.arrayContaining(['یادداشت پشتیبان', 'نوشتهٔ تب دوم'])
    );
    const points = await listRestorePoints();
    expect(points).toHaveLength(1);
    const point = points[0]!;

    // The pre-image is a usable recovery artifact.
    await restoreFromPoint(point.id, { allowedAcademyIds: [ACADEMY], now: NOW + 200 });
    const restored = await getNotes(ACADEMY);
    expect(restored.map((note) => note.text)).toEqual(['یادداشت پشتیبان']);
    expect(await getReviewStates(ACADEMY)).toHaveLength(1);
    expect(await listRestorePoints()).toHaveLength(2);
  });

  it('extracts one academy from a historical single-academy full file without touching the other', async () => {
    await seedData();
    const beta = await seedBetaRows();
    const legacyFull = await exportBackup({
      academyIds: [ACADEMY],
      scope: 'all',
      now: NOW
    });

    // Strict rules still reject this file as a full replacement.
    expect(
      planRestore(legacyFull, {
        target: { kind: 'all' },
        allowedAcademyIds: [ACADEMY, 'beta']
      })
    ).toMatchObject({ ok: false });
    expect(
      planRestore(legacyFull, {
        target: { kind: 'academy', academyId: ACADEMY },
        allowedAcademyIds: [ACADEMY, 'beta']
      })
    ).toMatchObject({ ok: false });

    const extraction = planLegacyExtraction(legacyFull, {
      academyId: ACADEMY,
      allowedAcademyIds: [ACADEMY, 'beta']
    });
    expect(extraction.ok).toBe(true);
    if (!extraction.ok) return;

    await resetLearningData({ academyIds: [ACADEMY] });
    await applyRestore(extraction.plan, { now: NOW + 300 });

    expect(await getNotes(ACADEMY)).toHaveLength(1);
    // The other academy's rows are byte-for-byte untouched.
    expect((await getNotes('beta'))[0]?.text).toBe(BETA_NOTE_TEXT);
    expect(await getReviewEvents('beta')).toHaveLength(1);
    expect(await getAttempts('beta')).toHaveLength(1);
    expect((await getSession(beta.sessionId))?.cursor).toBe(1);
  });
});

describe('writer and backup contract agreement', () => {
  it('stores writer boundaries that export and import accept', async () => {
    await seedData();
    const challenge = await setChallengeState({
      academyId: ACADEMY,
      challengeId: 'logos.challenge.boundary',
      status: 'started',
      reflection: 'ر'.repeat(8_010),
      now: NOW
    });
    expect(challenge.reflection).toHaveLength(8_000);

    const note = await saveNote({
      academyId: ACADEMY,
      contentId: 'logos.logic.argument',
      kind: 'note',
      text: 'ن'.repeat(12_010),
      now: NOW
    });
    expect(note.text).toHaveLength(12_000);

    await toggleBookmark({
      academyId: ACADEMY,
      contentId: 'logos.logic.boundary',
      type: 'concept',
      title: 'ع'.repeat(340),
      url: 'learn/concept/boundary/',
      createdAt: NOW
    });
    const bookmark = (await getBookmarks(ACADEMY)).find(
      (row) => row.contentId === 'logos.logic.boundary'
    );
    expect(bookmark?.title).toHaveLength(300);

    const backup = await exportBackup({ academyIds: [ACADEMY], scope: 'academy', now: NOW });
    expect(previewBackup(backup, [ACADEMY]).ok).toBe(true);
    await resetLearningData({ academyIds: [ACADEMY] });
    await importBackup(backup, {
      target: { kind: 'academy', academyId: ACADEMY },
      allowedAcademyIds: [ACADEMY],
      now: NOW + 1
    });
    expect((await getNotes(ACADEMY)).find((row) => row.noteId === note.noteId)?.text).toHaveLength(
      12_000
    );
    expect((await getChallenges(ACADEMY)).length).toBeGreaterThan(0);
  });

  it('keeps a legacy over-limit challenge reflection importable without truncating it', async () => {
    await seedData();
    const backup = await exportBackup({ academyIds: [ACADEMY], scope: 'academy', now: NOW });
    const legacyText = 'ل'.repeat(9_000);
    const crafted = structuredClone(backup);
    crafted.academies[0]!.challenges[0]!.reflection = legacyText;
    expect(previewBackup(crafted, [ACADEMY]).ok).toBe(true);
    await resetLearningData({ academyIds: [ACADEMY] });
    await importBackup(crafted, {
      target: { kind: 'academy', academyId: ACADEMY },
      allowedAcademyIds: [ACADEMY],
      now: NOW + 1
    });
    expect((await getChallenges(ACADEMY))[0]?.reflection).toHaveLength(9_000);
  });

  it.each([
    {
      name: 'an active session at the end of its queue',
      craft: (session: ReturnType<typeof craftedSession>) => ({ ...session, cursor: 1 })
    },
    {
      name: 'a session whose kind and queue disagree',
      craft: (session: ReturnType<typeof craftedSession>) => ({
        ...session,
        queue: [{ kind: 'exercise' as const, exerciseId: 'exercise-1' }]
      })
    },
    {
      name: 'a duplicate queue item',
      craft: (session: ReturnType<typeof craftedSession>) => ({
        ...session,
        queue: [
          { kind: 'review' as const, cardId: 'card-1', origin: 'new' as const },
          { kind: 'review' as const, cardId: 'card-1', origin: 'due' as const }
        ]
      })
    },
    {
      name: 'a completed session that is not at its end',
      craft: (session: ReturnType<typeof craftedSession>) => ({
        ...session,
        queue: [
          { kind: 'review' as const, cardId: 'card-1', origin: 'new' as const },
          { kind: 'review' as const, cardId: 'card-2', origin: 'new' as const }
        ],
        status: 'complete' as const,
        cursor: 1
      })
    }
  ])('rejects $name before any write', async ({ craft }) => {
    await seedData();
    const backup = await exportBackup({ academyIds: [ACADEMY], scope: 'academy', now: NOW });
    const session = craftedSession('invalid-session');
    const invalid: BackupFile = {
      ...backup,
      academies: [
        {
          ...backup.academies[0]!,
          sessions: [craft(session) as never]
        }
      ]
    };
    invalid.counts = totalCounts(invalid.academies);
    expect(previewBackup(invalid, [ACADEMY]).ok).toBe(false);
    await expect(
      importBackup(invalid, {
        target: { kind: 'academy', academyId: ACADEMY },
        allowedAcademyIds: [ACADEMY],
        now: NOW + 1
      })
    ).rejects.toThrow();
    expect((await getNotes(ACADEMY))[0]?.text).toBe('یادداشت پشتیبان');
  });

  it('rejects a cross-academy session reference inside one file', async () => {
    await seedData();
    const beta = await seedBetaRows();
    const full = await exportBackup({ academyIds: [ACADEMY, 'beta'], scope: 'all', now: NOW });
    const crafted = structuredClone(full);
    const logoAcademy = crafted.academies.find((academy) => academy.academyId === ACADEMY)!;
    const betaAcademy = crafted.academies.find((academy) => academy.academyId === 'beta')!;
    expect(betaAcademy.sessions.some((session) => session.sessionId === beta.sessionId)).toBe(true);
    logoAcademy.attempts = [
      {
        attemptId: 'cross-attempt',
        academyId: ACADEMY,
        exerciseId: 'exercise-1',
        mode: 'practice',
        sessionId: beta.sessionId,
        response: ['x'],
        correct: true,
        timestamp: NOW
      }
    ];
    crafted.counts = totalCounts(crafted.academies);
    expect(previewBackup(crafted, [ACADEMY, 'beta']).ok).toBe(false);
  });

  it('refuses to export a row that the importer would reject', async () => {
    await seedData();
    const db = getDb();
    const [stored] = await db.sessions.toArray();
    await db.sessions.put({ ...stored!, status: 'active', cursor: stored!.queue.length });
    await expect(
      exportBackup({ academyIds: [ACADEMY], scope: 'academy', now: NOW })
    ).rejects.toThrow(/ساختار پشتیبان داخلی/);
  });
});
