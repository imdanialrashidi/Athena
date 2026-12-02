import { describe, expect, it } from 'vitest';
import { createTestAdapter } from '../../src/engine/review/fsrs';

const NOW = new Date('2026-01-01T00:00:00.000Z');

describe('FSRS adapter', () => {
  it('creates a new card due now with a stable content id', async () => {
    const adapter = await createTestAdapter();
    const state = adapter.newState('logos.card.argument-01', NOW);
    expect(state.cardId).toBe('logos.card.argument-01');
    expect(Date.parse(state.dueAt)).toBe(NOW.getTime());
    expect(state.reps).toBe(0);
    expect(state.lastReviewAt).toBeNull();
  });

  it('previews all four ratings in order and schedules easy after hard', async () => {
    const adapter = await createTestAdapter();
    const state = adapter.newState('card-1', NOW);
    const preview = adapter.preview(state, NOW);
    expect(preview.map((item) => item.rating)).toEqual(['again', 'hard', 'good', 'easy']);
    const hard = preview.find((item) => item.rating === 'hard');
    const easy = preview.find((item) => item.rating === 'easy');
    expect(hard).toBeDefined();
    expect(easy).toBeDefined();
    expect(easy!.intervalMs).toBeGreaterThan(hard!.intervalMs);
    for (const item of preview) {
      expect(item.intervalMs).toBeGreaterThanOrEqual(0);
      expect(Number.isNaN(Date.parse(item.dueAt))).toBe(false);
    }
  });

  it('reviews deterministically and serializes dates', async () => {
    const adapter = await createTestAdapter();
    const initial = adapter.newState('card-1', NOW);
    const first = adapter.review(initial, 'good', NOW);
    const second = adapter.review(initial, 'good', NOW);
    expect(first.state.dueAt).toBe(second.state.dueAt);
    expect(first.state.reps).toBe(1);
    expect(Date.parse(first.state.dueAt)).toBeGreaterThan(NOW.getTime());
    expect(first.state.lastReviewAt).toBe(NOW.toISOString());
    const next = adapter.review(first.state, 'easy', new Date(NOW.getTime() + 2 * 86_400_000));
    expect(next.state.reps).toBe(2);
    expect(Date.parse(next.state.dueAt)).toBeGreaterThan(Date.parse(first.state.dueAt));
  });

  it('uses absolute instants so identical UTC times produce identical state', async () => {
    const adapter = await createTestAdapter();
    const utc = new Date('2026-03-21T09:30:00.000Z');
    const offset = new Date('2026-03-21T13:00:00.000+03:30');
    const a = adapter.newState('card-a', utc);
    const b = adapter.newState('card-b', offset);
    expect(a.dueAt).toBe('2026-03-21T09:30:00.000Z');
    expect(a.dueAt).toBe(b.dueAt);
    const reviewedA = adapter.review(a, 'good', utc);
    const reviewedB = adapter.review(b, 'good', offset);
    expect(reviewedA.state.dueAt).toBe(reviewedB.state.dueAt);
  });

  it('maps each rating to the matching preview schedule', async () => {
    const adapter = await createTestAdapter();
    const state = adapter.newState('card-1', NOW);
    const preview = adapter.preview(state, NOW);
    expect(preview.map((item) => item.rating)).toEqual(['again', 'hard', 'good', 'easy']);
    for (const rating of ['again', 'hard', 'good', 'easy'] as const) {
      const expected = preview.find((item) => item.rating === rating);
      expect(expected).toBeDefined();
      const reviewed = adapter.review(state, rating, NOW);
      // The preview omits the remaining serialized FSRS fields, so compare the
      // shared schedule values by value: a wrong GRADE mapping would diverge.
      expect({
        dueAt: reviewed.state.dueAt,
        scheduledDays: reviewed.state.scheduledDays
      }).toEqual({
        dueAt: expected!.dueAt,
        scheduledDays: expected!.scheduledDays
      });
      expect(reviewed.dueAt).toBe(reviewed.state.dueAt);
      expect(reviewed.scheduledDays).toBe(reviewed.state.scheduledDays);
    }
  });
});
