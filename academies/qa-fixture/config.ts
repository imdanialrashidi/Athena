import type { AcademyConfig } from '../../src/schemas/academy.ts';

export default {
  id: 'qa-fixture',
  slug: 'qa-fixture',
  name: 'QA Fixture',
  titleFa: 'آکادمی آزمایشی',
  tagline: 'فقط برای آزمون تفکیک خروجی',
  domainFa: 'آزمون ساخت',
  outcomeFa: 'بررسی جداسازی آکادمی آزمایشی از خروجی عمومی',
  descriptionFa:
    'این آکادمی فقط در ساخت آزمون (PUBLIC_INCLUDE_FIXTURE=true) وجود دارد تا جداسازی خروجی عمومی، مسیرها، کاتالوگ و manifest آفلاین بررسی شود. هرگز در خروجی عمومی منتشر نمی‌شود.',
  locale: 'fa-IR',
  direction: 'rtl',
  release: 'qa',
  theme: { preset: 'green', logo: 'mark.svg', motif: 'grid' },
  learning: {
    dailyMinutes: 12,
    newCardsPerDay: 3,
    reviewMinutes: 3,
    lessonMinutes: 3,
    practiceMinutes: 4,
    reflectionMinutes: 2,
    featuredPathId: 'qa-fixture.path.one'
  },
  features: {
    evidence: true,
    playbook: false,
    comparisons: false,
    scenarios: false,
    challenges: false,
    dossiers: false,
    journal: true,
    holdout: false
  },
  labels: {
    practice: 'تمرین آزمایشی',
    library: 'کتابخانهٔ آزمایشی',
    review: 'مرور آزمایشی',
    progress: 'پیشرفت آزمایشی',
    evidence: 'منابع آزمایشی'
  },
  copy: {
    todayHeadline: 'این صفحه فقط در ساخت آزمون دیده می‌شود.',
    todayLead: 'هدف این آکادمی بررسی جداسازی مسیرها و manifest آفلاین در ساخت آزمون است.',
    practiceLead: 'این تمرین آزمایشی برای بررسی مسیرهای ساخت آزمون ساخته شده است.',
    sessionComplete: 'آزمون ساخت کامل شد.'
  }
} satisfies AcademyConfig;
