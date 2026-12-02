import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createSession } from '../../src/engine/learning/session';
import { createTestAdapter } from '../../src/engine/review/fsrs';
import { closeDatabase } from '../../src/engine/storage/db';
import {
  commitAttempt,
  commitReview,
  getAttempts,
  getBookmarks,
  getNoteForContent,
  getNotes,
  getPreferences,
  getReviewEvents,
  getReviewState,
  getReviewStates,
  getSession,
  isBookmarked,
  saveNote,
  savePreferences,
  saveSession,
  setAttemptSelfRating,
  toggleBookmark
} from '../../src/engine/storage/repository';

const NOW = new Date(2026, 5, 10, 12, 0, 0).getTime();

async function resetDatabase(): Promise<void> {
  closeDatabase();
  await new Promise<void>((resolve) => {
    const request = indexedDB.deleteDatabase('athena');
    request.onsuccess = () => resolve();
    request.onerror = () => resolve();
    request.onblocked = () => resolve();
  });
}

function reviewSession(queue: Array<{ cardId: string }>, id = 'session-1') {
  return createSession({
    academyId: 'logos',
    kind: 'review',
    mode: 'scheduled',
    queue: queue.map((item) => ({
      kind: 'review' as const,
      cardId: item.cardId,
      origin: 'new' as const
    })),
    now: NOW,
    idFactory: () => id
  });
}

beforeEach(async () => {
  await resetDatabase();
});

afterEach(async () => {
  await resetDatabase();
});

