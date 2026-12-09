import type {
  Attempt,
  ExerciseMode,
  FsrsState,
  RatingName,
  ReviewEvent,
  ReviewMode,
  ReviewStateRecord,
  SessionKind,
  SessionQueueItem,
  SessionRecord
} from '../learning/types.ts';
import {
  getDb,
  newRecordId,
  type AcademyPreferences,
  type BookmarkRecord,
  type ChallengeRecord,
  type DraftRecord,
  type NoteRecord,
  type NoteKind
} from './db.ts';
import { countIntroducedToday } from '../review/queue.ts';
import {
  MAX_ATTEMPT_RESPONSES,
  MAX_BOOKMARK_TITLE,
  MAX_BOOKMARK_URL,
  MAX_CHALLENGE_REFLECTION,
  MAX_NOTE_TEXT,
  MAX_RESPONSE_TEXT
} from '../../schemas/limits.ts';
import {
  advanceSession,
  reconcileSessionQueue,
  trimNewItemsForBudget,
  type SessionOutcome
} from '../learning/session.ts';

export async function getPreferences(academyId: string): Promise<AcademyPreferences | undefined> {
  return getDb().preferences.get(`academy:${academyId}`);
}

export async function savePreferences(
  academyId: string,
  values: { dailyMinutes: number; newCardsPerDay: number }
): Promise<void> {
  const dailyMinutes = Math.min(60, Math.max(5, Math.round(values.dailyMinutes)));
  const newCardsPerDay = Math.min(30, Math.max(1, Math.round(values.newCardsPerDay)));
  const record: AcademyPreferences = {
    key: `academy:${academyId}`,
    academyId,
    dailyMinutes,
    newCardsPerDay,
    updatedAt: Date.now()
  };
  await getDb().preferences.put(record);
}

export async function getReviewState(
  academyId: string,
  cardId: string
): Promise<ReviewStateRecord | undefined> {
  return getDb().reviewStates.get([academyId, cardId]);
}

export async function getReviewStates(academyId: string): Promise<ReviewStateRecord[]> {
  return getDb().reviewStates.where('academyId').equals(academyId).toArray();
}

export async function getReviewEvents(academyId: string): Promise<ReviewEvent[]> {
  return getDb().reviewEvents.where('academyId').equals(academyId).toArray();
}

export async function getAttempts(academyId: string): Promise<Attempt[]> {
  return getDb().attempts.where('academyId').equals(academyId).toArray();
}

export async function getAttempt(attemptId: string): Promise<Attempt | undefined> {
  return getDb().attempts.get(attemptId);
}

export async function getIntroducedToday(academyId: string, now = Date.now()): Promise<number> {
  const events = await getReviewEvents(academyId);
  return countIntroducedToday(events, now);
}

export interface CommitReviewInput {
  academyId: string;
  sessionId: string;
  cardId: string;
  rating: RatingName;
  mode: ReviewMode;
  now: number;
  expectedCursor: number;
  expectedStateUpdatedAt: number | null;
  nextState?: FsrsState;
  /** Current cap, used only to refuse spending a new-card slot twice. */
  newCardsPerDay?: number;
}

export type CommitReviewConflict = 'state' | 'session' | 'item' | 'kind';

export type CommitReviewResult =
  | { status: 'committed'; dueAtAfter: string | null; session: SessionRecord }
  | { status: 'duplicate' }
  | { status: 'conflict'; reason: CommitReviewConflict }
  | { status: 'limit'; remainingNew: number }
  | { status: 'missing-session' };

