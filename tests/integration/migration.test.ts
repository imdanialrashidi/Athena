import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { AthenaDB } from '../../src/engine/storage/db';

const databases: string[] = [];

afterEach(async () => {
  for (const name of databases.splice(0)) {
    await Dexie.delete(name);
  }
});

describe('IndexedDB migration', () => {
  it('opens a version-1 database at the current version and preserves records by primary key', async () => {
    const name = `athena-migration-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    databases.push(name);
    const legacy = new Dexie(name);
    legacy.version(1).stores({
      preferences: 'key',
      reviewStates: '[academyId+cardId]',
      reviewEvents: 'eventId',
      attempts: 'attemptId',
      sessions: 'sessionId',
      bookmarks: '[academyId+contentId]',
      notes: 'noteId',
      challenges: '[academyId+challengeId]'
    });
    await legacy.open();
    await legacy.table('reviewStates').put({
      academyId: 'logos',
      cardId: 'card-1',
      dueAt: 1_780_000_000_000,
      updatedAt: 1_780_000_000_000,
      state: {
        cardId: 'card-1',
        dueAt: new Date(1_780_000_000_000).toISOString(),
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
    await legacy.table('notes').put({
      noteId: 'note-1',
      academyId: 'logos',
      contentId: 'logos.logic.argument',
      kind: 'note',
      text: 'قبل از مهاجرت',
      createdAt: 1,
      updatedAt: 2
    });
    legacy.close();

    const upgraded = new AthenaDB(name);
    await upgraded.open();
    expect(upgraded.verno).toBe(3);
    const state = await upgraded.reviewStates.get(['logos', 'card-1']);
    expect(state?.cardId).toBe('card-1');
    expect(state?.state.reps).toBe(1);
    const notes = await upgraded.notes.where('academyId').equals('logos').toArray();
    expect(notes[0]?.text).toBe('قبل از مهاجرت');
    // The new drafts table exists and is empty after the upgrade.
    expect(await upgraded.drafts.count()).toBe(0);
    await upgraded.drafts.put({
      draftId: 'practice:s1:e1',
      academyId: 'logos',
      scope: 'practice',
      sessionId: 's1',
      exerciseId: 'e1',
      revision: 'r1',
      stepIndex: 0,
      answers: {},
      feedbackShown: [],
      updatedAt: 3
    });
    expect(await upgraded.drafts.count()).toBe(1);
    upgraded.close();
  });
});

describe('version-3 repair', () => {
  it('repairs an impossible active session so it stays exportable', async () => {
    const name = `athena-migration-repair-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    databases.push(name);
    const legacy = new Dexie(name);
    legacy.version(2).stores({
      preferences: 'key, academyId, updatedAt',
      reviewStates: '[academyId+cardId], academyId, dueAt, updatedAt',
      reviewEvents:
        'eventId, academyId, [academyId+timestamp], [academyId+cardId], sessionId, timestamp',
      attempts:
        'attemptId, academyId, [academyId+timestamp], [academyId+exerciseId], sessionId, timestamp',
      sessions: 'sessionId, academyId, [academyId+kind], [academyId+status], updatedAt',
      bookmarks: '[academyId+contentId], academyId, createdAt',
      notes: 'noteId, academyId, [academyId+contentId], updatedAt',
      challenges: '[academyId+challengeId], academyId, updatedAt',
      meta: 'key, updatedAt'
    });
    await legacy.open();
    const row = {
      sessionId: 'broken-session',
      academyId: 'logos',
      kind: 'review',
      mode: 'scheduled',
      queue: [
        { kind: 'review', cardId: 'card-1', origin: 'new' },
        { kind: 'review', cardId: 'card-1', origin: 'due' }
      ],
      cursor: 2,
      status: 'active',
      counts: { again: 0, hard: 0, good: 1, easy: 0, correct: 0, incorrect: 0, selfAssessed: 0 },
      createdAt: 1,
      updatedAt: 2
    };
    await legacy.table('sessions').put(row);
    legacy.close();

    const upgraded = new AthenaDB(name);
    await upgraded.open();
    const repaired = await upgraded.sessions.get('broken-session');
    expect(repaired?.status).toBe('complete');
    expect(repaired?.queue).toHaveLength(1);
    expect(repaired?.cursor).toBe(1);
    upgraded.close();
  });
});
