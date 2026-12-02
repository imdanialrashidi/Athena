import type {
  Attempt,
  ExerciseMode,
  FsrsState,
  RatingName,
  ReviewEvent,
  ReviewMode,
  ReviewStateRecord,
  SessionKind,
  SessionRecord
} from '../learning/types.ts';
import {
  getDb,
  newRecordId,
  type AcademyPreferences,
  type BookmarkRecord,
  type ChallengeRecord,
  type NoteRecord,
  type NoteKind
} from './db.ts';
import { countIntroducedToday } from '../review/queue.ts';
import { advanceSession, type SessionOutcome } from '../learning/session.ts';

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
}

export type CommitReviewResult =
  | { status: 'committed'; dueAtAfter: string | null; session: SessionRecord }
  | { status: 'duplicate' }
  | { status: 'conflict'; reason: 'state' | 'session' }
  | { status: 'missing-session' };

export async function commitReview(input: CommitReviewInput): Promise<CommitReviewResult> {
  const db = getDb();
  const eventId = `${input.mode === 'free' ? 'free' : 'review'}:${input.sessionId}:${input.cardId}`;

  return db.transaction('rw', db.reviewEvents, db.reviewStates, db.sessions, async () => {
    const session = await db.sessions.get(input.sessionId);
    if (!session || session.academyId !== input.academyId) {
      return { status: 'missing-session' as const };
    }
    const existingEvent = await db.reviewEvents.get(eventId);
    if (existingEvent) return { status: 'duplicate' as const };
    if (session.status !== 'active' || session.cursor !== input.expectedCursor) {
      return { status: 'conflict' as const, reason: 'session' as const };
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
  });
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
  /**
   * `awaitRating` writes a self-assessed attempt without moving the cursor;
   * `setAttemptSelfRating` advances it when the rating arrives. Objective and
   * reflection attempts advance immediately.
   */
  finalize?: 'advance' | 'awaitRating';
}

export type CommitAttemptResult =
  | { status: 'committed'; session?: SessionRecord }
  | { status: 'duplicate' }
  | { status: 'conflict' }
  | { status: 'missing-session' };

export async function commitAttempt(input: CommitAttemptInput): Promise<CommitAttemptResult> {
  const db = getDb();
  const now = input.now ?? Date.now();
  return db.transaction('rw', db.attempts, db.sessions, async () => {
    if (await db.attempts.get(input.attemptId)) return { status: 'duplicate' as const };

    const session = input.sessionId ? await db.sessions.get(input.sessionId) : undefined;
    if (input.sessionId) {
      if (!session || session.academyId !== input.academyId) {
        return { status: 'missing-session' as const };
      }
      if (
        session.status !== 'active' ||
        (input.expectedCursor !== undefined && session.cursor !== input.expectedCursor)
      ) {
        return { status: 'conflict' as const };
      }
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

    return { status: 'committed' as const, session: updatedSession };
  });
}

export async function saveSession(session: SessionRecord): Promise<void> {
  await getDb().sessions.put(session);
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
    await db.bookmarks.put({
      ...record,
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
  const text = input.text.trim().slice(0, 12_000);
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
  const record: ChallengeRecord = {
    academyId: input.academyId,
    challengeId: input.challengeId,
    status: input.status,
    reflection: (input.reflection ?? '').slice(0, 8000),
    updatedAt: input.now ?? Date.now()
  };
  const db = getDb();
  return db.transaction('rw', db.challenges, async () => {
    const existing = await db.challenges.get([record.academyId, record.challengeId]);
    const merged: ChallengeRecord = {
      ...record,
      reflection: input.reflection ?? existing?.reflection ?? ''
    };
    await db.challenges.put(merged);
    return merged;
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
    await db.attempts.update(attemptId, { selfRating: rating });
    let session: SessionRecord | undefined;
    if (attempt.sessionId) {
      const existing = await db.sessions.get(attempt.sessionId);
      if (existing) {
        const item = existing.queue[existing.cursor];
        const isCurrentItem = item?.kind === 'exercise' && item.exerciseId === attempt.exerciseId;
        if (existing.status === 'active' && isCurrentItem) {
          session = advanceSession(existing, { kind: 'selfAssessed', rating }, now);
          await db.sessions.put(session);
        } else {
          // A legacy advance-at-attempt session already moved past this item.
          session = existing;
        }
      }
    }
    return { ok: true, session };
  });
}

export async function getAttemptsBySession(sessionId: string): Promise<Attempt[]> {
  return getDb().attempts.where('sessionId').equals(sessionId).toArray();
}
