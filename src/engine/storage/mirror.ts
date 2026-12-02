/**
 * A tiny, non-authoritative mirror of study-tool state kept in localStorage.
 * It lets content pages render bookmark/note affordances without loading
 * Dexie on first paint. IndexedDB remains the source of truth; the mirror is
 * reconciled on first interaction.
 */
export interface StudyMirror {
  bookmarked?: boolean;
  hasNote?: boolean;
}

const PREFIX = 'athena:study:';

function key(academyId: string, contentId: string): string {
  return `${PREFIX}${academyId}:${contentId}`;
}

export function readStudyMirror(academyId: string, contentId: string): StudyMirror {
  try {
    const raw = window.localStorage.getItem(key(academyId, contentId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const value = parsed as Record<string, unknown>;
    return {
      bookmarked: typeof value.bookmarked === 'boolean' ? value.bookmarked : undefined,
      hasNote: typeof value.hasNote === 'boolean' ? value.hasNote : undefined
    };
  } catch {
    return {};
  }
}

export function writeStudyMirror(academyId: string, contentId: string, patch: StudyMirror): void {
  try {
    const current = readStudyMirror(academyId, contentId);
    window.localStorage.setItem(
      key(academyId, contentId),
      JSON.stringify({ ...current, ...patch })
    );
  } catch {
    /* localStorage is optional; IndexedDB remains authoritative. */
  }
}

export function clearStudyMirrors(academyId?: string): void {
  try {
    const prefix = academyId ? `${PREFIX}${academyId}:` : PREFIX;
    const keys: string[] = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const item = window.localStorage.key(index);
      if (item?.startsWith(prefix)) keys.push(item);
    }
    for (const item of keys) window.localStorage.removeItem(item);
  } catch {
    /* ignore */
  }
}
