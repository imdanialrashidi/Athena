/**
 * Shared length limits. The writer and the backup schema import the same
 * constants so a stored row can never be one the exporter rejects.
 */
export const MAX_NOTE_TEXT = 12_000;
export const MAX_CHALLENGE_REFLECTION = 8_000;
/**
 * Import tolerance for challenge reflections written before the writer clamp
 * was fixed. New writes remain capped at MAX_CHALLENGE_REFLECTION.
 */
export const MAX_LEGACY_CHALLENGE_REFLECTION = 100_000;
export const MAX_BOOKMARK_TITLE = 300;
export const MAX_BOOKMARK_URL = 500;
export const MAX_RESPONSE_TEXT = 12_000;
export const MAX_ATTEMPT_RESPONSES = 50;
export const MAX_SESSION_QUEUE = 300;

/** Restore guard for a downloaded backup file (20 MiB). */
export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;
