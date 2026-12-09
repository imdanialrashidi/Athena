import {
  backupFileSchema,
  totalCounts,
  validateBackupShape,
  type AcademyBackup,
  type BackupFile,
  type BackupCounts
} from '../../schemas/backup.ts';
import { getDb, type AthenaDB } from './db.ts';
import { sha256Hex } from '../../lib/sha256.ts';
import { MAX_BACKUP_BYTES } from '../../schemas/limits.ts';

export { MAX_BACKUP_BYTES };
const BACKUP_TOO_LARGE = 'حجم فایل پشتیبان بیش از حد مجاز (۲۰ مگابایت) است.';
const MAX_RESTORE_POINTS = 3;
const RESTORE_INDEX_KEY = 'restore-points';
const restorePointKey = (id: string) => `restore-point:${id}`;

export interface ImportTarget {
  kind: 'all' | 'academy';
  academyId?: string;
}

export interface BackupSummary {
  scope: 'all' | 'academy';
  exportedAt: string;
  academies: number;
  reviewStates: number;
  reviewEvents: number;
  attempts: number;
  notes: number;
  bookmarks: number;
  sessions: number;
  challenges: number;
  bytes: number;
}

export interface RestorePointMeta {
  id: string;
  at: number;
  target: ImportTarget;
  academies: string[];
  counts: BackupCounts;
  bytes: number;
}

export interface RestorePoint extends RestorePointMeta {
  backup: BackupFile;
  /** Witness of the covered row sets at snapshot time; never recomputed. */
  signature: string;
}

export type PreviewResult =
  { ok: true; backup: BackupFile; summary: BackupSummary } | { ok: false; error: string };

export interface RestorePlan {
  readonly backup: BackupFile;
  readonly target: ImportTarget;
  readonly summary: BackupSummary;
  readonly restoredAcademies: string[];
  /** Set when a full-scope legacy file is being narrowed to one academy. */
  readonly extractedFrom?: 'full';
}

export type PlanResult = { ok: true; plan: RestorePlan } | { ok: false; error: string };

function summarize(backup: BackupFile, bytes: number): BackupSummary {
  return {
    scope: backup.scope,
    exportedAt: backup.exportedAt,
    academies: backup.academies.length,
    reviewStates: backup.counts.reviewStates,
    reviewEvents: backup.counts.reviewEvents,
    attempts: backup.counts.attempts,
    notes: backup.counts.notes,
    bookmarks: backup.counts.bookmarks,
    sessions: backup.counts.sessions,
    challenges: backup.counts.challenges,
    bytes
  };
}

/**
 * Reads every covered table inside one Dexie read transaction. A review or
 * practice commit can therefore never land between table reads and produce a
 * file whose event, FSRS state and session come from different snapshots.
 */
export async function exportBackup(options: {
  academyIds: string[];
  scope: 'all' | 'academy';
  now?: number;
  db?: AthenaDB;
}): Promise<BackupFile> {
  const ids = [...new Set(options.academyIds)];
  if (ids.length === 0) throw new Error('هیچ آکادمی‌ای برای پشتیبان‌گیری انتخاب نشده است.');
  if (options.scope === 'academy' && ids.length !== 1) {
    throw new Error('پشتیبان تک‌آکادمی باید دقیقاً یک آکادمی داشته باشد.');
  }
  const db = options.db ?? getDb();
  const backup = await db.transaction(
    'r',
    [
      db.preferences,
      db.reviewStates,
      db.reviewEvents,
      db.attempts,
      db.sessions,
      db.bookmarks,
      db.notes,
      db.challenges
    ],
    async () => {
      const academies: AcademyBackup[] = [];
      for (const academyId of ids) {
        const preferences = (await db.preferences.get(`academy:${academyId}`)) ?? null;
        academies.push({
          academyId,
          preferences,
          reviewStates: await db.reviewStates.where('academyId').equals(academyId).toArray(),
          reviewEvents: await db.reviewEvents.where('academyId').equals(academyId).toArray(),
          attempts: await db.attempts.where('academyId').equals(academyId).toArray(),
          sessions: await db.sessions.where('academyId').equals(academyId).toArray(),
          bookmarks: await db.bookmarks.where('academyId').equals(academyId).toArray(),
          notes: await db.notes.where('academyId').equals(academyId).toArray(),
          challenges: await db.challenges.where('academyId').equals(academyId).toArray()
        });
      }
      return {
        formatVersion: 1 as const,
        appId: 'athena' as const,
        exportedAt: new Date(options.now ?? Date.now()).toISOString(),
        scope: options.scope,
        academies,
        counts: totalCounts(academies)
      };
    }
  );
  // Export runs the same semantic validation the importer uses. A file that
  // cannot be restored is never presented as a backup.
  const validation = validateBackupShape(backup);
  if (!validation.ok) {
    throw new Error(`ساختار پشتیبان داخلی معتبر نیست؛ فایل تولید نشد. ${validation.error}`);
  }
  return validation.backup;
}

