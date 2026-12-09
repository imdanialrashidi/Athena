import type {
  Attempt,
  BuildSessionOptions,
  RatingName,
  SessionQueueItem,
  SessionRecord
} from '../learning/types.ts';

/**
 * The domain event that moves a session forward. Counts and completion are
 * derived here, never by the caller. A self-assessed answer writes its attempt
 * first and advances only when the rating arrives.
 */
export type SessionOutcome =
  | { kind: 'review'; rating: RatingName }
  | { kind: 'objective'; correct: boolean }
  | { kind: 'selfAssessed'; rating: number }
  | { kind: 'reflection' };

/**
 * The phase of the current queue item. `awaitingRating` is derived from an
 * unrated self-assessed attempt at the cursor, so it survives a reload without
 * adding a field to the persisted session or the backup format.
 */
export type SessionStage =
  | { phase: 'item'; index: number; item: SessionQueueItem }
  | { phase: 'awaitingRating'; index: number; item: SessionQueueItem; attempt: Attempt }
  | { phase: 'summary' };

export function newSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `session-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createSession(options: BuildSessionOptions): SessionRecord {
  const now = options.now ?? Date.now();
  const queue = dedupeQueue(options.queue);
  if (queue.length === 0) {
    throw new Error('Cannot create an empty session');
  }
  return {
    sessionId: (options.idFactory ?? newSessionId)(),
    academyId: options.academyId,
    kind: options.kind,
    mode: options.mode,
    queue,
    cursor: 0,
    status: 'active',
    counts: {
      again: 0,
      hard: 0,
      good: 0,
      easy: 0,
      correct: 0,
      incorrect: 0,
      selfAssessed: 0
    },
    focusConceptId: options.focusConceptId,
    createdAt: now,
    updatedAt: now
  };
}

function dedupeQueue(queue: SessionQueueItem[]): SessionQueueItem[] {
  const seen = new Set<string>();
  return queue.filter((item) => {
    const key = item.kind === 'review' ? `review:${item.cardId}` : `exercise:${item.exerciseId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Drops queue items whose content no longer exists and re-derives the cursor
 * from the kept prefix. A session that loses its last item becomes complete;
 * a completed session stays complete. Returns the same object when nothing
 * changed, so callers can skip a write.
 */
export function reconcileSessionQueue(
  session: SessionRecord,
  isCurrent: (item: SessionQueueItem) => boolean,
  now = Date.now()
): SessionRecord {
  const queue = session.queue.filter(isCurrent);
  if (queue.length === session.queue.length) return session;
  const keptPrefix = session.queue.slice(0, session.cursor).filter(isCurrent).length;
  const cursor = Math.min(keptPrefix, queue.length);
  const complete = session.status === 'complete' || cursor >= queue.length;
  return {
    ...session,
    queue,
    cursor,
    status: complete ? 'complete' : 'active',
    updatedAt: now,
    completedAt: complete ? (session.completedAt ?? now) : undefined
  };
}

/**
 * Removes scheduled *new* items that no longer fit the current local-day
 * budget. Items before the cursor were already introduced (their events are in
 * the budget count); only upcoming allocation is trimmed. The deterministic
 * order of the remaining items is preserved.
 */
export function trimNewItemsForBudget(
  session: SessionRecord,
  remainingNew: number,
  now = Date.now()
): SessionRecord {
  if (session.mode !== 'scheduled') return session;
  let keptNew = 0;
  const queue = session.queue.filter((item, index) => {
    if (index < session.cursor) return true;
    if (item.kind !== 'review' || item.origin !== 'new') return true;
    keptNew += 1;
    return keptNew <= remainingNew;
  });
  if (queue.length === session.queue.length) return session;
  const keptPrefix = Math.min(session.cursor, queue.length);
  const complete = session.status === 'complete' || keptPrefix >= queue.length;
  return {
    ...session,
    queue,
    cursor: keptPrefix,
    status: complete ? 'complete' : 'active',
    updatedAt: now,
    completedAt: complete ? (session.completedAt ?? now) : undefined
  };
}

/**
 * Applies one outcome to a session. This is the only place that moves the
 * cursor, updates counts, or marks completion; storage calls it inside the
 * same transaction as the event or attempt write.
 */
export function advanceSession(
  session: SessionRecord,
  outcome: SessionOutcome,
  now = Date.now()
): SessionRecord {
  if (session.status !== 'active' || session.cursor >= session.queue.length) {
    return session;
  }

  const counts = { ...session.counts };
  switch (outcome.kind) {
    case 'review':
      counts[outcome.rating] += 1;
      break;
    case 'objective':
      if (outcome.correct) counts.correct += 1;
      else counts.incorrect += 1;
      break;
    case 'selfAssessed':
      counts.selfAssessed += 1;
      break;
    case 'reflection':
      break;
  }

  const nextCursor = session.cursor + 1;
  const complete = nextCursor >= session.queue.length;
  return {
    ...session,
    cursor: nextCursor,
    counts,
    status: complete ? 'complete' : 'active',
    updatedAt: now,
    completedAt: complete ? (session.completedAt ?? now) : undefined
  };
}

/**
 * Reads the phase of the current item. A self-assessed attempt that has been
 * written but not rated keeps the cursor on its item, so a reload lands on the
 * rating instead of skipping it.
 */
export function sessionStage(session: SessionRecord, attempts: Attempt[]): SessionStage {
  if (session.status === 'complete' || session.cursor >= session.queue.length) {
    return { phase: 'summary' };
  }
  const item = session.queue[session.cursor];
  if (!item) return { phase: 'summary' };

  if (item.kind === 'exercise') {
    const pending = attempts.find(
      (attempt) =>
        attempt.sessionId === session.sessionId &&
        attempt.exerciseId === item.exerciseId &&
        attempt.correct === null &&
        typeof attempt.selfRating !== 'number'
    );
    if (pending) {
      return { phase: 'awaitingRating', index: session.cursor, item, attempt: pending };
    }
  }

  return { phase: 'item', index: session.cursor, item };
}
