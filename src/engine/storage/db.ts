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
