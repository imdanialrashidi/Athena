import {
  backupFileSchema,
  totalCounts,
  validateBackupShape,
  type AcademyBackup,
  type BackupFile
} from '../../schemas/backup.ts';
import { getDb, type AthenaDB } from './db.ts';

export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;
const BACKUP_TOO_LARGE = 'حجم فایل پشتیبان بیش از حد مجاز (۲۰ مگابایت) است.';

export async function exportBackup(options: {
  academyIds: string[];
  scope: 'all' | 'academy';
  now?: number;
}): Promise<BackupFile> {
  const ids = [...new Set(options.academyIds)];
  if (ids.length === 0) throw new Error('هیچ آکادمی‌ای برای پشتیبان‌گیری انتخاب نشده است.');
  if (options.scope === 'academy' && ids.length !== 1) {
    throw new Error('پشتیبان تک‌آکادمی باید دقیقاً یک آکادمی داشته باشد.');
  }

  const db = getDb();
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

  const backup: BackupFile = {
    formatVersion: 1,
    appId: 'athena',
    exportedAt: new Date(options.now ?? Date.now()).toISOString(),
    scope: options.scope,
    academies,
    counts: totalCounts(academies)
  };
  // A final round-trip through the strict schema prevents exporting a shape that
  // the importer itself would reject.
  const reparsed = backupFileSchema.safeParse(backup);
  if (!reparsed.success) {
    throw new Error('ساختار پشتیبان داخلی معتبر نیست؛ فایل تولید نشد.');
  }
  return backup;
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

export type PreviewResult =
  { ok: true; backup: BackupFile; summary: BackupSummary } | { ok: false; error: string };

export interface RestorePlan {
  readonly backup: BackupFile;
  readonly target: ImportTarget;
  readonly summary: BackupSummary;
  readonly restoredAcademies: string[];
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

/** Applies a plan that already passed validation. This is the only restore writer. */
export async function applyRestore(
  plan: RestorePlan,
  options: { now?: number; db?: AthenaDB } = {}
): Promise<{ backup: BackupFile; restoredAcademies: string[] }> {
  const db = options.db ?? getDb();
  const now = options.now ?? Date.now();

  await db.transaction(
    'rw',
    [
      db.preferences,
      db.reviewStates,
      db.reviewEvents,
      db.attempts,
      db.sessions,
      db.bookmarks,
      db.notes,
      db.challenges,
      db.meta
    ],
    async () => {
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
        value: { at: now, target: plan.target },
        updatedAt: now
      });
    }
  );

  return { backup: plan.backup, restoredAcademies: plan.restoredAcademies };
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
  return applyRestore(planned.plan, { now: options.now, db: options.db });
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
      db.challenges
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
