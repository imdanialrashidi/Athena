import type { AcademyConfig } from '../../src/schemas/academy.ts';

export default {
  id: 'logos',
  slug: 'logos',
  name: 'Logos',
  titleFa: 'هنر استدلال',
  tagline: 'شفاف فکر کن، دقیق استدلال کن',
  domainFa: 'منطق، فلسفه، شواهد و مناظره',
  outcomeFa: 'تحلیل، استدلال و دفاع مستند از دیدگاه‌ها',
  descriptionFa:
    'لوگوس یک آکادمی برای پرورش دقت فکر است: از ساختن یک استدلال روشن تا سنجش شواهد، شناخت مغالطه‌ها و گفت‌وگویی که در آن اختلاف، به فهم بهتر تبدیل می‌شود.',
  locale: 'fa-IR',
  direction: 'rtl',
  release: 'public',
  theme: { preset: 'indigo', logo: 'mark.svg', motif: 'converge' },
  learning: {
    dailyMinutes: 18,
    newCardsPerDay: 5,
    reviewMinutes: 5,
    lessonMinutes: 4,
    practiceMinutes: 7,
    reflectionMinutes: 2,
    featuredPathId: 'logos.path.reasoning'
  },
  features: {
    evidence: true,
    playbook: true,
    comparisons: true,
    scenarios: true,
    challenges: true,
    dossiers: true,
    journal: true,
    holdout: true
  },
  labels: {
    practice: 'باشگاه مناظره',
    library: 'کتابخانه استدلال',
    review: 'مرور استدلال',
    progress: 'مسیر پیشرفت',
    evidence: 'منابع و شواهد',
    playbook: 'کتابخانه تاکتیک',
    challenges: 'چالش‌های واقعی',
    dossiers: 'پرونده‌های مناظره',
    mobile: {
      library: 'کتابخانه',
      review: 'مرور',
      practice: 'تمرین'
    }
  },
  copy: {
    todayHeadline: 'امروز، یک استدلال را از نزدیک ببین.',
    todayLead: 'یک ادعا را باز کن، شاهد و نتیجه‌اش را جدا کن و ببین کجا ممکن است بلغزد.',
    practiceLead:
      'اینجا جای حفظ کردن نیست. یک موقعیت می‌گیری، پاسخ می‌دهی و دربارهٔ دلیل پاسخ فکر می‌کنی.',
    sessionComplete: 'امروز یک قدم دقیق‌تر شدی. این دقت را به گفت‌وگوی بعدی‌ات ببر.'
  }
} satisfies AcademyConfig;
