export default {
  id: 'broken',
  slug: 'broken',
  name: 'Broken',
  titleFa: 'آزمایش نامعتبر',
  tagline: 'فقط برای تست منفی',
  domainFa: 'تست',
  outcomeFa: 'هیچ خروجی عمومی',
  descriptionFa:
    'این آکادمی فقط برای آزمون‌های منفی اعتبارسنجی محتوا ساخته شده و هرگز منتشر نمی‌شود.',
  locale: 'fa-IR',
  direction: 'rtl',
  release: 'qa',
  theme: { preset: 'neutral', logo: 'mark.svg', motif: 'converge' },
  learning: {
    dailyMinutes: 10,
    newCardsPerDay: 2,
    reviewMinutes: 2,
    lessonMinutes: 2,
    practiceMinutes: 4,
    reflectionMinutes: 2,
    featuredPathId: 'broken.path.bad'
  },
  features: {
    evidence: false,
    playbook: false,
    comparisons: false,
    scenarios: false,
    challenges: false,
    dossiers: false,
    journal: false,
    holdout: false
  },
  labels: { practice: 'تمرین' },
  copy: {
    todayHeadline: 'امروز',
    todayLead: 'این یک آکادمی آزمایشی برای تست منفی است.',
    practiceLead: 'این یک تمرین آزمایشی برای تست منفی است.',
    sessionComplete: 'پایان آزمایش.'
  }
};