export function backupBytes(backup: BackupFile): number {
  return new TextEncoder().encode(JSON.stringify(backup)).byteLength;
}

function assertBackupBytes(backup: BackupFile): number {
  const bytes = backupBytes(backup);
  if (bytes > MAX_BACKUP_BYTES) {
    throw new Error(BACKUP_TOO_LARGE);
  }
  return bytes;
}

function validateRestoreInput(
  raw: unknown,
  allowedAcademyIds: string[]
): { ok: true; backup: BackupFile; bytes: number } | { ok: false; error: string } {
  const validation = validateBackupShape(raw);
  if (!validation.ok) return validation;
  const backup = validation.backup;
  const allowed = new Set(allowedAcademyIds);
  const unknown = backup.academies.find((academy) => !allowed.has(academy.academyId));
  if (unknown) {
    return {
      ok: false,
      error: `آکادمی «${unknown.academyId}» در این نسخه از آتنا شناخته‌شده نیست. هیچ داده‌ای تغییر نکرد.`
    };
  }
  let bytes: number;
  try {
    bytes = assertBackupBytes(backup);
  } catch {
    return { ok: false, error: BACKUP_TOO_LARGE };
  }
  return { ok: true, backup, bytes };
}

export function previewBackup(raw: unknown, allowedAcademyIds: string[]): PreviewResult {
  const input = validateRestoreInput(raw, allowedAcademyIds);
  if (!input.ok) return input;
  return {
    ok: true,
    backup: input.backup,
    summary: summarize(input.backup, input.bytes)
  };
}

/**
 * Decides whether a file may restore the selected target and returns the one
 * plan the UI renders and the transaction applies. Target rules live here and
 * nowhere else.
 */
export function planRestore(
  raw: unknown,
  options: { target: ImportTarget; allowedAcademyIds: string[] }
): PlanResult {
  const input = validateRestoreInput(raw, options.allowedAcademyIds);
  if (!input.ok) return input;
  const { backup } = input;
  const allowed = [...new Set(options.allowedAcademyIds)];

  if (options.target.kind === 'all') {
    if (backup.scope !== 'all') {
      return {
        ok: false,
        error: 'برای بازیابی «همه»، فایل باید از نوع پشتیبان کامل باشد.'
      };
    }
    if (backup.academies.length !== allowed.length) {
      return {
        ok: false,
        error: 'فایل پشتیبان کامل، همهٔ آکادمی‌های فعال این نسخه را ندارد؛ بازیابی انجام نشد.'
      };
    }
    return {
      ok: true,
      plan: {
        backup,
        target: { kind: 'all' },
        summary: summarize(backup, input.bytes),
        restoredAcademies: allowed
      }
    };
  }

  const targetId = options.target.academyId;
  if (!targetId || !allowed.includes(targetId)) {
    return { ok: false, error: 'آکادمی مقصد بازیابی معتبر نیست.' };
  }
  if (backup.scope !== 'academy' || backup.academies.length !== 1) {
    return { ok: false, error: 'برای بازیابی یک آکادمی، فایل باید تک‌آکادمی باشد.' };
  }
  if (backup.academies[0]?.academyId !== targetId) {
    return { ok: false, error: 'آکادمی داخل فایل با آکادمی مقصد هم‌خوان نیست.' };
  }
  return {
    ok: true,
    plan: {
      backup,
      target: { kind: 'academy', academyId: targetId },
      summary: summarize(backup, input.bytes),
      restoredAcademies: [targetId]
    }
  };
}

