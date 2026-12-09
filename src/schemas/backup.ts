import { z } from 'zod';
import {
  MAX_ATTEMPT_RESPONSES,
  MAX_BOOKMARK_TITLE,
  MAX_BOOKMARK_URL,
  MAX_LEGACY_CHALLENGE_REFLECTION,
  MAX_NOTE_TEXT,
  MAX_RESPONSE_TEXT,
  MAX_SESSION_QUEUE
} from './limits.ts';

const ratingSchema = z.enum(['again', 'hard', 'good', 'easy']);
const reviewModeSchema = z.enum(['scheduled', 'free']);
const exerciseModeSchema = z.enum(['practice', 'daily', 'assessment']);

const CANONICAL_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;

/**
 * Strict, documented instant format: ISO-8601 UTC with an optional millisecond
 * part. Legacy values without milliseconds are normalized to the canonical
 * form on import; anything else (bare dates, offsets, random text) is rejected.
 */
const instantString = z
  .string()
  .min(20)
  .max(24)
  .refine((value) => CANONICAL_INSTANT.test(value), 'invalid instant format')
  .refine((value) => !Number.isNaN(Date.parse(value)), 'invalid instant')
  .transform((value) => new Date(value).toISOString());

const fsrsStateSchema = z.strictObject({
  cardId: z.string().min(1).max(200),
  dueAt: instantString,
  lastReviewAt: instantString.nullable(),
  stability: z.number().finite(),
  stabilityFast: z.number().finite(),
  difficulty: z.number().finite(),
  state: z.number().int().min(0).max(3),
  scheduleStatus: z.string().min(1).max(40),
  reps: z.number().int().min(0),
  lapses: z.number().int().min(0),
  scheduledDays: z.number().finite().min(0),
  learningStep: z.number().int().min(0)
});

const reviewStateSchema = z.strictObject({
  academyId: z.string().min(1).max(64),
  cardId: z.string().min(1).max(200),
  dueAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
  state: fsrsStateSchema
});

const reviewEventSchema = z.strictObject({
  eventId: z.string().min(1).max(300),
  academyId: z.string().min(1).max(64),
  sessionId: z.string().min(1).max(200),
  cardId: z.string().min(1).max(200),
  rating: ratingSchema,
  mode: reviewModeSchema,
  wasNew: z.boolean(),
  timestamp: z.number().int().nonnegative(),
  dueAtAfter: instantString.nullable(),
  scheduledDays: z.number().finite().min(0).nullable()
});

const attemptSchema = z.strictObject({
  attemptId: z.string().min(1).max(300),
  academyId: z.string().min(1).max(64),
  exerciseId: z.string().min(1).max(200),
  mode: exerciseModeSchema,
  sessionId: z.string().min(1).max(200).optional(),
  response: z.array(z.string().max(MAX_RESPONSE_TEXT)).max(MAX_ATTEMPT_RESPONSES),
  correct: z.boolean().nullable(),
  selfRating: z.number().int().min(1).max(4).optional(),
  durationMs: z.number().int().nonnegative().optional(),
  timestamp: z.number().int().nonnegative()
});

const queueItemSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('review'),
    cardId: z.string().min(1).max(200),
    origin: z.enum(['due', 'new', 'free'])
  }),
  z.strictObject({
    kind: z.literal('exercise'),
    exerciseId: z.string().min(1).max(200)
  })
]);

