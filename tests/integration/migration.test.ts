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
  it('opens a version-1 database at version 2 and preserves records by primary key', async () => {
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
    expect(upgraded.verno).toBe(2);
    const state = await upgraded.reviewStates.get(['logos', 'card-1']);
    expect(state?.cardId).toBe('card-1');
    expect(state?.state.reps).toBe(1);
    const notes = await upgraded.notes.where('academyId').equals('logos').toArray();
    expect(notes[0]?.text).toBe('قبل از مهاجرت');
    upgraded.close();
  });
});
