import { academyUrl, withBase } from './url';

export type ContentKind =
  | 'category'
  | 'concept'
  | 'path'
  | 'comparison'
  | 'evidence'
  | 'playbook'
  | 'scenario'
  | 'challenge'
  | 'dossier';

const SEGMENTS: Record<ContentKind, string> = {
  category: 'learn/category',
  concept: 'learn/concept',
  path: 'learn/path',
  comparison: 'learn/compare',
  evidence: 'evidence',
  playbook: 'playbook',
  scenario: 'practice',
  challenge: 'challenges',
  dossier: 'dossier'
};

function cleanRef(value: string): string {
  return value.replace(/^\/+|\/+$/g, '');
}

function encodeRef(value: string): string {
  return encodeURIComponent(cleanRef(value));
}

/**
 * A base-independent content path, suitable for storage (bookmarks, notes) and
 * for comparison. Always academy-qualified and slash-terminated.
 */
export function contentPath(academySlug: string, kind: ContentKind, slug = ''): string {
  if (kind === 'challenge') return `${academySlug}/challenges/`;
  const segment = SEGMENTS[kind];
  const clean = cleanRef(slug);
  return clean ? `${academySlug}/${segment}/${encodeRef(clean)}/` : `${academySlug}/${segment}/`;
}

/** A base-aware href for a content page. */
export function contentUrl(academySlug: string, kind: ContentKind, slug = ''): string {
  return withBase(contentPath(academySlug, kind, slug));
}

/** Normalizes a stored bookmark/note path that may predate academy qualification. */
export function storedContentPath(academyId: string, value: string): string {
  const clean = value.replace(/^\/+/, '');
  if (clean === academyId || clean.startsWith(`${academyId}/`)) return clean;
  return `${academyId}/${clean}`;
}

export interface PracticeEntry {
  exercise?: string;
  focus?: string;
  mode?: 'mixed';
  assessment?: boolean;
  resume?: boolean;
}

export function practiceEntry(academySlug: string, entry: PracticeEntry = {}): string {
  const params = new URLSearchParams();
  if (entry.exercise) params.set('exercise', entry.exercise);
  if (entry.focus) params.set('focus', entry.focus);
  if (entry.mode) params.set('mode', entry.mode);
  if (entry.assessment) params.set('assessment', '1');
  if (entry.resume) params.set('resume', '1');
  const query = params.toString();
  return `${academyUrl(academySlug, 'practice')}${query ? `?${query}` : ''}`;
}

export function parsePracticeEntry(search: string): PracticeEntry {
  const params = new URLSearchParams(search);
  const mode = params.get('mode') === 'mixed' ? 'mixed' : undefined;
  return {
    exercise: params.get('exercise') ?? undefined,
    focus: params.get('focus') ?? undefined,
    mode,
    assessment: params.get('assessment') === '1',
    resume: params.get('resume') === '1'
  };
}

export function reviewEntry(academySlug: string, entry: { focus?: string } = {}): string {
  const params = new URLSearchParams();
  if (entry.focus) params.set('focus', entry.focus);
  const query = params.toString();
  return `${academyUrl(academySlug, 'review')}${query ? `?${query}` : ''}`;
}

export function parseReviewEntry(search: string): { focus?: string } {
  return { focus: new URLSearchParams(search).get('focus') ?? undefined };
}

export function progressReflection(academySlug: string): string {
  return `${academyUrl(academySlug, 'progress')}?reflect=1`;
}

export function wantsReflection(search: string): boolean {
  return new URLSearchParams(search).get('reflect') === '1';
}