/**
 * Historical full-scope files created while only one academy shipped cannot
 * satisfy the strict "all" rule after a second academy arrives. This explicit
 * flow validates the entire file, extracts exactly the selected academy, and
 * produces a scoped plan that leaves every other academy untouched. It is
 * never interpreted as replace-all.
 */
export function planLegacyExtraction(
  raw: unknown,
  options: { academyId: string; allowedAcademyIds: string[] }
): PlanResult {
  const input = validateRestoreInput(raw, options.allowedAcademyIds);
  if (!input.ok) return input;
  const { backup } = input;
  if (!options.allowedAcademyIds.includes(options.academyId)) {
    return { ok: false, error: 'آکادمی مقصد استخراج معتبر نیست.' };
  }
  if (backup.scope !== 'all') {
    return {
      ok: false,
      error: 'این فایل کامل نیست؛ برای بازیابی تک‌آکادمی از مسیر عادی استفاده کن.'
    };
  }
  const matches = backup.academies.filter((academy) => academy.academyId === options.academyId);
  if (matches.length !== 1) {
    return {
      ok: false,
      error: 'این فایل دادهٔ آکادمی انتخاب‌شده را ندارد؛ استخراج انجام نشد.'
    };
  }
  const single = matches[0]!;
  const scoped: BackupFile = {
    formatVersion: 1,
    appId: 'athena',
    exportedAt: backup.exportedAt,
    scope: 'academy',
    academies: [single],
    counts: totalCounts([single])
  };
  const validation = backupFileSchema.safeParse(scoped);
  if (!validation.success) {
    return { ok: false, error: 'دادهٔ آکادمی انتخاب‌شده برای بازیابی معتبر نیست.' };
  }
  const bytes = backupBytes(scoped);
  return {
    ok: true,
    plan: {
      backup: scoped,
      target: { kind: 'academy', academyId: options.academyId },
      summary: summarize(scoped, bytes),
      restoredAcademies: [options.academyId],
      extractedFrom: 'full'
    }
  };
}

const ALL_TABLES = (db: AthenaDB) => [
  db.preferences,
  db.reviewStates,
  db.reviewEvents,
  db.attempts,
  db.sessions,
  db.bookmarks,
  db.notes,
  db.challenges,
  db.drafts,
  db.meta
];

/**
 * A stable witness of every covered row set. Counts plus the newest timestamp
 * of each store change when any review, attempt, note or preference is written,
 * which lets replacement prove that no tab wrote between the snapshot and the
 * commit.
 */
async function scopeSignature(db: AthenaDB, academyIds: string[]): Promise<string> {
  const parts: unknown[] = [];
  for (const academyId of [...academyIds].sort()) {
    const preference = await db.preferences.get(`academy:${academyId}`);
    const states = await db.reviewStates.where('academyId').equals(academyId).toArray();
    const events = await db.reviewEvents.where('academyId').equals(academyId).toArray();
    const attempts = await db.attempts.where('academyId').equals(academyId).toArray();
    const sessions = await db.sessions.where('academyId').equals(academyId).toArray();
    const bookmarks = await db.bookmarks.where('academyId').equals(academyId).toArray();
    const notes = await db.notes.where('academyId').equals(academyId).toArray();
    const challenges = await db.challenges.where('academyId').equals(academyId).toArray();
    const newest = (rows: Array<Record<string, unknown>>, field: string) =>
      rows.reduce((latest, row) => Math.max(latest, Number(row[field]) || 0), 0);
    parts.push({
      academyId,
      preference: preference?.updatedAt ?? 0,
      states: states.length,
      statesAt: newest(states as unknown as Array<Record<string, unknown>>, 'updatedAt'),
      events: events.length,
      eventsAt: newest(events as unknown as Array<Record<string, unknown>>, 'timestamp'),
      attempts: attempts.length,
      attemptsAt: newest(attempts as unknown as Array<Record<string, unknown>>, 'timestamp'),
      sessions: sessions.length,
      sessionsAt: newest(sessions as unknown as Array<Record<string, unknown>>, 'updatedAt'),
      bookmarks: bookmarks.length,
      bookmarksAt: newest(bookmarks as unknown as Array<Record<string, unknown>>, 'createdAt'),
      notes: notes.length,
      notesAt: newest(notes as unknown as Array<Record<string, unknown>>, 'updatedAt'),
      challenges: challenges.length,
      challengesAt: newest(challenges as unknown as Array<Record<string, unknown>>, 'updatedAt')
    });
  }
  return sha256Hex(new TextEncoder().encode(JSON.stringify(parts)));
}

