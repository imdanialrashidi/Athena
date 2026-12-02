export const difficultyLabels = {
  beginner: 'مقدماتی',
  intermediate: 'میانی',
  advanced: 'پیشرفته'
} as const;

export const priorityLabels = {
  essential: 'ضروری',
  important: 'مهم',
  supplementary: 'تکمیلی'
} as const;

export const ratingLabels = {
  again: 'دوباره',
  hard: 'سخت',
  good: 'خوب',
  easy: 'آسان'
} as const;

export const ratingHints = {
  again: 'پاسخ را به‌یاد نیاوردم',
  hard: 'با تلاش زیاد به‌یاد آوردم',
  good: 'درست و روان به‌یاد آوردم',
  easy: 'بی‌درنگ و کامل'
} as const;

export const ratingKeys = {
  again: '۱',
  hard: '۲',
  good: '۳',
  easy: '۴'
} as const;

export const exerciseTypeLabels = {
  'single-choice': 'انتخاب یک گزینه',
  'multiple-choice': 'انتخاب چند گزینه',
  'free-response': 'پاسخ آزاد',
  comparison: 'تمایز و مقایسه',
  'worked-example': 'مثال حل‌شده',
  scenario: 'سناریو',
  'multi-step-scenario': 'سناریوی چندمرحله‌ای',
  reflection: 'بازنگری'
} as const;

export const evidenceTypeLabels = {
  'journal-article': 'مقالهٔ علمی',
  book: 'کتاب',
  report: 'گزارش',
  reference: 'مرجع',
  standard: 'استاندارد',
  dataset: 'داده',
  'magazine-article': 'مقالهٔ مجله',
  'web-article': 'مقالهٔ وب'
} as const;