export async function commitReview(input: CommitReviewInput): Promise<CommitReviewResult> {
  const db = getDb();
  const eventId = `${input.mode === 'free' ? 'free' : 'review'}:${input.sessionId}:${input.cardId}`;

  return db.transaction(
    'rw',
    db.reviewEvents,
    db.reviewStates,
    db.sessions,
    db.preferences,
    async () => {
      const session = await db.sessions.get(input.sessionId);
      if (!session || session.academyId !== input.academyId) {
        return { status: 'missing-session' as const };
      }
      if (session.kind !== 'review')
        return { status: 'conflict' as const, reason: 'kind' as const };
      if (session.mode !== input.mode)
        return { status: 'conflict' as const, reason: 'kind' as const };
      const existingEvent = await db.reviewEvents.get(eventId);
      if (existingEvent) return { status: 'duplicate' as const };
      if (session.status !== 'active' || session.cursor !== input.expectedCursor) {
        return { status: 'conflict' as const, reason: 'session' as const };
      }
      // The item at the cursor must be exactly the card the caller is rating.
      const item = session.queue[session.cursor];
      if (item?.kind !== 'review' || item.cardId !== input.cardId) {
        return { status: 'conflict' as const, reason: 'item' as const };
      }

      const currentState = await db.reviewStates.get([input.academyId, input.cardId]);
      if (input.mode === 'scheduled') {
        if ((currentState?.updatedAt ?? null) !== input.expectedStateUpdatedAt) {
          return { status: 'conflict' as const, reason: 'state' as const };
        }
        if (!input.nextState) {
          throw new Error('A scheduled review requires the next FSRS state');
        }
      }

      const wasNew = currentState === undefined;
      if (wasNew && input.mode === 'scheduled') {
        // The cap is re-checked inside the same transaction that writes the
        // event, so two tabs (or a resumed session) cannot both spend the last
        // new-card slot of the local day.
        const preference = await db.preferences.get(`academy:${input.academyId}`);
        const cap = preference?.newCardsPerDay ?? input.newCardsPerDay ?? 5;
        const events = await db.reviewEvents.where('academyId').equals(input.academyId).toArray();
        const introduced = countIntroducedToday(events, input.now);
        if (introduced >= cap) {
          return { status: 'limit' as const, remainingNew: 0 };
        }
      }

      const event: ReviewEvent = {
        eventId,
        academyId: input.academyId,
        sessionId: input.sessionId,
        cardId: input.cardId,
        rating: input.rating,
        mode: input.mode,
        wasNew,
        timestamp: input.now,
        dueAtAfter: input.mode === 'scheduled' ? (input.nextState?.dueAt ?? null) : null,
        scheduledDays: input.mode === 'scheduled' ? (input.nextState?.scheduledDays ?? null) : null
      };
      await db.reviewEvents.add(event);

      if (input.mode === 'scheduled' && input.nextState) {
        const record: ReviewStateRecord = {
          academyId: input.academyId,
          cardId: input.cardId,
          dueAt: Date.parse(input.nextState.dueAt),
          updatedAt: input.now,
          state: input.nextState
        };
        await db.reviewStates.put(record);
      }

      const updated = advanceSession(session, { kind: 'review', rating: input.rating }, input.now);
      await db.sessions.put(updated);

      return {
        status: 'committed' as const,
        dueAtAfter: event.dueAtAfter,
        session: updated
      };
    }
  );
}

export interface CommitAttemptInput {
  attemptId: string;
  academyId: string;
  exerciseId: string;
  mode: ExerciseMode;
  sessionId?: string;
  response: string[];
  correct: boolean | null;
  selfRating?: number;
  durationMs?: number;
  now?: number;
  expectedCursor?: number;
  expectedKind?: SessionKind;
  /**
   * `awaitRating` writes a self-assessed attempt without moving the cursor;
   * `setAttemptSelfRating` advances it when the rating arrives. Objective and
   * reflection attempts advance immediately.
   */
  finalize?: 'advance' | 'awaitRating';
}

export type CommitAttemptResult =
  | { status: 'committed'; session?: SessionRecord; attempt: Attempt }
  | { status: 'duplicate'; attempt: Attempt }
  | { status: 'conflict'; reason: 'slot' | 'cursor' | 'kind' | 'status' }
  | { status: 'missing-session' };

function expectedSessionKind(mode: ExerciseMode): SessionKind {
  return mode === 'assessment' ? 'assessment' : 'practice';
}

