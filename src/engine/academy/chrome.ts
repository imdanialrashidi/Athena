import type { AcademyDefinition } from '../../schemas/academy.ts';
import type { IconName } from '../../lib/icons.ts';
import { academyUrl, isActivePath, withBase } from '../../lib/url.ts';

export type AcademySection =
  | 'today'
  | 'library'
  | 'review'
  | 'practice'
  | 'progress'
  | 'evidence'
  | 'playbook'
  | 'challenges'
  | 'dossiers'
  | 'search'
  | 'settings';

export interface ChromeItem {
  label: string;
  href: string;
  icon: IconName;
  exact?: boolean;
  active: boolean;
}

export interface SwitcherAcademy {
  academy: AcademyDefinition;
  slug: string;
  name: string;
  titleFa: string;
  href: string;
  current: boolean;
}

export interface AcademyChrome {
  labels: {
    today: string;
    library: string;
    review: string;
    practice: string;
    progress: string;
    evidence: string;
    playbook: string;
    challenges: string;
    dossiers: string;
    search: string;
    settings: string;
  };
  learnItems: ChromeItem[];
  resourceItems: ChromeItem[];
  mobileItems: ChromeItem[];
  moreItems: ChromeItem[];
  settings: ChromeItem;
  homeHref: string;
  allAcademiesHref: string;
  switcherVisible: boolean;
  switcherAcademies: SwitcherAcademy[];
  paletteAcademies: Array<{ slug: string; name: string; titleFa: string }>;
}

/**
 * One pure model for every academy chrome surface. The Astro shell only renders
 * this; labels, nav order, active state, and the one-vs-many decision live here.
 */
export function academyChrome(
  academy: AcademyDefinition,
  pathname: string,
  publicAcademies: AcademyDefinition[]
): AcademyChrome {
  const labels = {
    today: 'امروز',
    library: academy.labels.library ?? 'کتابخانه',
    review: academy.labels.review ?? 'مرور',
    practice: academy.labels.practice ?? 'تمرین',
    progress: academy.labels.progress ?? 'پیشرفت',
    evidence: academy.labels.evidence ?? 'منابع',
    playbook: academy.labels.playbook ?? 'تاکتیک‌ها',
    challenges: academy.labels.challenges ?? 'چالش‌ها',
    dossiers: academy.labels.dossiers ?? 'پرونده‌های مناظره',
    search: 'جست‌وجو',
    settings: 'تنظیمات و پشتیبان'
  };

  function item(href: string, label: string, icon: IconName, exact = false): ChromeItem {
    return { href, label, icon, exact, active: isActivePath(pathname, href, exact) };
  }

  const learnItems = [
    item(academyUrl(academy.slug), labels.today, 'play', true),
    item(academyUrl(academy.slug, 'learn'), labels.library, 'book-open'),
    item(academyUrl(academy.slug, 'review'), labels.review, 'cards'),
    item(academyUrl(academy.slug, 'practice'), labels.practice, 'target'),
    item(academyUrl(academy.slug, 'progress'), labels.progress, 'chart')
  ];

  const resourceItems = [
    ...(academy.features.evidence
      ? [item(academyUrl(academy.slug, 'evidence'), labels.evidence, 'quote')]
      : []),
    ...(academy.features.playbook
      ? [item(academyUrl(academy.slug, 'playbook'), labels.playbook, 'compass')]
      : []),
    ...(academy.features.challenges
      ? [item(academyUrl(academy.slug, 'challenges'), labels.challenges, 'flag')]
      : []),
    ...(academy.features.dossiers
      ? [item(academyUrl(academy.slug, 'dossier'), labels.dossiers, 'layers')]
      : [])
  ];

  const mobileItems = [
    item(academyUrl(academy.slug), labels.today, 'play', true),
    item(
      academyUrl(academy.slug, 'learn'),
      academy.labels.mobile?.library ?? labels.library,
      'book-open'
    ),
    item(
      academyUrl(academy.slug, 'review'),
      academy.labels.mobile?.review ?? labels.review,
      'cards'
    ),
    item(
      academyUrl(academy.slug, 'practice'),
      academy.labels.mobile?.practice ?? labels.practice,
      'target'
    )
  ];

  const settings = item(academyUrl(academy.slug, 'settings'), labels.settings, 'settings');
  const moreItems = [
    item(academyUrl(academy.slug, 'progress'), labels.progress, 'chart'),
    ...resourceItems,
    settings
  ];

  return {
    labels,
    learnItems,
    resourceItems,
    mobileItems,
    moreItems,
    settings,
    homeHref: publicAcademies.length > 1 ? withBase() : academyUrl(academy.slug),
    allAcademiesHref: withBase(),
    switcherVisible: publicAcademies.length > 1,
    switcherAcademies: publicAcademies.map((entry) => ({
      academy: entry,
      slug: entry.slug,
      name: entry.name,
      titleFa: entry.titleFa,
      href: academyUrl(entry.slug),
      current: entry.slug === academy.slug
    })),
    paletteAcademies: publicAcademies.map((entry) => ({
      slug: entry.slug,
      name: entry.name,
      titleFa: entry.titleFa
    }))
  };
}
