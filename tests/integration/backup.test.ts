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
  MAX_BACKUP_BYTES,
  planRestore,
  previewBackup,
  resetLearningData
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
