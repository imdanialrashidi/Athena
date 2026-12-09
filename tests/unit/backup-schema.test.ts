import { describe, expect, it } from 'vitest';
import type { BackupFile } from '../../src/schemas/backup';
import { totalCounts, validateBackupShape } from '../../src/schemas/backup';
import { previewBackup } from '../../src/engine/storage/backup';

function validBackup(): BackupFile {
  const academies = [
    {
      academyId: 'logos',
      preferences: null,
      reviewStates: [],
      reviewEvents: [],
      attempts: [],
      sessions: [],
      bookmarks: [],
      notes: [],
      challenges: []
    }
  ];
  return {
    formatVersion: 1,
    appId: 'athena',
    exportedAt: new Date('2026-11-30T10:00:00.000Z').toISOString(),
    scope: 'academy',
    academies,
    counts: totalCounts(academies)
  };
}

function backupWithReviewState(): BackupFile {
  const backup = validBackup();
  const dueAt = new Date('2026-11-30T10:00:00.000Z').toISOString();
  backup.academies[0]!.reviewStates.push({
    academyId: 'logos',
    cardId: 'card-1',
    dueAt: Date.parse(dueAt),
    updatedAt: 1,
    state: {
      cardId: 'card-1',
      dueAt,
      lastReviewAt: null,
      stability: 1,
      stabilityFast: 1,
      difficulty: 5,
      state: 2,
      scheduleStatus: 'review',
      reps: 1,
      lapses: 0,
      scheduledDays: 1,
      learningStep: 0
    }
  });
  backup.counts = totalCounts(backup.academies);
  return backup;
}

