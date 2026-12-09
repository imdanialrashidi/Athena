import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createSession, sessionStage } from '../../src/engine/learning/session';
import { createTestAdapter } from '../../src/engine/review/fsrs';
import { closeDatabase } from '../../src/engine/storage/db';
import {
  commitAttempt,
  commitReview,
  finishSession,
  getActiveSession,
  getAttempt,
  getAttempts,
  getDraft,
  getReviewEvents,
  getReviewStates,
  getSession,
  reconcileSessionBudget,
  reconcileStoredSession,
  saveDraft,
  savePreferences,
  saveSession,
  setAttemptSelfRating,
  startSession
} from '../../src/engine/storage/repository';

const NOW = new Date(2026, 5, 10, 12, 0, 0).getTime();
const ACADEMY = 'logos';

async function resetDatabase(): Promise<void> {
  closeDatabase();
  await new Promise<void>((resolve) => {
    const request = indexedDB.deleteDatabase('athena');
    request.onsuccess = () => resolve();
    request.onerror = () => resolve();
    request.onblocked = () => resolve();
  });
}

function reviewSession(cards: string[], id = 'review-session') {
  return createSession({
    academyId: ACADEMY,
    kind: 'review',
    mode: 'scheduled',
    queue: cards.map((cardId) => ({ kind: 'review' as const, cardId, origin: 'new' as const })),
    now: NOW,
    idFactory: () => id
  });
}