export async function commitAttempt(input: CommitAttemptInput): Promise<CommitAttemptResult> {
  const db = getDb();
  const now = input.now ?? Date.now();
  return db.transaction('rw', db.attempts, db.sessions, async () => {
    const existing = await db.attempts.get(input.attemptId);
    if (existing) return { status: 'duplicate' as const, attempt: existing };

    const session = input.sessionId ? await db.sessions.get(input.sessionId) : undefined;
    if (input.sessionId) {
      if (!session || session.academyId !== input.academyId) {
        return { status: 'missing-session' as const };
      }
      const kind = input.expectedKind ?? expectedSessionKind(input.mode);
      if (session.kind !== kind) {
        return { status: 'conflict' as const, reason: 'kind' as const };
      }
      if (session.status !== 'active') {
        return { status: 'conflict' as const, reason: 'status' as const };
      }
      if (input.expectedCursor !== undefined && session.cursor !== input.expectedCursor) {
        return { status: 'conflict' as const, reason: 'cursor' as const };
      }
      const item = session.queue[session.cursor];
      if (item?.kind !== 'exercise' || item.exerciseId !== input.exerciseId) {
        return { status: 'conflict' as const, reason: 'slot' as const };
      }
      // One logical slot has one answer, regardless of the caller's attempt id
      // or a concurrent tab that started with a different run id.
      const sameSlot = await db.attempts
        .where('sessionId')
        .equals(session.sessionId)
        .filter(
          (attempt) =>
            attempt.academyId === input.academyId && attempt.exerciseId === input.exerciseId
        )
        .first();
      if (sameSlot) return { status: 'duplicate' as const, attempt: sameSlot };
    }

    if (input.finalize === 'awaitRating' && input.correct !== null) {
      throw new Error('An awaiting-rating attempt must have a null correctness');
    }
    if (
      input.response.length > MAX_ATTEMPT_RESPONSES ||
      input.response.some((value) => typeof value !== 'string' || value.length > MAX_RESPONSE_TEXT)
    ) {
      throw new Error('پاسخ تمرین از حد مجاز طولانی‌تر است و ذخیره نشد.');
    }

    const attempt: Attempt = {
      attemptId: input.attemptId,
      academyId: input.academyId,
      exerciseId: input.exerciseId,
      mode: input.mode,
      sessionId: input.sessionId,
      response: input.response,
      correct: input.correct,
      selfRating: input.selfRating,
      durationMs: input.durationMs,
      timestamp: now
    };
    await db.attempts.add(attempt);

    let updatedSession: SessionRecord | undefined;
    if (session) {
      if (input.finalize === 'awaitRating') {
        updatedSession = session;
      } else {
        const outcome: SessionOutcome =
          input.correct === null
            ? typeof input.selfRating === 'number'
              ? { kind: 'selfAssessed', rating: input.selfRating }
              : { kind: 'reflection' }
            : { kind: 'objective', correct: input.correct };
        updatedSession = advanceSession(session, outcome, now);
        await db.sessions.put(updatedSession);
      }
    }

    return { status: 'committed' as const, session: updatedSession, attempt };
  });
}

/**
 * Creates a session transactionally and closes any other active session of the
 * same kind. Without this, an older scheduled session can be orphaned by a
 * focus/free run and later become "latest active" again.
 */
export async function startSession(
  session: SessionRecord,
  now = Date.now()
): Promise<SessionRecord> {
  const db = getDb();
  return db.transaction('rw', db.sessions, async () => {
    const active = await db.sessions
      .where('[academyId+kind]')
      .equals([session.academyId, session.kind])
      .filter((row) => row.status === 'active' && row.sessionId !== session.sessionId)
      .toArray();
    for (const row of active) {
      await db.sessions.put({
        ...row,
        cursor: row.queue.length,
        status: 'complete',
        updatedAt: now,
        completedAt: row.completedAt ?? now
      });
    }
    await db.sessions.put(session);
    return session;
  });
}

/** Ends the current session explicitly (for example when the new-card cap is hit). */
export async function finishSession(
  sessionId: string,
  now = Date.now()
): Promise<SessionRecord | undefined> {
  const db = getDb();
  return db.transaction('rw', db.sessions, async () => {
    const session = await db.sessions.get(sessionId);
    if (!session) return undefined;
    if (session.status !== 'active') return session;
    const updated: SessionRecord = {
      ...session,
      cursor: session.queue.length,
      status: 'complete',
      updatedAt: now,
      completedAt: session.completedAt ?? now
    };
    await db.sessions.put(updated);
    return updated;
  });
}

export async function saveSession(session: SessionRecord): Promise<void> {
  await getDb().sessions.put(session);
}

/**
 * Reconciles the stored session, not a caller's stale copy, so a repair in one
 * tab can never overwrite a newer cursor from another tab.
 */
export async function reconcileStoredSession(
  sessionId: string,
  isCurrent: (item: SessionQueueItem) => boolean,
  now = Date.now()
): Promise<SessionRecord | undefined> {
  const db = getDb();
  return db.transaction('rw', db.sessions, async () => {
    const current = await db.sessions.get(sessionId);
    if (!current) return undefined;
    const next = reconcileSessionQueue(current, isCurrent, now);
    if (next !== current) await db.sessions.put(next);
    return next;
  });
}

/**
 * Applies the current local-day new-card budget to the stored session. Called
 * on resume so a queue allocated under older preferences or yesterday's clock
 * cannot spend slots that are no longer available.
 */
