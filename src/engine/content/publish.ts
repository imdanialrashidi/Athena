import type { AcademyDefinition } from '../../schemas/academy.ts';

export const PUBLISH_KEYS = [
  'categories',
  'skills',
  'concepts',
  'cards',
  'exercises',
  'scenarios',
  'comparisons',
  'paths',
  'evidence',
  'playbooks',
  'challenges',
  'dossiers'
] as const;

export type PublishKey = (typeof PUBLISH_KEYS)[number];

/** A plain record (JSON content) or a loaded record (Markdown and validator entries). */
export type StatusEntry = { status: string } | { data: { status: string } };

export interface PublishConfig {
  features: Pick<
    AcademyDefinition['features'],
    'evidence' | 'playbook' | 'comparisons' | 'scenarios' | 'challenges' | 'dossiers'
  >;
}

type Filtered<T> = {
  [K in keyof T]: T[K] extends Array<infer E> ? E[] : never;
};

type HoldoutOf<T> = T extends { exercises: Array<infer E> } ? E[] : never[];

export type PublishedSelection<T> = Filtered<T> & {
  holdout: HoldoutOf<T>;
  counts: Record<PublishKey | 'holdout', number>;
  gated: PublishKey[];
};

const FEATURE_FOR: Partial<Record<PublishKey, keyof PublishConfig['features']>> = {
  scenarios: 'scenarios',
  comparisons: 'comparisons',
  evidence: 'evidence',
  playbooks: 'playbook',
  challenges: 'challenges',
  dossiers: 'dossiers'
};

const KIND_LABELS: Partial<Record<PublishKey, string>> = {
  scenarios: 'سناریو',
  comparisons: 'مقایسه',
  evidence: 'منبع',
  playbooks: 'تاکتیک',
  challenges: 'چالش',
  dossiers: 'پروندهٔ مناظره'
};

export function statusOf(entry: StatusEntry): string {
  if ('data' in entry && entry.data && typeof entry.data === 'object' && 'status' in entry.data) {
    return entry.data.status;
  }
  return (entry as { status: string }).status;
}

export function isPublished(entry: StatusEntry): boolean {
  return statusOf(entry) === 'published';
}

function isHoldout(entry: StatusEntry): boolean {
  if ('data' in entry && entry.data && typeof entry.data === 'object' && 'holdout' in entry.data) {
    return Boolean((entry.data as { holdout?: boolean }).holdout);
  }
  return Boolean((entry as { holdout?: boolean }).holdout);
}

/**
 * The single definition of what enters the public content set: published rows
 * only, holdout exercises kept in their own bank, and a published row in a
 * feature-disabled collection reported instead of silently disappearing.
 */
export function selectPublished<T extends Partial<Record<PublishKey, StatusEntry[]>>>(
  raw: T,
  config: PublishConfig
): PublishedSelection<T> {
  const filtered: Record<string, unknown[]> = {};
  const counts = {} as Record<PublishKey | 'holdout', number>;
  const gated: PublishKey[] = [];
  let holdout: unknown[] = [];

  for (const key of PUBLISH_KEYS) {
    const entries = (raw[key] ?? []) as StatusEntry[];
    const published = entries.filter(isPublished);
    const feature = FEATURE_FOR[key];
    if (feature && !config.features[feature] && published.length > 0) {
      gated.push(key);
      filtered[key] = [];
    } else if (key === 'exercises') {
      filtered[key] = published.filter((entry) => !isHoldout(entry));
      holdout = published.filter(isHoldout);
    } else {
      filtered[key] = published;
    }
    counts[key] = (filtered[key] as unknown[]).length;
  }
  counts.holdout = holdout.length;

  return {
    ...(filtered as Filtered<T>),
    holdout: holdout as HoldoutOf<T>,
    counts,
    gated
  };
}

/** Persian labels for a gated collection, used by the validator's error message. */
export function gatedKindLabel(key: PublishKey): string {
  return KIND_LABELS[key] ?? key;
}