const sessionSchema = z
  .strictObject({
    sessionId: z.string().min(1).max(200),
    academyId: z.string().min(1).max(64),
    kind: z.enum(['review', 'practice', 'assessment']),
    mode: z.enum(['scheduled', 'free', 'mixed']),
    queue: z.array(queueItemSchema).max(MAX_SESSION_QUEUE),
    cursor: z.number().int().nonnegative(),
    status: z.enum(['active', 'complete']),
    counts: z.strictObject({
      again: z.number().int().nonnegative(),
      hard: z.number().int().nonnegative(),
      good: z.number().int().nonnegative(),
      easy: z.number().int().nonnegative(),
      correct: z.number().int().nonnegative(),
      incorrect: z.number().int().nonnegative(),
      selfAssessed: z.number().int().nonnegative()
    }),
    focusConceptId: z.string().max(200).optional(),
    createdAt: z.number().int().nonnegative(),
    updatedAt: z.number().int().nonnegative(),
    completedAt: z.number().int().nonnegative().optional()
  })
  .superRefine((session, context) => {
    if (session.cursor > session.queue.length) {
      context.addIssue({
        code: 'custom',
        path: ['cursor'],
        message: 'the cursor cannot exceed the queue length'
      });
    }
    if (session.status === 'active') {
      if (session.queue.length === 0) {
        context.addIssue({
          code: 'custom',
          path: ['queue'],
          message: 'an active session needs at least one item'
        });
      }
      if (session.cursor >= session.queue.length && session.queue.length > 0) {
        context.addIssue({
          code: 'custom',
          path: ['cursor'],
          message: 'an active session cannot sit at the end of its queue'
        });
      }
    } else if (session.queue.length > 0 && session.cursor !== session.queue.length) {
      context.addIssue({
        code: 'custom',
        path: ['cursor'],
        message: 'a completed session with items must sit at the end of its queue'
      });
    }
    if (session.queue.length === 0 && session.cursor !== 0) {
      context.addIssue({
        code: 'custom',
        path: ['cursor'],
        message: 'a completed session with an empty queue must have cursor 0'
      });
    }
    const seenItems = new Set<string>();
    for (const item of session.queue) {
      const key = item.kind === 'review' ? `review:${item.cardId}` : `exercise:${item.exerciseId}`;
      if (seenItems.has(key)) {
        context.addIssue({
          code: 'custom',
          path: ['queue'],
          message: 'a session queue cannot contain duplicate items'
        });
      }
      seenItems.add(key);
      if (session.kind === 'review' && item.kind !== 'review') {
        context.addIssue({
          code: 'custom',
          path: ['queue'],
          message: 'a review session can only contain review items'
        });
      }
      if (session.kind !== 'review' && item.kind !== 'exercise') {
        context.addIssue({
          code: 'custom',
          path: ['queue'],
          message: 'a practice or assessment session can only contain exercise items'
        });
      }
    }
    if (
      (session.kind === 'review' && session.mode === 'mixed') ||
      (session.kind !== 'review' && session.mode !== 'mixed')
    ) {
      context.addIssue({
        code: 'custom',
        path: ['mode'],
        message: 'the session mode does not match its kind'
      });
    }
  });

const preferencesSchema = z.strictObject({
  key: z.string().min(1).max(200),
  academyId: z.string().min(1).max(64),
  dailyMinutes: z.number().int().min(5).max(60),
  newCardsPerDay: z.number().int().min(1).max(30),
  updatedAt: z.number().int().nonnegative()
});

const bookmarkSchema = z.strictObject({
  academyId: z.string().min(1).max(64),
  contentId: z.string().min(1).max(200),
  type: z.string().min(1).max(40),
  title: z.string().min(1).max(MAX_BOOKMARK_TITLE),
  url: z
    .string()
    .min(1)
    .max(MAX_BOOKMARK_URL)
    .refine(
      (value) => !/^[a-z][a-z0-9+.-]*:/i.test(value) && !value.startsWith('//'),
      'bookmark URL must be a relative path'
    )
    .refine(
      (value) => !value.split('/').includes('..') && !value.includes('\\'),
      'bookmark URL must stay inside the site'
    ),
  createdAt: z.number().int().nonnegative()
});

const noteSchema = z.strictObject({
  noteId: z.string().min(1).max(200),
  academyId: z.string().min(1).max(64),
  contentId: z.string().max(200).nullable(),
  kind: z.enum(['note', 'reflection']),
  text: z.string().min(1).max(MAX_NOTE_TEXT),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative()
});

const challengeSchema = z.strictObject({
  academyId: z.string().min(1).max(64),
  challengeId: z.string().min(1).max(200),
  status: z.enum(['started', 'done', 'skipped']),
  // Import tolerance for legacy rows; new writes use MAX_CHALLENGE_REFLECTION.
  reflection: z.string().max(MAX_LEGACY_CHALLENGE_REFLECTION),
  updatedAt: z.number().int().nonnegative()
});