function practiceSession(exerciseIds: string[], id = 'practice-session') {
  return createSession({
    academyId: ACADEMY,
    kind: 'practice',
    mode: 'mixed',
    queue: exerciseIds.map((exerciseId) => ({ kind: 'exercise' as const, exerciseId })),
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

describe('review transaction invariants', () => {
  it('rejects a card that does not occupy the cursor and writes nothing', async () => {
    const adapter = await createTestAdapter();
    const session = reviewSession(['card-expected', 'card-other']);
    await saveSession(session);

    const result = await commitReview({
      academyId: ACADEMY,
      sessionId: session.sessionId,
      cardId: 'card-other',
      rating: 'good',
      mode: 'scheduled',
      now: NOW,
      expectedCursor: 0,
      expectedStateUpdatedAt: null,
      nextState: adapter.review(
        adapter.newState('card-other', new Date(NOW)),
        'good',
        new Date(NOW)
      ).state
    });

    expect(result).toMatchObject({ status: 'conflict', reason: 'item' });
    expect(await getReviewEvents(ACADEMY)).toHaveLength(0);
    expect(await getReviewStates(ACADEMY)).toHaveLength(0);
    expect((await getSession(session.sessionId))?.cursor).toBe(0);
  });

  it('rejects a review commit against a practice session or a free review against a scheduled one', async () => {
    const adapter = await createTestAdapter();
    const practice = practiceSession(['e1']);
    await saveSession(practice);
    const asReview = await commitReview({
      academyId: ACADEMY,
      sessionId: practice.sessionId,
      cardId: 'card-1',
      rating: 'good',
      mode: 'scheduled',
      now: NOW,
      expectedCursor: 0,
      expectedStateUpdatedAt: null,
      nextState: adapter.review(adapter.newState('card-1', new Date(NOW)), 'good', new Date(NOW))
        .state
    });
    expect(asReview).toMatchObject({ status: 'conflict', reason: 'kind' });

    const scheduled = reviewSession(['card-1']);
    await saveSession(scheduled);
    const wrongMode = await commitReview({
      academyId: ACADEMY,
      sessionId: scheduled.sessionId,
      cardId: 'card-1',
      rating: 'good',
      mode: 'free',
      now: NOW,
      expectedCursor: 0,
      expectedStateUpdatedAt: null
    });
    expect(wrongMode).toMatchObject({ status: 'conflict', reason: 'kind' });
    expect(await getReviewEvents(ACADEMY)).toHaveLength(0);
  });

  it('enforces the daily new-card cap inside the commit transaction', async () => {
    const adapter = await createTestAdapter();
    await savePreferences(ACADEMY, { dailyMinutes: 20, newCardsPerDay: 1 });
    const session = reviewSession(['card-1', 'card-2']);
    await saveSession(session);

    const first = await commitReview({
      academyId: ACADEMY,
      sessionId: session.sessionId,
      cardId: 'card-1',
      rating: 'good',
      mode: 'scheduled',
      now: NOW,
      expectedCursor: 0,
      expectedStateUpdatedAt: null,
      nextState: adapter.review(adapter.newState('card-1', new Date(NOW)), 'good', new Date(NOW))
        .state
    });
    expect(first.status).toBe('committed');

    const second = await commitReview({
      academyId: ACADEMY,
      sessionId: session.sessionId,
      cardId: 'card-2',
      rating: 'good',
      mode: 'scheduled',
      now: NOW + 1,
      expectedCursor: 1,
      expectedStateUpdatedAt: null,
      nextState: adapter.review(adapter.newState('card-2', new Date(NOW)), 'good', new Date(NOW))
        .state
    });
    expect(second).toEqual({ status: 'limit', remainingNew: 0 });
    expect(await getReviewEvents(ACADEMY)).toHaveLength(1);
    expect((await getSession(session.sessionId))?.cursor).toBe(1);
  });

  it('trims a resumed queue to the current day budget and closes orphaned sessions', async () => {
    const adapter = await createTestAdapter();
    await savePreferences(ACADEMY, { dailyMinutes: 20, newCardsPerDay: 2 });
    const old = reviewSession(['card-1', 'card-2', 'card-3'], 'old-session');
    await saveSession(old);
    // One card was already introduced today.
    await commitReview({
      academyId: ACADEMY,
      sessionId: old.sessionId,
      cardId: 'card-1',
      rating: 'good',
      mode: 'scheduled',
      now: NOW,
      expectedCursor: 0,
      expectedStateUpdatedAt: null,
      nextState: adapter.review(adapter.newState('card-1', new Date(NOW)), 'good', new Date(NOW))
        .state
    });

    const trimmed = await reconcileSessionBudget(old.sessionId, 1, NOW + 10);
    expect(trimmed?.queue.map((item) => (item.kind === 'review' ? item.cardId : ''))).toEqual([
      'card-1',
      'card-2'
    ]);

    const next = reviewSession(['card-4'], 'new-session');
    await startSession(next);
    const previous = await getSession(old.sessionId);
    expect(previous?.status).toBe('complete');
    expect(previous?.cursor).toBe(previous?.queue.length);
    expect((await getActiveSession(ACADEMY, 'review'))?.sessionId).toBe(next.sessionId);
  });
});

describe('practice slot invariants', () => {
  it('accepts one answer per slot even from different tab run ids and returns the canonical answer', async () => {
    const session = practiceSession(['e1', 'e2'], 'slot-session');
    await saveSession(session);

    const first = await commitAttempt({
      attemptId: 'practice:tab-a:e1',
      academyId: ACADEMY,
      exerciseId: 'e1',
      mode: 'practice',
      sessionId: session.sessionId,
      response: ['پاسخ تب الف'],
      correct: null,
      expectedCursor: 0,
      finalize: 'awaitRating',
      now: NOW
    });
    expect(first.status).toBe('committed');

    const second = await commitAttempt({
      attemptId: 'practice:tab-b:e1',
      academyId: ACADEMY,
      exerciseId: 'e1',
      mode: 'practice',
      sessionId: session.sessionId,
      response: ['پاسخ تب ب'],
      correct: null,
      expectedCursor: 0,
      finalize: 'awaitRating',
      now: NOW + 1
    });
    expect(second.status).toBe('duplicate');
    if (second.status !== 'duplicate') return;
    expect(second.attempt.response).toEqual(['پاسخ تب الف']);
    expect(await getAttempts(ACADEMY)).toHaveLength(1);

    // Only the stored attempt can be rated; once it advances, another rating
    // for a non-current item is rejected instead of advancing twice.
    const rated = await setAttemptSelfRating(second.attempt.attemptId, 3, NOW + 2);
    expect(rated.ok).toBe(true);
    expect(rated.session?.cursor).toBe(1);
    const again = await setAttemptSelfRating(second.attempt.attemptId, 4, NOW + 3);
    expect(again.ok).toBe(true);
    expect(again.session?.cursor).toBe(1);
  });

  it('rejects wrong item, wrong kind and stale cursor without writing', async () => {
    const review = reviewSession(['card-1']);
    await saveSession(review);
    const wrongKind = await commitAttempt({
      attemptId: 'practice:run:e1',
      academyId: ACADEMY,
      exerciseId: 'e1',
      mode: 'practice',
      sessionId: review.sessionId,
      response: ['x'],
      correct: true,
      expectedCursor: 0,
      now: NOW
    });
    expect(wrongKind).toMatchObject({ status: 'conflict', reason: 'kind' });

    const practice = practiceSession(['e1', 'e2']);
    await saveSession(practice);
    const wrongItem = await commitAttempt({
      attemptId: 'practice:run:e2',
      academyId: ACADEMY,
      exerciseId: 'e2',
      mode: 'practice',
      sessionId: practice.sessionId,
      response: ['x'],
      correct: true,
      expectedCursor: 0,
      now: NOW
    });
    expect(wrongItem).toMatchObject({ status: 'conflict', reason: 'slot' });

    const staleCursor = await commitAttempt({
      attemptId: 'practice:run:e1-stale',
      academyId: ACADEMY,
      exerciseId: 'e1',
      mode: 'practice',
      sessionId: practice.sessionId,
      response: ['x'],
      correct: true,
      expectedCursor: 5,
      now: NOW
    });
    expect(staleCursor).toMatchObject({ status: 'conflict', reason: 'cursor' });
    expect(await getAttempts(ACADEMY)).toHaveLength(0);
    expect((await getSession(practice.sessionId))?.cursor).toBe(0);
  });

  it('writes nothing after the session row is gone', async () => {
    const session = practiceSession(['e1']);
    await saveSession(session);
    closeDatabase();
    await new Promise<void>((resolve) => {
      indexedDB.deleteDatabase('athena').onsuccess = () => resolve();
    });

    const result = await commitAttempt({
      attemptId: 'practice:run:e1',
      academyId: ACADEMY,
      exerciseId: 'e1',
      mode: 'practice',
      sessionId: session.sessionId,
      response: ['x'],
      correct: true,
      expectedCursor: 0,
      now: NOW
    });
    expect(result.status).toBe('missing-session');
    expect(await getAttempts(ACADEMY)).toHaveLength(0);
  });

  it('refuses a self-rating once the session has moved on and leaves the answer unrated', async () => {
    const session = practiceSession(['e1']);
    await saveSession(session);
    const committed = await commitAttempt({
      attemptId: 'practice:run:e1',
      academyId: ACADEMY,
      exerciseId: 'e1',
      mode: 'practice',
      sessionId: session.sessionId,
      response: ['پاسخ'],
      correct: null,
      expectedCursor: 0,
      finalize: 'awaitRating',
      now: NOW
    });
    expect(committed.status).toBe('committed');
    if (committed.status !== 'committed') return;
    expect((await sessionStage(session, [committed.attempt])).phase).toBe('awaitingRating');

    await finishSession(session.sessionId, NOW + 1);
    const rated = await setAttemptSelfRating(committed.attempt.attemptId, 3, NOW + 2);
    expect(rated.ok).toBe(false);
    expect((await getAttempt(committed.attempt.attemptId))?.selfRating).toBeUndefined();
  });

  it('reconciles the stored session instead of overwriting a newer cursor', async () => {
    const session = practiceSession(['e1', 'e2']);
    await saveSession(session);
    const advanced = await commitAttempt({
      attemptId: 'practice:run:e1',
      academyId: ACADEMY,
      exerciseId: 'e1',
      mode: 'practice',
      sessionId: session.sessionId,
      response: ['x'],
      correct: true,
      expectedCursor: 0,
      now: NOW
    });
    expect(advanced.status).toBe('committed');

    // The caller still holds the stale cursor (0); reconciliation must not
    // write that stale object back over the stored cursor (1).
    const reconciled = await reconcileStoredSession(session.sessionId, () => true, NOW + 1);
    expect(reconciled?.cursor).toBe(1);
    expect((await getSession(session.sessionId))?.cursor).toBe(1);
  });
});

describe('draft repository', () => {
  it('stores and reads progress scoped to session and revision', async () => {
    await saveDraft({
      draftId: 'practice:s1:e1',
      academyId: ACADEMY,
      scope: 'practice',
      sessionId: 's1',
      exerciseId: 'e1',
      revision: 'rev-1',
      stepIndex: 1,
      answers: { step1: 'opt-a' },
      feedbackShown: ['step1'],
      now: NOW
    });
    const loaded = await getDraft('practice:s1:e1');
    expect(loaded).toMatchObject({
      revision: 'rev-1',
      stepIndex: 1,
      answers: { step1: 'opt-a' },
      feedbackShown: ['step1']
    });
    await expect(
      saveDraft({
        draftId: 'practice:s1:e1',
        academyId: ACADEMY,
        scope: 'practice',
        sessionId: 's1',
        exerciseId: 'e1',
        revision: 'rev-1',
        stepIndex: -1,
        answers: {},
        feedbackShown: []
      })
    ).rejects.toThrow();
  });
});
