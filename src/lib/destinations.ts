import { academyUrl } from './url';
import { practiceEntry } from './content-url';

export interface DestinationSource {
  id: string;
  slug?: string;
}

export type ContentDestination =
  | { kind: 'practice'; href: string; label: string }
  | { kind: 'scenario'; href: string; label: string }
  | { kind: 'archived'; label: string };

/**
 * One shared model for linking stored history back to current content.
 * Practice exercises replay through the practice runner, standalone scenarios
 * open their content page, and removed items stay readable as archived rows
 * instead of producing a dead practice link.
 */
export function contentDestination(
  academySlug: string,
  contentId: string,
  sources: { exercises: DestinationSource[]; scenarios: DestinationSource[] }
): ContentDestination {
  if (sources.exercises.some((exercise) => exercise.id === contentId)) {
    return {
      kind: 'practice',
      href: practiceEntry(academySlug, { exercise: contentId }),
      label: 'تمرین دوباره'
    };
  }
  const scenario = sources.scenarios.find((item) => item.id === contentId);
  if (scenario?.slug) {
    return {
      kind: 'scenario',
      href: academyUrl(academySlug, `practice/${scenario.slug}`),
      label: 'دیدن سناریو'
    };
  }
  return { kind: 'archived', label: 'از محتوای فعلی حذف شده' };
}

/** Resolves a stored bookmark id to a current content URL, or null if retired. */
export function bookmarkHref(
  links: Record<string, string> | undefined,
  contentId: string
): string | null {
  const href = links?.[contentId];
  return typeof href === 'string' && href.length > 0 ? href : null;
}
