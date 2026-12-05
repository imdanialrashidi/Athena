import type { AcademyConfig } from '../../src/schemas/academy.ts';

export default {
  id: 'midas',
  slug: 'midas',
  name: 'Midas',
  titleFa: 'آکادمی کسب‌وکار میداس',
  tagline: 'ارزش بساز، مشتری درست پیدا کن، نقدینگی را حفظ کن',
  domainFa: 'فروش، مذاکره، بازاریابی، مالی و ساخت کسب‌وکار',
  outcomeFa: 'توانایی تشخیص فرصت، فروش مشاوره‌ای، قیمت‌گذاری و ادارهٔ نقدینگی',
  descriptionFa:
    'میداس یک آکادمی برای سازندهٔ مستقل و کسب‌وکار کوچک است: از پیدا کردن مسئلهٔ قابل پرداخت و فروش مشاوره‌ای تا مذاکره، تحویل تکرارپذیر، مدیریت نقدینگی و ساختن دارایی مقیاس‌پذیر. آموزش כאן برای تصمیم واقعی است، نه حفظ اصطلاح.',
  locale: 'fa-IR',
  direction: 'rtl',
  release: 'public',
  theme: { preset: 'amber', logo: 'mark.svg', motif: 'value' },
  learning: {
    dailyMinutes: 18,
    newCardsPerDay: 5,
    reviewMinutes: 6,
    lessonMinutes: 5,
    practiceMinutes: 7,
    reflectionMinutes: 2,
    featuredPathId: 'midas.path.first-revenue'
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
    practice: 'اتاق تصمیم',
    library: 'کتابخانه کسب‌وکار',
    review: 'مرور تصمیم‌ها',
    progress: 'مسیر پیشرفت',
    evidence: 'منابع و شواهد',
    playbook: 'کتابخانه تاکتیک',
    challenges: 'چالش‌های میدانی',
    dossiers: 'پرونده‌های تصمیم',
    mobile: {
      library: 'کتابخانه',
      review: 'مرور',
      practice: 'تمرین'
    }
  },
  copy: {
    todayHeadline: 'امروز یک تصمیم کسب‌وکار را دقیق‌تر کن.',
    todayLead:
      'یک مفهوم را بخوان، پیش از دیدن پاسخ از خودت بپرس، و بعد آن را روی یک موقعیت فرضی یا کار خودت پیاده کن.',
    practiceLead:
      'اینجا جای حفظ اصطلاح نیست. یک موقعیت می‌گیری، تصمیم می‌گیری و دلیل تصمیمت را با معیارها می‌سنجی.',
    sessionComplete: 'یک تصمیم دقیق‌تر، ارزش بیشتری از ده اصطلاح تازه دارد. همین مسیر را ادامه بده.'
  }
} satisfies AcademyConfig;