export async function reconcileSessionBudget(
  sessionId: string,
  remainingNew: number,
  now = Date.now()
): Promise<SessionRecord | undefined> {
  const db = getDb();
  return db.transaction('rw', db.sessions, async () => {
    const current = await db.sessions.get(sessionId);
    if (!current) return undefined;
    const next = trimNewItemsForBudget(current, remainingNew, now);
    if (next !== current) await db.sessions.put(next);
    return next;
  });
}

export async function getSession(sessionId: string): Promise<SessionRecord | undefined> {
  return getDb().sessions.get(sessionId);
}

export async function getActiveSession(
  academyId: string,
  kind: SessionKind
): Promise<SessionRecord | undefined> {
  const records = await getDb()
    .sessions.where('academyId')
    .equals(academyId)
    .filter((session) => session.status === 'active' && session.kind === kind)
    .toArray();
  return records.sort((a, b) => b.updatedAt - a.updatedAt)[0];
}

export async function getBookmarks(academyId: string): Promise<BookmarkRecord[]> {
  const rows = await getDb().bookmarks.where('academyId').equals(academyId).toArray();
  return rows.sort((a, b) => b.createdAt - a.createdAt);
}

export async function isBookmarked(academyId: string, contentId: string): Promise<boolean> {
  return (await getDb().bookmarks.get([academyId, contentId])) !== undefined;
}

export async function toggleBookmark(
  record: Omit<BookmarkRecord, 'createdAt'> & { createdAt?: number }
): Promise<boolean> {
  const db = getDb();
  return db.transaction('rw', db.bookmarks, async () => {
    const key: [string, string] = [record.academyId, record.contentId];
    const existing = await db.bookmarks.get(key);
    if (existing) {
      await db.bookmarks.delete(key);
      return false;
    }
    const title = record.title.trim().slice(0, MAX_BOOKMARK_TITLE);
    const url = record.url.trim().slice(0, MAX_BOOKMARK_URL);
    if (!title || !url || url.split('/').includes('..') || url.includes('\\')) {
      throw new Error('نشانک معتبر نیست و ذخیره نشد.');
    }
    await db.bookmarks.put({
      ...record,
      title,
      url,
      createdAt: record.createdAt ?? Date.now()
    });
    return true;
  });
}