function summarizeCounts(backup: BackupFile): BackupCounts {
  return { ...backup.counts };
}

/**
 * Snapshots the exact scope about to be replaced and stores it in IndexedDB in
 * the same transaction that witnesses the snapshot. This is the recovery
 * artifact the UI can restore; a downloaded file is a separate archival copy.
 */
async function createRestorePoint(
  db: AthenaDB,
  plan: RestorePlan,
  now: number
): Promise<RestorePoint> {
  const ids = [...new Set(plan.restoredAcademies)];
  const scope: 'all' | 'academy' = plan.target.kind === 'all' ? 'all' : 'academy';
  return db.transaction('rw', ALL_TABLES(db), async () => {
    const academies: AcademyBackup[] = [];
    for (const academyId of ids) {
      academies.push({
        academyId,
        preferences: (await db.preferences.get(`academy:${academyId}`)) ?? null,
        reviewStates: await db.reviewStates.where('academyId').equals(academyId).toArray(),
        reviewEvents: await db.reviewEvents.where('academyId').equals(academyId).toArray(),
        attempts: await db.attempts.where('academyId').equals(academyId).toArray(),
        sessions: await db.sessions.where('academyId').equals(academyId).toArray(),
        bookmarks: await db.bookmarks.where('academyId').equals(academyId).toArray(),
        notes: await db.notes.where('academyId').equals(academyId).toArray(),
        challenges: await db.challenges.where('academyId').equals(academyId).toArray()
      });
    }
    const snapshot: BackupFile = {
      formatVersion: 1,
      appId: 'athena',
      exportedAt: new Date(now).toISOString(),
      scope,
      academies,
      counts: totalCounts(academies)
    };
    // Validate the artifact with the same full validation restore uses.
    const validation = validateBackupShape(snapshot);
    if (!validation.ok) {
      throw new Error(`پشتیبان ایمنی داخلی معتبر نیست؛ بازیابی انجام نشد. ${validation.error}`);
    }
    const signature = await scopeSignature(db, ids);
    const id = `restore-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const meta: RestorePointMeta = {
      id,
      at: now,
      target: plan.target,
      academies: ids,
      counts: summarizeCounts(snapshot),
      bytes: backupBytes(snapshot)
    };
    const point: RestorePoint = { ...meta, backup: snapshot, signature };
    await db.meta.put({ key: restorePointKey(id), value: point, updatedAt: now });
    const index = await readRestoreIndex(db);
    const next = [meta, ...index].slice(0, MAX_RESTORE_POINTS);
    for (const stale of index.slice(MAX_RESTORE_POINTS - 1)) {
      await db.meta.delete(restorePointKey(stale.id));
    }
    await db.meta.put({ key: RESTORE_INDEX_KEY, value: next, updatedAt: now });
    return point;
  });
}

async function readRestoreIndex(db: AthenaDB): Promise<RestorePointMeta[]> {
  const record = await db.meta.get(RESTORE_INDEX_KEY);
  const value = record?.value;
  if (!Array.isArray(value)) return [];
  const result: RestorePointMeta[] = [];
  for (const item of value) {
    if (
      item &&
      typeof item === 'object' &&
      typeof (item as RestorePointMeta).id === 'string' &&
      typeof (item as RestorePointMeta).at === 'number' &&
      (item as RestorePointMeta).target &&
      Array.isArray((item as RestorePointMeta).academies)
    ) {
      result.push(item as RestorePointMeta);
    }
  }
  return result;
}

export async function listRestorePoints(db: AthenaDB = getDb()): Promise<RestorePointMeta[]> {
  const index = await readRestoreIndex(db);
  const result: RestorePointMeta[] = [];
  for (const meta of index) {
    const record = await db.meta.get(restorePointKey(meta.id));
    if (record) result.push(meta);
  }
  return result;
}

/** Applies a plan that already passed validation. This is the only restore writer. */
export async function applyRestore(
  plan: RestorePlan,
  options: {
    now?: number;
    db?: AthenaDB;
    /**
     * Concurrency seam: runs after the recovery snapshot and before the replace
     * transaction. The regression test uses it to model a second tab writing in
     * that window; production callers never pass it.
     */
    beforeCommit?: () => Promise<void>;
  } = {}
): Promise<{ backup: BackupFile; restoredAcademies: string[]; restorePoint: RestorePointMeta }> {
  const db = options.db ?? getDb();
  const now = options.now ?? Date.now();

  // A recoverable pre-image exists before any delete runs. If it cannot be
  // created (validation, quota), the restore stops before mutation.
  const point = await createRestorePoint(db, plan, now);
  const ids = [...new Set(plan.restoredAcademies)];
  if (options.beforeCommit) await options.beforeCommit();

  const signature = await storedRestorePointSignature(db, point);
  await db.transaction('rw', ALL_TABLES(db), async () => {
    const current = await scopeSignature(db, ids);
    if (current !== signature) {
      throw new Error(
        'دادهٔ این محدوده پس از ساخت نسخهٔ ایمنی تغییر کرده است؛ بازیابی انجام نشد. صفحه را تازه کن و دوباره تلاش کن.'
      );
    }
    await assertNoCrossAcademyKeyCollisions(db, plan.backup);
    for (const academyId of plan.restoredAcademies) {
      await db.preferences.delete(`academy:${academyId}`);
      await db.reviewStates.where('academyId').equals(academyId).delete();
      await db.reviewEvents.where('academyId').equals(academyId).delete();
      await db.attempts.where('academyId').equals(academyId).delete();
      await db.sessions.where('academyId').equals(academyId).delete();
      await db.bookmarks.where('academyId').equals(academyId).delete();
      await db.notes.where('academyId').equals(academyId).delete();
      await db.challenges.where('academyId').equals(academyId).delete();
      await db.drafts.where('academyId').equals(academyId).delete();
    }

    for (const academy of plan.backup.academies) {
      if (academy.preferences) await db.preferences.put(academy.preferences);
      if (academy.reviewStates.length) await db.reviewStates.bulkPut(academy.reviewStates);
      if (academy.reviewEvents.length) await db.reviewEvents.bulkPut(academy.reviewEvents);
      if (academy.attempts.length) await db.attempts.bulkPut(academy.attempts);
      if (academy.sessions.length) await db.sessions.bulkPut(academy.sessions);
      if (academy.bookmarks.length) await db.bookmarks.bulkPut(academy.bookmarks);
      if (academy.notes.length) await db.notes.bulkPut(academy.notes);
      if (academy.challenges.length) await db.challenges.bulkPut(academy.challenges);
    }

    await db.meta.put({
      key: 'last-restore',
      value: { at: now, target: plan.target, restorePointId: point.id },
      updatedAt: now
    });
  });

  return { backup: plan.backup, restoredAcademies: plan.restoredAcademies, restorePoint: point };
}

async function storedRestorePointSignature(db: AthenaDB, point: RestorePointMeta): Promise<string> {
  const record = await db.meta.get(restorePointKey(point.id));
  const value = record?.value as RestorePoint | undefined;
  if (!value?.backup || typeof value.signature !== 'string') {
    throw new Error('نقطهٔ بازگشت پیدا نشد؛ بازیابی انجام نشد.');
  }
  return value.signature;
}

/** Restores the pre-image captured before an earlier replacement. */
export async function restoreFromPoint(
  pointId: string,
  options: { allowedAcademyIds: string[]; now?: number; db?: AthenaDB }
): Promise<{ backup: BackupFile; restoredAcademies: string[]; restorePoint: RestorePointMeta }> {
  const db = options.db ?? getDb();
  const record = await db.meta.get(restorePointKey(pointId));
  const point = record?.value as RestorePoint | undefined;
  if (!point?.backup) throw new Error('نقطهٔ بازگشت پیدا نشد.');
  const planned = planRestore(point.backup, {
    target: point.target,
    allowedAcademyIds: options.allowedAcademyIds
  });
  if (!planned.ok) throw new Error(planned.error);
  return applyRestore(planned.plan, { now: options.now, db });
}

/** Compatibility wrapper: plan, then apply. */
export async function importBackup(
  raw: unknown,
  options: { target: ImportTarget; allowedAcademyIds: string[]; now?: number; db?: AthenaDB }
): Promise<{ backup: BackupFile; restoredAcademies: string[] }> {
  const planned = planRestore(raw, {
    target: options.target,
    allowedAcademyIds: options.allowedAcademyIds
  });
  if (!planned.ok) throw new Error(planned.error);
  const applied = await applyRestore(planned.plan, { now: options.now, db: options.db });
  return { backup: applied.backup, restoredAcademies: applied.restoredAcademies };
}

/** Removes learning data but keeps preferences, offline caches and meta. */
export async function resetLearningData(options: {
  academyIds: string[];
  now?: number;
  db?: AthenaDB;
}): Promise<void> {
  const ids = [...new Set(options.academyIds)];
  if (ids.length === 0) return;
  const db = options.db ?? getDb();
  await db.transaction(
    'rw',
    [
      db.reviewStates,
      db.reviewEvents,
      db.attempts,
      db.sessions,
      db.bookmarks,
      db.notes,
      db.challenges,
      db.drafts
    ],
    async () => {
      for (const academyId of ids) {
        await db.reviewStates.where('academyId').equals(academyId).delete();
        await db.reviewEvents.where('academyId').equals(academyId).delete();
        await db.attempts.where('academyId').equals(academyId).delete();
        await db.sessions.where('academyId').equals(academyId).delete();
        await db.bookmarks.where('academyId').equals(academyId).delete();
        await db.notes.where('academyId').equals(academyId).delete();
        await db.challenges.where('academyId').equals(academyId).delete();
        await db.drafts.where('academyId').equals(academyId).delete();
      }
    }
  );
}

/**
 * Global primary keys (events, attempts, sessions, notes) must not point at a
 * row owned by a different academy. A crafted single-academy file could
 * otherwise overwrite another academy's history during bulkPut.
 */
async function assertNoCrossAcademyKeyCollisions(db: AthenaDB, backup: BackupFile): Promise<void> {
  for (const academy of backup.academies) {
    for (const event of academy.reviewEvents) {
      const existing = await db.reviewEvents.get(event.eventId);
      if (existing && existing.academyId !== academy.academyId) {
        throw new Error('شناسهٔ رویداد مرور با دادهٔ آکادمی دیگری تداخل دارد؛ بازیابی انجام نشد.');
      }
    }
    for (const attempt of academy.attempts) {
      const existing = await db.attempts.get(attempt.attemptId);
      if (existing && existing.academyId !== academy.academyId) {
        throw new Error('شناسهٔ تلاش با دادهٔ آکادمی دیگری تداخل دارد؛ بازیابی انجام نشد.');
      }
      const referencedSession = attempt.sessionId
        ? await db.sessions.get(attempt.sessionId)
        : undefined;
      if (referencedSession && referencedSession.academyId !== academy.academyId) {
        throw new Error('تلاش به نشست آکادمی دیگری اشاره می‌کند؛ بازیابی انجام نشد.');
      }
    }
    for (const session of academy.sessions) {
      const existing = await db.sessions.get(session.sessionId);
      if (existing && existing.academyId !== academy.academyId) {
        throw new Error('شناسهٔ نشست با دادهٔ آکادمی دیگری تداخل دارد؛ بازیابی انجام نشد.');
      }
    }
    for (const note of academy.notes) {
      const existing = await db.notes.get(note.noteId);
      if (existing && existing.academyId !== academy.academyId) {
        throw new Error('شناسهٔ یادداشت با دادهٔ آکادمی دیگری تداخل دارد؛ بازیابی انجام نشد.');
      }
    }
  }
}