export const backupCountsSchema = z.strictObject({
  preferences: z.number().int().nonnegative(),
  reviewStates: z.number().int().nonnegative(),
  reviewEvents: z.number().int().nonnegative(),
  attempts: z.number().int().nonnegative(),
  sessions: z.number().int().nonnegative(),
  bookmarks: z.number().int().nonnegative(),
  notes: z.number().int().nonnegative(),
  challenges: z.number().int().nonnegative()
});

export const academyBackupSchema = z.strictObject({
  academyId: z.string().min(1).max(64),
  preferences: preferencesSchema.nullable(),
  reviewStates: z.array(reviewStateSchema).max(20_000),
  reviewEvents: z.array(reviewEventSchema).max(50_000),
  attempts: z.array(attemptSchema).max(30_000),
  sessions: z.array(sessionSchema).max(5_000),
  bookmarks: z.array(bookmarkSchema).max(2_000),
  notes: z.array(noteSchema).max(2_000),
  challenges: z.array(challengeSchema).max(1_000)
});

export const backupFileSchema = z.strictObject({
  formatVersion: z.literal(1),
  appId: z.literal('athena'),
  exportedAt: z
    .string()
    .min(20)
    .max(24)
    .refine((value) => CANONICAL_INSTANT.test(value), 'invalid export timestamp format')
    .refine((value) => !Number.isNaN(Date.parse(value)), 'invalid export timestamp')
    .transform((value) => new Date(value).toISOString()),
  scope: z.enum(['all', 'academy']),
  academies: z.array(academyBackupSchema).min(1).max(12),
  counts: backupCountsSchema
});

export type BackupFile = z.infer<typeof backupFileSchema>;
export type AcademyBackup = z.infer<typeof academyBackupSchema>;
export type BackupCounts = z.infer<typeof backupCountsSchema>;

export function totalCounts(academies: AcademyBackup[]): BackupCounts {
  const counts: BackupCounts = {
    preferences: 0,
    reviewStates: 0,
    reviewEvents: 0,
    attempts: 0,
    sessions: 0,
    bookmarks: 0,
    notes: 0,
    challenges: 0
  };
  for (const academy of academies) {
    counts.preferences += academy.preferences ? 1 : 0;
    counts.reviewStates += academy.reviewStates.length;
    counts.reviewEvents += academy.reviewEvents.length;
    counts.attempts += academy.attempts.length;
    counts.sessions += academy.sessions.length;
    counts.bookmarks += academy.bookmarks.length;
    counts.notes += academy.notes.length;
    counts.challenges += academy.challenges.length;
  }
  return counts;
}

