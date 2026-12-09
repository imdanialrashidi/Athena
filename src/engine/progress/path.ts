export interface PathStepLike {
  id: string;
  slug: string;
  title: string;
  cardIds: string[];
}

export interface PathCompletion<T extends PathStepLike = PathStepLike> {
  done: number;
  total: number;
  ratio: number;
  next?: T;
  doneIds: Set<string>;
}

/**
 * One rule shared by the path page and Today: a step is complete when at least
 * one of its cards has a scheduled review state. Reading alone does not count.
 */
export function pathCompletion<T extends PathStepLike>(
  steps: T[],
  reviewedCardIds: Iterable<string>
): PathCompletion<T> {
  const reviewed = new Set(reviewedCardIds);
  const doneIds = new Set(
    steps
      .filter((step) => step.cardIds.some((cardId) => reviewed.has(cardId)))
      .map((step) => step.id)
  );
  const next = steps.find((step) => !doneIds.has(step.id));
  return {
    done: doneIds.size,
    total: steps.length,
    ratio: steps.length === 0 ? 0 : doneIds.size / steps.length,
    next,
    doneIds
  };
}