export async function getNotes(academyId: string): Promise<NoteRecord[]> {
  const rows = await getDb().notes.where('academyId').equals(academyId).toArray();
  return rows.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getNoteForContent(
  academyId: string,
  contentId: string
): Promise<NoteRecord | undefined> {
  const rows = await getDb()
    .notes.where('[academyId+contentId]')
    .equals([academyId, contentId])
    .toArray();
  return rows.sort((a, b) => b.updatedAt - a.updatedAt)[0];
}

export async function saveNote(input: {
  noteId?: string;
  academyId: string;
  contentId: string | null;
  kind: NoteKind;
  text: string;
  now?: number;
}): Promise<NoteRecord> {
  const text = input.text.trim().slice(0, MAX_NOTE_TEXT);
  if (!text) throw new Error('یادداشت خالی است.');
  const now = input.now ?? Date.now();
  const db = getDb();
  return db.transaction('rw', db.notes, async () => {
    const existing = input.noteId ? await db.notes.get(input.noteId) : undefined;
    const record: NoteRecord = {
      noteId: existing?.noteId ?? newRecordId('note'),
      academyId: input.academyId,
      contentId: input.contentId,
      kind: input.kind,
      text,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now
    };
    await db.notes.put(record);
    return record;
  });
}

export async function deleteNote(noteId: string): Promise<void> {
  await getDb().notes.delete(noteId);
}

export async function getChallenges(academyId: string): Promise<ChallengeRecord[]> {
  return getDb().challenges.where('academyId').equals(academyId).toArray();
}

export async function setChallengeState(input: {
  academyId: string;
  challengeId: string;
  status: ChallengeRecord['status'];
  reflection?: string;
  now?: number;
}): Promise<ChallengeRecord> {
  const db = getDb();
  return db.transaction('rw', db.challenges, async () => {
    const existing = await db.challenges.get([input.academyId, input.challengeId]);
    // Length rules are shared with the backup schema; the writer never stores
    // a value the exporter would reject.
    const reflection =
      input.reflection === undefined
        ? (existing?.reflection ?? '')
        : input.reflection.slice(0, MAX_CHALLENGE_REFLECTION);
    const record: ChallengeRecord = {
      academyId: input.academyId,
      challengeId: input.challengeId,
      status: input.status,
      reflection,
      updatedAt: input.now ?? Date.now()
    };
    await db.challenges.put(record);
    return record;
  });
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  const record = await getDb().meta.get(key);
  return record?.value as T | undefined;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await getDb().meta.put({ key, value, updatedAt: Date.now() });
}

export interface StorageStats {
  reviewStates: number;
  attempts: number;
  notes: number;
  bookmarks: number;
}

export async function getStorageStats(academyId: string): Promise<StorageStats> {
  const db = getDb();
  return {
    reviewStates: await db.reviewStates.where('academyId').equals(academyId).count(),
    attempts: await db.attempts.where('academyId').equals(academyId).count(),
    notes: await db.notes.where('academyId').equals(academyId).count(),
    bookmarks: await db.bookmarks.where('academyId').equals(academyId).count()
  };
}

export async function setAttemptSelfRating(
  attemptId: string,
  selfRating: number,
  now = Date.now()
): Promise<{ ok: boolean; session?: SessionRecord; error?: string }> {
  const rating = Math.min(4, Math.max(1, Math.round(selfRating)));
  const db = getDb();
  return db.transaction('rw', db.attempts, db.sessions, async () => {
    const attempt = await db.attempts.get(attemptId);
    if (!attempt) return { ok: false, error: 'تلاش ذخیره‌شده پیدا نشد.' };
    if (attempt.correct !== null) {
      return { ok: false, error: 'این تمرین خودارزیابی ندارد.' };
    }
    if (typeof attempt.selfRating === 'number') {
      return {
        ok: true,
        session: attempt.sessionId ? await db.sessions.get(attempt.sessionId) : undefined
      };
    }
    if (attempt.sessionId) {
      const existing = await db.sessions.get(attempt.sessionId);
      if (!existing) {
        return { ok: false, error: 'جلسهٔ این پاسخ پیدا نشد؛ خودارزیابی ثبت نشد.' };
      }
      const item = existing.queue[existing.cursor];
      const isCurrentItem =
        existing.status === 'active' &&
        item?.kind === 'exercise' &&
        item.exerciseId === attempt.exerciseId;
      if (!isCurrentItem) {
        return {
          ok: false,
          error: 'این پاسخ دیگر جایگاه فعلی جلسه نیست؛ صفحه را دوباره بارگذاری کن.'
        };
      }
      await db.attempts.update(attemptId, { selfRating: rating });
      const session = advanceSession(existing, { kind: 'selfAssessed', rating }, now);
      await db.sessions.put(session);
      return { ok: true, session };
    }
    await db.attempts.update(attemptId, { selfRating: rating });
    return { ok: true };
  });
}

export async function getAttemptsBySession(sessionId: string): Promise<Attempt[]> {
  return getDb().attempts.where('sessionId').equals(sessionId).toArray();
}

/* ----------------------------------------------------------------------------
 * Multi-step drafts
 * ------------------------------------------------------------------------- */

export function draftId(scope: DraftRecord['scope'], owner: string, exerciseId: string): string {
  return `${scope}:${owner}:${exerciseId}`;
}

export async function getDraft(draftIdValue: string): Promise<DraftRecord | undefined> {
  return getDb().drafts.get(draftIdValue);
}

export async function saveDraft(input: {
  draftId: string;
  academyId: string;
  scope: DraftRecord['scope'];
  sessionId: string | null;
  exerciseId: string;
  revision: string;
  stepIndex: number;
  answers: Record<string, string>;
  feedbackShown: string[];
  now?: number;
}): Promise<DraftRecord> {
  if (
    !Number.isSafeInteger(input.stepIndex) ||
    input.stepIndex < 0 ||
    input.stepIndex > 100 ||
    input.feedbackShown.length > 100
  ) {
    throw new Error('پیشرفت گام معتبر نیست.');
  }
  const answers: Record<string, string> = {};
  for (const [key, value] of Object.entries(input.answers)) {
    if (key.length > 200 || typeof value !== 'string' || value.length > 500) {
      throw new Error('پاسخ گام معتبر نیست.');
    }
    answers[key] = value;
  }
  const record: DraftRecord = {
    draftId: input.draftId,
    academyId: input.academyId,
    scope: input.scope,
    sessionId: input.sessionId,
    exerciseId: input.exerciseId,
    revision: input.revision,
    stepIndex: input.stepIndex,
    answers,
    feedbackShown: [...new Set(input.feedbackShown)].slice(0, 100),
    updatedAt: input.now ?? Date.now()
  };
  await getDb().drafts.put(record);
  return record;
}

export async function deleteDraft(draftIdValue: string): Promise<void> {
  await getDb().drafts.delete(draftIdValue);
}
