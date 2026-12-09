import type { QueueCard, QueueInput, QueueResult } from '../learning/types.ts';
import { seededShuffle } from '../seeded.ts';

/**
 * Builds a deterministic review queue: due cards first, then a capped number of
 * new cards. Within each phase, cards are interleaved by category so a session
 * does not drill one concept in a block. Free review never affects scheduling.
 */
export function buildReviewQueue(input: QueueInput): QueueResult {
  const {
    cards,
    states,
    now,
    newCardsPerDay,
    maxDue = 40,
    mode,
    seed,
    focusConceptIds,
    introducedToday = 0
  } = input;

  const focus = focusConceptIds && focusConceptIds.length > 0 ? new Set(focusConceptIds) : null;
  const eligible = focus
    ? cards.filter((card) => card.conceptIds.some((id) => focus.has(id)))
    : cards;

  if (mode === 'free') {
    const selected = seededShuffle(eligible, seed ?? `free:${now}`).slice(0, Math.min(maxDue, 12));
    return {
      items: selected.map((card) => ({ cardId: card.id, origin: 'free' as const })),
      dueTotal: 0,
      dueIncluded: 0,
      newIncluded: 0,
      newLimitedByBacklog: false,
      newRemainingToday: Math.max(0, newCardsPerDay - introducedToday)
    };
  }

  const cardById = new Map(eligible.map((card) => [card.id, card]));
  const stateById = new Map(states.map((state) => [state.cardId, state]));

  const dueCards = states
    .filter((state) => state.dueAt <= now && cardById.has(state.cardId))
    .sort((a, b) => a.dueAt - b.dueAt || a.cardId.localeCompare(b.cardId))
    .map((state) => cardById.get(state.cardId))
    .filter((card): card is QueueCard => Boolean(card));

  const dueTotal = dueCards.length;
  const dueIncludedCards = dueCards.slice(0, maxDue);
  const interleavedDue = interleaveByGroup(dueIncludedCards);

  const newRemainingBeforeBacklog = Math.max(0, newCardsPerDay - introducedToday);
  const newLimitedByBacklog = dueTotal >= 15;
  const effectiveNewLimit = newLimitedByBacklog
    ? Math.min(newRemainingBeforeBacklog, dueTotal >= 30 ? 1 : 2)
    : newRemainingBeforeBacklog;

  const newCards = eligible
    .filter((card) => !stateById.has(card.id))
    .sort((a, b) => a.id.localeCompare(b.id));

  // Pick across groups before filling the remaining slots. Slicing the sorted
  // list first could concentrate every new card in one category.
  const selectedNew = selectAcrossGroups(newCards, effectiveNewLimit);

  return {
    items: [
      ...interleavedDue.map((card) => ({ cardId: card.id, origin: 'due' as const })),
      ...selectedNew.map((card) => ({ cardId: card.id, origin: 'new' as const }))
    ],
    dueTotal,
    dueIncluded: Math.min(dueTotal, maxDue),
    newIncluded: selectedNew.length,
    newLimitedByBacklog,
    newRemainingToday: Math.max(0, newRemainingBeforeBacklog - selectedNew.length)
  };
}

/**
 * Round-robin by group while preserving the order inside each group. This is a
 * bounded interleaving policy, not a claim of an optimal learning sequence.
 */
function groupKey(card: { conceptIds: string[]; group?: string }): string {
  return card.group ?? card.conceptIds[0] ?? 'ungrouped';
}

function groupCards<T extends { conceptIds: string[]; group?: string }>(cards: T[]): T[][] {
  const groups = new Map<string, T[]>();
  const order: string[] = [];
  for (const card of cards) {
    const key = groupKey(card);
    if (!groups.has(key)) {
      groups.set(key, []);
      order.push(key);
    }
    groups.get(key)?.push(card);
  }
  return order.map((key) => groups.get(key) ?? []);
}

/** Deterministic round-robin selection across groups before a slot cap. */
export function selectAcrossGroups<T extends { conceptIds: string[]; id: string; group?: string }>(
  cards: T[],
  limit: number
): T[] {
  if (limit <= 0) return [];
  const buckets = groupCards(cards);
  const selected: T[] = [];
  let cursor = 0;
  while (selected.length < limit && buckets.some((bucket) => bucket.length > 0)) {
    const bucket = buckets[cursor % buckets.length];
    cursor += 1;
    const next = bucket?.shift();
    if (next) selected.push(next);
  }
  return selected;
}

export function interleaveByGroup<T extends { conceptIds: string[]; id: string; group?: string }>(
  cards: T[]
): T[] {
  const groups = new Map<string, T[]>();
  const order: string[] = [];
  for (const card of cards) {
    const group = groupKey(card);
    if (!groups.has(group)) {
      groups.set(group, []);
      order.push(group);
    }
    groups.get(group)?.push(card);
  }
  const result: T[] = [];
  let remaining = cards.length;
  let cursor = 0;
  while (remaining > 0) {
    const key = order[cursor % order.length];
    cursor += 1;
    if (!key) break;
    const bucket = groups.get(key);
    const next = bucket?.shift();
    if (next) {
      result.push(next);
      remaining -= 1;
    }
    if (order.every((name) => (groups.get(name)?.length ?? 0) === 0)) break;
  }
  return result;
}

/** How many of today's new-card budget remain, from durable review history. */
export function remainingNewBudget(
  events: Array<{ wasNew: boolean; mode: string; timestamp: number }>,
  newCardsPerDay: number,
  now: number
): number {
  return Math.max(0, newCardsPerDay - countIntroducedToday(events, now));
}

export function countIntroducedToday(
  events: Array<{ wasNew: boolean; mode: string; timestamp: number }>,
  now: number
): number {
  const today = localDayKey(now);
  return events.filter(
    (event) => event.wasNew && event.mode === 'scheduled' && localDayKey(event.timestamp) === today
  ).length;
}

export function localDayKey(timestamp: number | Date): string {
  const date = typeof timestamp === 'number' ? new Date(timestamp) : timestamp;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