describe('storage transactions and academy isolation', () => {
  it('persists preferences per academy', async () => {
    await savePreferences('logos', { dailyMinutes: 22, newCardsPerDay: 4 });
    const preferences = await getPreferences('logos');
    expect(preferences).toMatchObject({ academyId: 'logos', dailyMinutes: 22, newCardsPerDay: 4 });
    expect(await getPreferences('beta')).toBeUndefined();
  });

  it('commits a review once, advances the session and rejects duplicate clicks', async () => {
    const adapter = await createTestAdapter();
    const session = reviewSession([{ cardId: 'card-1' }, { cardId: 'card-2' }]);
    await saveSession(session);
    const next = adapter.review(adapter.newState('card-1', new Date(NOW)), 'good', new Date(NOW));

    const first = await commitReview({
      academyId: 'logos',
      sessionId: session.sessionId,
      cardId: 'card-1',
      rating: 'good',
      mode: 'scheduled',
      now: NOW,
      expectedCursor: 0,
      expectedStateUpdatedAt: null,
      nextState: next.state
    });
    expect(first.status).toBe('committed');
    if (first.status === 'committed') {
      expect(first.session.cursor).toBe(1);
      expect(first.session.counts.good).toBe(1);
    }

    const second = await commitReview({
      academyId: 'logos',
      sessionId: session.sessionId,
      cardId: 'card-1',
      rating: 'good',
      mode: 'scheduled',
      now: NOW,
      expectedCursor: 0,
      expectedStateUpdatedAt: null,
      nextState: next.state
    });
    expect(second.status).toBe('duplicate');

    const events = await getReviewEvents('logos');
    expect(events).toHaveLength(1);
    expect(await getReviewStates('logos')).toHaveLength(1);
    const storedState = await getReviewState('logos', 'card-1');
    expect(storedState?.dueAt).toBe(Date.parse(next.state.dueAt));
  });

  it('rejects a stale state instead of overwriting a concurrent review', async () => {
    const adapter = await createTestAdapter();
    const session = reviewSession([{ cardId: 'card-1' }]);
    await saveSession(session);
    const initial = adapter.newState('card-1', new Date(NOW));
    const first = adapter.review(initial, 'good', new Date(NOW));
    await commitReview({
      academyId: 'logos',
      sessionId: session.sessionId,
      cardId: 'card-1',
      rating: 'good',
      mode: 'scheduled',
      now: NOW,
      expectedCursor: 0,
      expectedStateUpdatedAt: null,
      nextState: first.state
    });

    const secondSession = reviewSession([{ cardId: 'card-1' }], 'session-2');
    await saveSession(secondSession);
    const second = adapter.review(first.state, 'again', new Date(NOW + 1000));
    const conflict = await commitReview({
      academyId: 'logos',
      sessionId: secondSession.sessionId,
      cardId: 'card-1',
      rating: 'again',
      mode: 'scheduled',
      now: NOW + 1000,
      expectedCursor: 0,
      expectedStateUpdatedAt: null,
      nextState: second.state
    });
    expect(conflict.status).toBe('conflict');
    expect(await getReviewEvents('logos')).toHaveLength(1);
  });

  it('rejects a second card with a stale cursor without writing or advancing', async () => {
    const adapter = await createTestAdapter();
    const session = reviewSession([{ cardId: 'card-1' }, { cardId: 'card-2' }]);
    await saveSession(session);
    const first = adapter.review(adapter.newState('card-1', new Date(NOW)), 'good', new Date(NOW));
    const committed = await commitReview({
      academyId: 'logos',
      sessionId: session.sessionId,
      cardId: 'card-1',
      rating: 'good',
      mode: 'scheduled',
      now: NOW,
      expectedCursor: 0,
      expectedStateUpdatedAt: null,
      nextState: first.state
    });
    expect(committed.status).toBe('committed');

    const second = adapter.review(adapter.newState('card-2', new Date(NOW)), 'good', new Date(NOW));
    const conflict = await commitReview({
      academyId: 'logos',
      sessionId: session.sessionId,
      cardId: 'card-2',
      rating: 'good',
      mode: 'scheduled',
      now: NOW,
      expectedCursor: 0,
      expectedStateUpdatedAt: null,
      nextState: second.state
    });
    expect(conflict).toEqual({ status: 'conflict', reason: 'session' });
    expect(await getReviewEvents('logos')).toHaveLength(1);
    expect(await getReviewStates('logos')).toHaveLength(1);
    const stored = await getSession(session.sessionId);
    expect(stored?.cursor).toBe(1);
    expect(stored?.counts.good).toBe(1);
  });

  it('keeps review state and history separated by academy', async () => {
    const adapter = await createTestAdapter();
    const logosSession = reviewSession([{ cardId: 'card-1' }], 'logos-session');
    const betaSession = createSession({
      academyId: 'beta',
      kind: 'review',
      mode: 'scheduled',
      queue: [{ kind: 'review', cardId: 'beta-card', origin: 'new' }],
      now: NOW,
      idFactory: () => 'beta-session'
    });
    await saveSession(logosSession);
    await saveSession(betaSession);
    const logosState = adapter.review(
      adapter.newState('card-1', new Date(NOW)),
      'hard',
      new Date(NOW)
    );
    const betaState = adapter.review(
      adapter.newState('beta-card', new Date(NOW)),
      'easy',
      new Date(NOW)
    );
    await commitReview({
      academyId: 'logos',
      sessionId: logosSession.sessionId,
      cardId: 'card-1',
      rating: 'hard',
      mode: 'scheduled',
      now: NOW,
      expectedCursor: 0,
      expectedStateUpdatedAt: null,
      nextState: logosState.state
    });
    await commitReview({
      academyId: 'beta',
      sessionId: betaSession.sessionId,
      cardId: 'beta-card',
      rating: 'easy',
      mode: 'scheduled',
      now: NOW,
      expectedCursor: 0,
      expectedStateUpdatedAt: null,
      nextState: betaState.state
    });

    expect(await getReviewStates('logos')).toHaveLength(1);
    expect(await getReviewStates('beta')).toHaveLength(1);
    expect((await getReviewStates('logos'))[0]?.cardId).toBe('card-1');
    expect(await getReviewEvents('logos')).toHaveLength(1);
    expect(await getReviewEvents('beta')).toHaveLength(1);
  });

  it('records an attempt once and advances only after the self-rating', async () => {
    const session = createSession({
      academyId: 'logos',
      kind: 'practice',
      mode: 'mixed',
      queue: [{ kind: 'exercise', exerciseId: 'exercise-1' }],
      now: NOW,
      idFactory: () => 'practice-session'
    });
    await saveSession(session);
    const first = await commitAttempt({
      attemptId: 'attempt-1',
      academyId: 'logos',
      exerciseId: 'exercise-1',
      mode: 'practice',
      sessionId: session.sessionId,
      response: ['پاسخ من'],
      correct: null,
      expectedCursor: 0,
      finalize: 'awaitRating',
      now: NOW
    });
    expect(first.status).toBe('committed');
    const awaiting = await getSession(session.sessionId);
    expect(awaiting?.cursor).toBe(0);
    expect(awaiting?.status).toBe('active');

    const duplicate = await commitAttempt({
      attemptId: 'attempt-1',
      academyId: 'logos',
      exerciseId: 'exercise-1',
      mode: 'practice',
      sessionId: session.sessionId,
      response: ['پاسخ دیگر'],
      correct: null,
      expectedCursor: 0,
      finalize: 'awaitRating',
      now: NOW + 1
    });
    expect(duplicate.status).toBe('duplicate');

    const rated = await setAttemptSelfRating('attempt-1', 3, NOW + 2);
    expect(rated.ok).toBe(true);
    const attempts = await getAttempts('logos');
    expect(attempts).toHaveLength(1);
    expect(attempts[0]?.selfRating).toBe(3);
    expect(rated.session?.cursor).toBe(1);
    expect(rated.session?.status).toBe('complete');
    expect(rated.session?.counts.selfAssessed).toBe(1);

    const secondRating = await setAttemptSelfRating('attempt-1', 4, NOW + 3);
    expect(secondRating.ok).toBe(true);
    expect((await getAttempts('logos'))[0]?.selfRating).toBe(3);
    expect((await getSession(session.sessionId))?.counts.selfAssessed).toBe(1);
  });

  it('does not advance a session when an old attempt is rated after the cursor moved', async () => {
    const session = createSession({
      academyId: 'logos',
      kind: 'practice',
      mode: 'mixed',
      queue: [
        { kind: 'exercise', exerciseId: 'exercise-1' },
        { kind: 'exercise', exerciseId: 'exercise-2' }
      ],
      now: NOW,
      idFactory: () => 'practice-stale-rating'
    });
    await saveSession(session);
    await commitAttempt({
      attemptId: 'attempt-1',
      academyId: 'logos',
      exerciseId: 'exercise-1',
      mode: 'practice',
      sessionId: session.sessionId,
      response: ['پاسخ من'],
      correct: null,
      expectedCursor: 0,
      finalize: 'awaitRating',
      now: NOW
    });
    const rated = await setAttemptSelfRating('attempt-1', 2, NOW + 1);
    expect(rated.session?.cursor).toBe(1);

    const stale = await setAttemptSelfRating('attempt-1', 4, NOW + 2);
    expect(stale.session?.cursor).toBe(1);
    expect(stale.session?.counts.selfAssessed).toBe(1);
  });

  it('rejects a practice attempt with a stale cursor without writing or advancing', async () => {
    const session = createSession({
      academyId: 'logos',
      kind: 'practice',
      mode: 'mixed',
      queue: [
        { kind: 'exercise', exerciseId: 'exercise-1' },
        { kind: 'exercise', exerciseId: 'exercise-2' }
      ],
      now: NOW,
      idFactory: () => 'practice-cursor-session'
    });
    await saveSession(session);
    const first = await commitAttempt({
      attemptId: 'attempt-1',
      academyId: 'logos',
      exerciseId: 'exercise-1',
      mode: 'practice',
      sessionId: session.sessionId,
      response: ['پاسخ'],
      correct: true,
      expectedCursor: 0,
      now: NOW
    });
    expect(first.status).toBe('committed');

    const stale = await commitAttempt({
      attemptId: 'attempt-2',
      academyId: 'logos',
      exerciseId: 'exercise-2',
      mode: 'practice',
      sessionId: session.sessionId,
      response: ['پاسخ دوم'],
      correct: true,
      expectedCursor: 0,
      now: NOW + 1
    });
    expect(stale.status).toBe('conflict');
    expect(await getAttempts('logos')).toHaveLength(1);
    const stored = await getSession(session.sessionId);
    expect(stored?.cursor).toBe(1);
    expect(stored?.counts.correct).toBe(1);
  });

  it('rejects attempts for another academy session or a missing session', async () => {
    const logosSession = createSession({
      academyId: 'logos',
      kind: 'practice',
      mode: 'mixed',
      queue: [{ kind: 'exercise', exerciseId: 'exercise-1' }],
      now: NOW,
      idFactory: () => 'logos-practice-session'
    });
    const betaSession = createSession({
      academyId: 'beta',
      kind: 'practice',
      mode: 'mixed',
      queue: [{ kind: 'exercise', exerciseId: 'beta-exercise-1' }],
      now: NOW,
      idFactory: () => 'beta-practice-session'
    });
    await saveSession(logosSession);
    await saveSession(betaSession);
    const committed = await commitAttempt({
      attemptId: 'attempt-1',
      academyId: 'logos',
      exerciseId: 'exercise-1',
      mode: 'practice',
      sessionId: logosSession.sessionId,
      response: ['پاسخ'],
      correct: true,
      expectedCursor: 0,
      now: NOW
    });
    expect(committed.status).toBe('committed');

    const foreign = await commitAttempt({
      attemptId: 'attempt-foreign',
      academyId: 'logos',
      exerciseId: 'exercise-1',
      mode: 'practice',
      sessionId: betaSession.sessionId,
      response: ['پاسخ'],
      correct: true,
      expectedCursor: 0,
      now: NOW + 1
    });
    expect(foreign.status).toBe('missing-session');

    const ghost = await commitAttempt({
      attemptId: 'attempt-ghost',
      academyId: 'logos',
      exerciseId: 'exercise-1',
      mode: 'practice',
      sessionId: 'does-not-exist',
      response: ['پاسخ'],
      correct: true,
      expectedCursor: 0,
      now: NOW + 2
    });
    expect(ghost.status).toBe('missing-session');
    expect(await getAttempts('logos')).toHaveLength(1);
    expect((await getSession(logosSession.sessionId))?.cursor).toBe(1);
    expect((await getSession(betaSession.sessionId))?.cursor).toBe(0);
  });

  it('persists notes and bookmarks scoped to the academy', async () => {
    const note = await saveNote({
      academyId: 'logos',
      contentId: 'logos.logic.argument',
      kind: 'note',
      text: 'یادداشت آزمایشی',
      now: NOW
    });
    expect(await getNotes('logos')).toHaveLength(1);
    expect((await getNoteForContent('logos', 'logos.logic.argument'))?.text).toBe(
      'یادداشت آزمایشی'
    );
    expect(await getNotes('beta')).toHaveLength(0);
    expect(await getNoteForContent('beta', 'logos.logic.argument')).toBeUndefined();
    expect(note.noteId).toMatch(/^note:/);

    const added = await toggleBookmark({
      academyId: 'logos',
      contentId: 'logos.logic.argument',
      type: 'concept',
      title: 'ساختار استدلال',
      url: 'learn/concept/argument/'
    });
    expect(added).toBe(true);
    expect(await isBookmarked('logos', 'logos.logic.argument')).toBe(true);
    expect(await getBookmarks('beta')).toHaveLength(0);
    const removed = await toggleBookmark({
      academyId: 'logos',
      contentId: 'logos.logic.argument',
      type: 'concept',
      title: 'ساختار استدلال',
      url: 'learn/concept/argument/'
    });
    expect(removed).toBe(false);
  });
});
