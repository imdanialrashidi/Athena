import Dexie, { type Table } from 'dexie';
import { isIndexedDbAvailable, StorageError } from './errors.ts';
import type { Attempt, ReviewEvent, ReviewStateRecord, SessionRecord } from '../learning/types.ts';

export interface AcademyPreferences {
  key: string;
  academyId: string;
  dailyMinutes: number;
  newCardsPerDay: number;
  updatedAt: number;
}

export interface BookmarkRecord {
  academyId: string;
  contentId: string;
  type: string;
  title: string;
  url: string;
  createdAt: number;
}

export type NoteKind = 'note' | 'reflection';

export interface NoteRecord {
  noteId: string;
  academyId: string;
  contentId: string | null;
  kind: NoteKind;
  text: string;
  createdAt: number;
  updatedAt: number;
}

export interface ChallengeRecord {
  academyId: string;
  challengeId: string;
  status: 'started' | 'done' | 'skipped';
  reflection: string;
  updatedAt: number;
}

/**
 * In-progress step state for a multi-step scenario. Drafts are deliberately
 * separate from attempts: they are transient, never counted as samples, and
 * are scoped to one run and one content revision.
 */
export interface DraftRecord {
  draftId: string;
  academyId: string;
  scope: 'scenario' | 'practice';
  sessionId: string | null;
  exerciseId: string;
  revision: string;
  stepIndex: number;
  answers: Record<string, string>;
  feedbackShown: string[];
  updatedAt: number;
}

export interface MetaRecord {
  key: string;
  value: unknown;
  updatedAt: number;
}

export class AthenaDB extends Dexie {
  preferences!: Table<AcademyPreferences, string>;
  reviewStates!: Table<ReviewStateRecord, [string, string]>;
  reviewEvents!: Table<ReviewEvent, string>;
  attempts!: Table<Attempt, string>;
  sessions!: Table<SessionRecord, string>;
  bookmarks!: Table<BookmarkRecord, [string, string]>;
  notes!: Table<NoteRecord, string>;
  challenges!: Table<ChallengeRecord, [string, string]>;
  drafts!: Table<DraftRecord, string>;
  meta!: Table<MetaRecord, string>;

  constructor(name = 'athena') {
    super(name);
    // Version 1 was the first internal format; version 2 adds query indexes for
    // history and due scheduling. Existing records are kept by primary key.
    this.version(1).stores({
      preferences: 'key',
      reviewStates: '[academyId+cardId]',
      reviewEvents: 'eventId',
      attempts: 'attemptId',
      sessions: 'sessionId',
      bookmarks: '[academyId+contentId]',
      notes: 'noteId',
      challenges: '[academyId+challengeId]'
    });
    this.version(2).stores({
      preferences: 'key, academyId, updatedAt',
      reviewStates: '[academyId+cardId], academyId, dueAt, updatedAt',
      reviewEvents:
        'eventId, academyId, [academyId+timestamp], [academyId+cardId], sessionId, timestamp',
      attempts:
        'attemptId, academyId, [academyId+timestamp], [academyId+exerciseId], sessionId, timestamp',
      sessions: 'sessionId, academyId, [academyId+kind], [academyId+status], updatedAt',
      bookmarks: '[academyId+contentId], academyId, createdAt',
      notes: 'noteId, academyId, [academyId+contentId], updatedAt',
      challenges: '[academyId+challengeId], academyId, updatedAt',
      meta: 'key, updatedAt'
    });
    // Version 3 adds resumable multi-step drafts and repairs session rows that
    // older writers could leave in an impossible state, so current data remains
    // exportable under the stricter backup contract.
    this.version(3)
      .stores({
        drafts: 'draftId, academyId, [academyId+sessionId], updatedAt'
      })
      .upgrade(async (transaction) => {
        const table = transaction.table('sessions');
        const rows = (await table.toArray()) as Array<Record<string, unknown>>;
        for (const row of rows) {
          const queue = Array.isArray(row.queue) ? row.queue : [];
          const seen = new Set<string>();
          const deduped = queue.filter((item) => {
            if (!item || typeof item !== 'object') return false;
            const value = item as { kind?: string; cardId?: string; exerciseId?: string };
            const key =
              value.kind === 'review' ? `review:${value.cardId}` : `exercise:${value.exerciseId}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });
          let cursor = Math.min(Number(row.cursor) || 0, deduped.length);
          let status = row.status === 'complete' ? 'complete' : 'active';
          if (status === 'active' && cursor >= deduped.length) status = 'complete';
          if (status === 'complete' && deduped.length > 0) cursor = deduped.length;
          if (status === 'complete' && deduped.length === 0) cursor = 0;
          const changed =
            deduped.length !== queue.length || cursor !== row.cursor || status !== row.status;
          if (!changed) continue;
          await table.put({
            ...row,
            queue: deduped,
            cursor,
            status,
            completedAt:
              status === 'complete'
                ? (row.completedAt ?? row.updatedAt ?? Date.now())
                : row.completedAt
          });
        }
      });
  }
}

let appDb: AthenaDB | undefined;

/** Closes and forgets the singleton (used by tests and storage recovery). */
export function closeDatabase(): void {
  appDb?.close();
  appDb = undefined;
}

export {
  describeStorageError,
  isIndexedDbAvailable,
  storageErrorMessage,
  StorageError
} from './errors.ts';

export function getDb(): AthenaDB {
  if (!isIndexedDbAvailable()) {
    throw new StorageError('unavailable', 'IndexedDB در این مرورگر در دسترس نیست.');
  }
  appDb ??= new AthenaDB();
  return appDb;
}

export function newRecordId(prefix: string): string {
  const uuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}:${uuid}`;
}
