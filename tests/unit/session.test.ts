import { describe, expect, it } from 'vitest';
import {
  advanceSession,
  createSession,
  reconcileSessionQueue,
  sessionStage,
  trimNewItemsForBudget
} from '../../src/engine/learning/session';
import type { Attempt, SessionQueueItem, SessionRecord } from '../../src/engine/learning/types';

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

describe('trimNewItemsForBudget', () => {
  it('keeps due items and trims only upcoming new cards beyond the remaining budget', () => {
    const session = reviewSession(
      [card('a'), { kind: 'review', cardId: 'due', origin: 'due' }, card('b'), card('c')],
      1
    );
    const trimmed = trimNewItemsForBudget(session, 1, 5_000);
    expect(
      trimmed.queue.map((item) => (item.kind === 'review' ? `${item.origin}:${item.cardId}` : ''))
    ).toEqual(['new:a', 'due:due', 'new:b']);
    expect(trimmed.cursor).toBe(1);
    expect(trimmed.status).toBe('active');
    expect(trimmed.updatedAt).toBe(5_000);
  });

  it('completes the session when no item remains after trimming', () => {
    const session = reviewSession([card('a'), card('b')], 1);
    const trimmed = trimNewItemsForBudget(session, 0, 5_000);
    expect(trimmed.queue).toHaveLength(1);
    expect(trimmed.cursor).toBe(1);
    expect(trimmed.status).toBe('complete');
  });

  it('never touches a free-review queue', () => {
    const session = { ...reviewSession([card('a')]), mode: 'free' as const };
    expect(trimNewItemsForBudget(session, 0)).toBe(session);
  });
});

function practiceSession(
  queue: SessionQueueItem[],
  overrides: Partial<SessionRecord> = {}
): SessionRecord {
  const session = createSession({
    academyId: 'logos',
    kind: 'practice',
    mode: 'mixed',
    queue,
    now: 1_000,
    idFactory: () => 'session-1'
  });
  return { ...session, ...overrides };
}

function attempt(overrides: Partial<Attempt> = {}): Attempt {
  return {
    attemptId: 'attempt-1',
    academyId: 'logos',
    exerciseId: 'e1',
    mode: 'practice',
    sessionId: 'session-1',
    response: ['پاسخ'],
    correct: null,
    timestamp: 2_000,
    ...overrides
  };
}

describe('advanceSession', () => {
  it('moves the cursor, counts the review rating, and completes on the last item', () => {
    const session = reviewSession([card('a'), card('b')]);
    const first = advanceSession(session, { kind: 'review', rating: 'good' }, 2_000);
    expect(first.cursor).toBe(1);
    expect(first.counts.good).toBe(1);
    expect(first.status).toBe('active');
    expect(first.updatedAt).toBe(2_000);

    const second = advanceSession(first, { kind: 'review', rating: 'again' }, 3_000);
    expect(second.cursor).toBe(2);
    expect(second.status).toBe('complete');
    expect(second.completedAt).toBe(3_000);
    expect(second.counts.again).toBe(1);
  });

  it('counts objective results separately from self-assessment', () => {
    const session = practiceSession([exercise('e1'), exercise('e2'), exercise('e3')]);
    const correct = advanceSession(session, { kind: 'objective', correct: true }, 2_000);
    const incorrect = advanceSession(correct, { kind: 'objective', correct: false }, 3_000);
    const self = advanceSession(incorrect, { kind: 'selfAssessed', rating: 3 }, 4_000);
    expect(self.counts).toMatchObject({ correct: 1, incorrect: 1, selfAssessed: 1 });
    expect(self.cursor).toBe(3);
    expect(self.status).toBe('complete');
  });

  it('does not count a reflection as a self-assessment', () => {
    const session = practiceSession([exercise('e1')]);
    const next = advanceSession(session, { kind: 'reflection' }, 2_000);
    expect(next.counts.selfAssessed).toBe(0);
    expect(next.cursor).toBe(1);
    expect(next.status).toBe('complete');
  });

  it('never advances a completed session', () => {
    const session = practiceSession([exercise('e1')], { cursor: 1, status: 'complete' });
    expect(advanceSession(session, { kind: 'objective', correct: true }, 2_000)).toBe(session);
  });
});

describe('sessionStage', () => {
  it('returns the current item when nothing is pending', () => {
    const session = practiceSession([exercise('e1'), exercise('e2')]);
    expect(sessionStage(session, [])).toEqual({
      phase: 'item',
      index: 0,
      item: exercise('e1')
    });
  });

  it('derives awaitingRating from an unrated attempt at the cursor', () => {
    const session = practiceSession([exercise('e1'), exercise('e2')]);
    const pending = attempt();
    expect(sessionStage(session, [pending])).toEqual({
      phase: 'awaitingRating',
      index: 0,
      item: exercise('e1'),
      attempt: pending
    });
  });

  it('ignores rated attempts, other sessions, and other exercises', () => {
    const session = practiceSession([exercise('e1')]);
    const attempts = [
      attempt({ selfRating: 3 }),
      attempt({ sessionId: 'other-session' }),
      attempt({ exerciseId: 'e2' })
    ];
    expect(sessionStage(session, attempts)).toEqual({
      phase: 'item',
      index: 0,
      item: exercise('e1')
    });
  });

  it('returns summary for a completed or exhausted session', () => {
    const complete = practiceSession([exercise('e1')], { cursor: 1, status: 'complete' });
    const exhausted = practiceSession([exercise('e1')], { cursor: 1 });
    expect(sessionStage(complete, [])).toEqual({ phase: 'summary' });
    expect(sessionStage(exhausted, [])).toEqual({ phase: 'summary' });
  });

  it('does not look for attempts on review items', () => {
    const session = reviewSession([card('a')]);
    expect(sessionStage(session, [attempt({ exerciseId: 'a' })])).toEqual({
      phase: 'item',
      index: 0,
      item: card('a')
    });
  });
});