describe('backup schema and preview', () => {
  it('accepts a valid empty scope', () => {
    const result = validateBackupShape(validBackup());
    expect(result.ok).toBe(true);
  });

  it('rejects an incompatible format or application', () => {
    const version = { ...validBackup(), formatVersion: 2 };
    expect(validateBackupShape(version).ok).toBe(false);
    const app = { ...validBackup(), appId: 'other' };
    expect(validateBackupShape(app).ok).toBe(false);
  });

  it('rejects unknown top-level fields rather than ignoring them', () => {
    const backup = { ...validBackup(), surprise: true };
    expect(validateBackupShape(backup).ok).toBe(false);
  });

  it('rejects duplicate academy bundles and mismatched counts', () => {
    const backup = validBackup();
    const duplicated = {
      ...backup,
      academies: [backup.academies[0], backup.academies[0]]
    };
    const result = validateBackupShape(duplicated);
    expect(result.ok).toBe(false);

    const mismatch = { ...backup, counts: { ...backup.counts, notes: 1 } };
    expect(validateBackupShape(mismatch).ok).toBe(false);
  });

  it('rejects session cursors outside the queue', () => {
    const backup = validBackup();
    backup.academies[0]!.sessions.push({
      sessionId: 's1',
      academyId: 'logos',
      kind: 'review',
      mode: 'scheduled',
      queue: [{ kind: 'review', cardId: 'card-1', origin: 'new' }],
      cursor: 5,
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
      createdAt: 1,
      updatedAt: 1
    });
    backup.counts = totalCounts(backup.academies);
    const result = validateBackupShape(backup);
    expect(result.ok).toBe(false);
  });

  it('accepts a completed session with an empty queue', () => {
    const backup = validBackup();
    backup.academies[0]!.sessions.push({
      sessionId: 's-empty',
      academyId: 'logos',
      kind: 'review',
      mode: 'scheduled',
      queue: [],
      cursor: 0,
      status: 'complete',
      counts: {
        again: 1,
        hard: 0,
        good: 0,
        easy: 0,
        correct: 0,
        incorrect: 0,
        selfAssessed: 0
      },
      createdAt: 1,
      updatedAt: 2,
      completedAt: 2
    });
    backup.counts = totalCounts(backup.academies);
    expect(validateBackupShape(backup).ok).toBe(true);
  });

  it('rejects an empty queue on an active session', () => {
    const backup = validBackup();
    backup.academies[0]!.sessions.push({
      sessionId: 's-empty',
      academyId: 'logos',
      kind: 'review',
      mode: 'scheduled',
      queue: [],
      cursor: 0,
      status: 'active',
      counts: {
        again: 1,
        hard: 0,
        good: 0,
        easy: 0,
        correct: 0,
        incorrect: 0,
        selfAssessed: 0
      },
      createdAt: 1,
      updatedAt: 2,
      completedAt: 2
    });
    backup.counts = totalCounts(backup.academies);
    expect(validateBackupShape(backup).ok).toBe(false);
  });

  it('rejects an empty completed queue with a non-zero cursor', () => {
    const backup = validBackup();
    backup.academies[0]!.sessions.push({
      sessionId: 's-empty',
      academyId: 'logos',
      kind: 'review',
      mode: 'scheduled',
      queue: [],
      cursor: 1,
      status: 'complete',
      counts: {
        again: 1,
        hard: 0,
        good: 0,
        easy: 0,
        correct: 0,
        incorrect: 0,
        selfAssessed: 0
      },
      createdAt: 1,
      updatedAt: 2,
      completedAt: 2
    });
    backup.counts = totalCounts(backup.academies);
    expect(validateBackupShape(backup).ok).toBe(false);
  });

  it('accepts a valid review state whose numeric and ISO due dates agree', () => {
    const backup = backupWithReviewState();
    expect(validateBackupShape(backup).ok).toBe(true);
  });

  it('rejects an unparseable FSRS due date', () => {
    const backup = backupWithReviewState();
    backup.academies[0]!.reviewStates[0]!.state.dueAt = 'not-a-date';
    backup.counts = totalCounts(backup.academies);
    expect(validateBackupShape(backup).ok).toBe(false);
  });

  it('rejects an unparseable FSRS last review date', () => {
    const backup = backupWithReviewState();
    backup.academies[0]!.reviewStates[0]!.state.lastReviewAt = 'not-a-date';
    backup.counts = totalCounts(backup.academies);
    expect(validateBackupShape(backup).ok).toBe(false);
  });

  it('rejects a numeric and ISO due date mismatch', () => {
    const backup = backupWithReviewState();
    const record = backup.academies[0]!.reviewStates[0]!;
    record.dueAt = Date.parse(record.state.dueAt) + 1000;
    backup.counts = totalCounts(backup.academies);
    expect(validateBackupShape(backup).ok).toBe(false);
  });

  it('previews known academies and rejects unknown ones without writing', () => {
    const backup = validBackup();
    const good = previewBackup(backup, ['logos', 'beta']);
    expect(good.ok).toBe(true);
    if (good.ok) {
      expect(good.summary.academies).toBe(1);
      expect(good.summary.bytes).toBeGreaterThan(0);
    }
    const unknown = previewBackup(backup, ['beta']);
    expect(unknown.ok).toBe(false);
  });
});

describe('backup trust boundaries', () => {
  it('requires canonical UTC instants and normalizes legacy millisecond-less values', () => {
    const offset = backupWithReviewState();
    offset.academies[0]!.reviewStates[0]!.state.dueAt = '2026-11-30T13:30:00+03:30';
    expect(validateBackupShape(offset).ok).toBe(false);

    const bareDate = backupWithReviewState();
    bareDate.academies[0]!.reviewStates[0]!.state.dueAt = '2026-11-30';
    expect(validateBackupShape(bareDate).ok).toBe(false);

    const legacy = backupWithReviewState();
    legacy.academies[0]!.reviewStates[0]!.state.dueAt = '2026-11-30T10:00:00Z';
    const normalized = validateBackupShape(legacy);
    expect(normalized.ok).toBe(true);
    if (normalized.ok) {
      expect(normalized.backup.academies[0]!.reviewStates[0]!.state.dueAt).toBe(
        '2026-11-30T10:00:00.000Z'
      );
    }
  });

  it('rejects bookmark paths that escape the site', () => {
    const backup = validBackup();
    backup.academies[0]!.bookmarks.push({
      academyId: 'logos',
      contentId: 'logos.concept.one',
      type: 'concept',
      title: 'نشانک',
      url: 'learn/../secret/',
      createdAt: 1
    });
    backup.counts = totalCounts(backup.academies);
    expect(validateBackupShape(backup).ok).toBe(false);
  });
});