export function validateBackupShape(
  raw: unknown
): { ok: true; backup: BackupFile } | { ok: false; error: string } {
  const parsed = backupFileSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path.join('.') || 'فایل';
    return {
      ok: false,
      error: `فایل پشتیبان معتبر نیست (${path}: ${issue?.message ?? 'ساختار نامعتبر'}).`
    };
  }
  const backup = parsed.data;
  const seenAcademies = new Set<string>();
  const seenKeys = {
    reviewState: new Set<string>(),
    reviewEvent: new Set<string>(),
    attempt: new Set<string>(),
    session: new Set<string>(),
    bookmark: new Set<string>(),
    note: new Set<string>(),
    challenge: new Set<string>()
  };

  const sessionAcademy = new Map<string, string>();
  for (const academy of backup.academies) {
    for (const session of academy.sessions)
      sessionAcademy.set(session.sessionId, academy.academyId);
  }

  for (const academy of backup.academies) {
    if (seenAcademies.has(academy.academyId)) {
      return { ok: false, error: `آکادمی «${academy.academyId}» بیش از یک بار در فایل آمده است.` };
    }
    seenAcademies.add(academy.academyId);

    if (academy.preferences && academy.preferences.academyId !== academy.academyId) {
      return { ok: false, error: 'تنظیمات یک آکادمی با شناسهٔ آن هم‌خوان نیست.' };
    }
    if (academy.preferences && academy.preferences.key !== `academy:${academy.academyId}`) {
      return { ok: false, error: 'کلید تنظیمات با آکادمی آن هم‌خوان نیست.' };
    }
    for (const state of academy.reviewStates) {
      if (state.academyId !== academy.academyId) {
        return { ok: false, error: 'دادهٔ مرور به آکادمی دیگری تعلق دارد.' };
      }
      if (state.state.cardId !== state.cardId) {
        return { ok: false, error: 'وضعیت FSRS با شناسهٔ کارت هم‌خوان نیست.' };
      }
      if (Date.parse(state.state.dueAt) !== state.dueAt) {
        return {
          ok: false,
          error: 'زمان مرور کارت با وضعیت FSRS هم‌خوان نیست.'
        };
      }
      const key = `${state.academyId}\u0000${state.cardId}`;
      if (seenKeys.reviewState.has(key))
        return { ok: false, error: 'کارت تکراری در وضعیت مرور وجود دارد.' };
      seenKeys.reviewState.add(key);
    }
    for (const event of academy.reviewEvents) {
      if (event.academyId !== academy.academyId) {
        return { ok: false, error: 'رویداد مرور به آکادمی دیگری تعلق دارد.' };
      }
      if (seenKeys.reviewEvent.has(event.eventId))
        return { ok: false, error: 'شناسهٔ رویداد مرور تکراری است.' };
      seenKeys.reviewEvent.add(event.eventId);
    }
    for (const attempt of academy.attempts) {
      if (attempt.academyId !== academy.academyId) {
        return { ok: false, error: 'تلاش به آکادمی دیگری تعلق دارد.' };
      }
      if (
        attempt.sessionId &&
        sessionAcademy.has(attempt.sessionId) &&
        sessionAcademy.get(attempt.sessionId) !== academy.academyId
      ) {
        return { ok: false, error: 'تلاش به نشست آکادمی دیگری اشاره می‌کند.' };
      }
      if (seenKeys.attempt.has(attempt.attemptId))
        return { ok: false, error: 'شناسهٔ تلاش تکراری است.' };
      seenKeys.attempt.add(attempt.attemptId);
    }
    for (const session of academy.sessions) {
      if (session.academyId !== academy.academyId) {
        return { ok: false, error: 'نشست به آکادمی دیگری تعلق دارد.' };
      }
      if (session.cursor > session.queue.length) {
        return { ok: false, error: 'موقعیت نشست از طول صف بیشتر است.' };
      }
      if (seenKeys.session.has(session.sessionId))
        return { ok: false, error: 'شناسهٔ نشست تکراری است.' };
      seenKeys.session.add(session.sessionId);
    }
    for (const bookmark of academy.bookmarks) {
      if (bookmark.academyId !== academy.academyId) {
        return { ok: false, error: 'نشانک به آکادمی دیگری تعلق دارد.' };
      }
      const key = `${bookmark.academyId}\u0000${bookmark.contentId}`;
      if (seenKeys.bookmark.has(key)) return { ok: false, error: 'نشانک تکراری است.' };
      seenKeys.bookmark.add(key);
    }
    for (const note of academy.notes) {
      if (note.academyId !== academy.academyId) {
        return { ok: false, error: 'یادداشت به آکادمی دیگری تعلق دارد.' };
      }
      if (seenKeys.note.has(note.noteId)) return { ok: false, error: 'شناسهٔ یادداشت تکراری است.' };
      seenKeys.note.add(note.noteId);
    }
    for (const challenge of academy.challenges) {
      if (challenge.academyId !== academy.academyId) {
        return { ok: false, error: 'وضعیت چالش به آکادمی دیگری تعلق دارد.' };
      }
      const key = `${challenge.academyId}\u0000${challenge.challengeId}`;
      if (seenKeys.challenge.has(key)) return { ok: false, error: 'وضعیت چالش تکراری است.' };
      seenKeys.challenge.add(key);
    }
  }

  const expected = totalCounts(backup.academies);
  for (const key of Object.keys(expected) as Array<keyof BackupCounts>) {
    if (backup.counts[key] !== expected[key]) {
      return { ok: false, error: 'شمارش‌های فایل پشتیبان با محتوای آن هم‌خوان نیست.' };
    }
  }

  return { ok: true, backup };
}
