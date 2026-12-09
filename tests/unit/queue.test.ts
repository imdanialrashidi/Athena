import { describe, expect, it } from 'vitest';
import type { QueueCard } from '../../src/engine/learning/types';
import {
  buildReviewQueue,
  countIntroducedToday,
  interleaveByGroup,
  localDayKey,
  selectAcrossGroups
} from '../../src/engine/review/queue';

const NOW = new Date(2026, 5, 10, 12, 0, 0).getTime();

function card(id: string, group: string): QueueCard {
  return { id, conceptIds: [group], group };
}

const cards = [
  card('a', 'g1'),
  card('b', 'g2'),
  card('c', 'g1'),
  card('d', 'g3'),
  card('e', 'g2'),
  card('f', 'g3')
];

describe('review queue', () => {
  it('prioritizes due cards and caps new cards separately', () => {
    const result = buildReviewQueue({
      cards,
      states: [
        { cardId: 'a', dueAt: NOW - 5_000 },
        { cardId: 'b', dueAt: NOW - 10_000 }
      ],
      now: NOW,
      newCardsPerDay: 3,
      mode: 'scheduled'
    });
    expect(
      result.items
        .map((item) => item.cardId)
        .slice(0, 2)
        .sort()
    ).toEqual(['a', 'b']);
    expect(result.items.filter((item) => item.origin === 'due')).toHaveLength(2);
    expect(result.items.filter((item) => item.origin === 'new')).toHaveLength(3);
    expect(result.dueTotal).toBe(2);
    expect(result.newRemainingToday).toBe(0);
  });

  it('interleaves groups and respects the introduced-today cap', () => {
    const result = buildReviewQueue({
      cards,
      states: [{ cardId: 'a', dueAt: NOW - 1_000 }],
      now: NOW,
      newCardsPerDay: 4,
      mode: 'scheduled',
      introducedToday: 3
    });
    expect(result.newIncluded).toBe(1);
    const newItems = result.items.filter((item) => item.origin === 'new');
    expect(newItems).toHaveLength(1);
    expect(result.dueIncluded).toBe(1);
  });

  it('limits new cards when a large backlog exists', () => {
    const manyCards = Array.from({ length: 24 }, (_, index) =>
      card(`card-${index}`, `g${index % 3}`)
    );
    const manyStates = manyCards.slice(0, 18).map((item, index) => ({
      cardId: item.id,
      dueAt: NOW - 100_000 + index
    }));
    const result = buildReviewQueue({
      cards: manyCards,
      states: manyStates,
      now: NOW,
      newCardsPerDay: 6,
      maxDue: 40,
      mode: 'scheduled'
    });
    expect(result.newLimitedByBacklog).toBe(true);
    expect(result.newIncluded).toBeLessThanOrEqual(2);
    expect(result.dueIncluded).toBe(18);
  });

  it('returns a deterministic free-review selection that does not come from due states', () => {
    const first = buildReviewQueue({
      cards,
      states: [{ cardId: 'a', dueAt: NOW - 1_000 }],
      now: NOW,
      newCardsPerDay: 5,
      mode: 'free',
      seed: 'fixed-seed'
    });
    const second = buildReviewQueue({
      cards,
      states: [{ cardId: 'a', dueAt: NOW - 1_000 }],
      now: NOW,
      newCardsPerDay: 5,
      mode: 'free',
      seed: 'fixed-seed'
    });
    expect(first.items).toEqual(second.items);
    expect(first.items.length).toBe(Math.min(12, cards.length));
    expect(first.items.every((item) => item.origin === 'free')).toBe(true);
    expect(first.dueTotal).toBe(0);
  });

  it('filters focus cards and restricts new cards to the focus concepts', () => {
    const result = buildReviewQueue({
      cards,
      states: [],
      now: NOW,
      newCardsPerDay: 5,
      mode: 'scheduled',
      focusConceptIds: ['g2']
    });
    expect(result.items.map((item) => item.cardId).sort()).toEqual(['b', 'e']);
  });

  it('returns due cards in exact due order, which is neither insertion nor reverse', () => {
    const result = buildReviewQueue({
      cards: [card('a', 'g1'), card('b', 'g2'), card('c', 'g3')],
      states: [
        { cardId: 'a', dueAt: 30 },
        { cardId: 'b', dueAt: 10 },
        { cardId: 'c', dueAt: 20 }
      ],
      now: NOW,
      newCardsPerDay: 0,
      mode: 'scheduled'
    });
    expect(result.items.map((item) => item.cardId)).toEqual(['b', 'c', 'a']);
    expect(result.items.every((item) => item.origin === 'due')).toBe(true);
    expect(result.dueTotal).toBe(3);
    expect(result.dueIncluded).toBe(3);
  });

  it('round-robins interleaved cards without losing entries', () => {
    const result = interleaveByGroup(cards);
    expect(result).toHaveLength(cards.length);
    expect(new Set(result.map((item) => item.id)).size).toBe(cards.length);
    expect(result[0]?.conceptIds[0]).not.toBe(result[1]?.conceptIds[0]);
    expect(result.map((item) => item.id)).toEqual(['a', 'b', 'd', 'c', 'e', 'f']);
  });

  it('fills new-card slots across groups before concentrating one category', () => {
    // Sorted ids put every a* card inside one group first; slicing the sorted
    // list before interleaving would select three cards from the same group.
    const uneven = [
      card('a1', 'g1'),
      card('a2', 'g1'),
      card('a3', 'g1'),
      card('a4', 'g1'),
      card('a5', 'g1'),
      card('a6', 'g1'),
      card('z1', 'g2'),
      card('z2', 'g3')
    ];
    const result = buildReviewQueue({
      cards: uneven,
      states: [],
      now: NOW,
      newCardsPerDay: 3,
      mode: 'scheduled'
    });
    expect(result.newIncluded).toBe(3);
    expect(new Set(result.items.map((item) => item.cardId.replace(/[0-9]/g, '')))).toEqual(
      new Set(['a', 'z'])
    );
    expect(selectAcrossGroups(uneven, 3).map((item) => item.group)).toEqual(['g1', 'g2', 'g3']);
  });

  it('counts only scheduled new cards from the local day', () => {
    const today = new Date(2026, 5, 10, 9, 0, 0).getTime();
    const yesterday = new Date(2026, 5, 9, 23, 0, 0).getTime();
    const events = [
      { wasNew: true, mode: 'scheduled', timestamp: today },
      { wasNew: true, mode: 'scheduled', timestamp: today + 1000 },
      { wasNew: true, mode: 'free', timestamp: today },
      { wasNew: true, mode: 'scheduled', timestamp: yesterday }
    ];
    expect(countIntroducedToday(events, today)).toBe(2);
    expect(localDayKey(today)).toBe('2026-06-10');
  });
});
