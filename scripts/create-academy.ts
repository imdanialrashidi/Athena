import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const args = process.argv.slice(2);
const positional = args.filter((arg) => !arg.startsWith('--'));
const id = positional[0];
const nameArg = args.includes('--name') ? args[args.indexOf('--name') + 1] : undefined;
const titleArg = args.includes('--title') ? args[args.indexOf('--title') + 1] : undefined;
const root = args.includes('--root')
  ? path.resolve(args[args.indexOf('--root') + 1] ?? process.cwd())
  : process.cwd();

if (!id || !/^[a-z][a-z0-9-]{1,31}$/.test(id)) {
  console.error('Usage: pnpm academy:new <id> [--name "Name"] [--title "عنوان فارسی"]');
  console.error('Academy id must be 2–32 lowercase latin characters with hyphens.');
  process.exit(1);
}

const academyDir = path.join(root, 'academies', id);
if (existsSync(academyDir)) {
  console.error(`academies/${id} already exists. Nothing was changed.`);
  process.exit(1);
}

const name = nameArg?.trim() || id.charAt(0).toUpperCase() + id.slice(1);
const faTitle = titleArg?.trim() || 'آکادمی تازه';
const date = new Date().toISOString().slice(0, 10);

const config = `import type { AcademyConfig } from '../../src/schemas/academy';

/**
 * Scaffolded by scripts/create-academy.ts. Review the copy, replace draft
 * content, and change release to 'public' only after the editorial checks pass.
 */
export default {
  id: '${id}',
  slug: '${id}',
  name: '${escape(name)}',
  titleFa: '${escape(faTitle)}',
  tagline: 'یک جملهٔ کوتاه دربارهٔ مهارتی که این آکادمی می‌سازد',
  domainFa: 'حوزهٔ تخصصی',
  outcomeFa: 'نتیجهٔ مهارتی قابل مشاهده',
  descriptionFa: 'این توضیح را با معرفی کوتاه و دقیق آکادمی جایگزین کن؛ محتوای اسکلت اولیه در وضعیت پیش‌نویس است.',
  locale: 'fa-IR',
  direction: 'rtl',
  release: 'qa',
  theme: { preset: 'neutral', logo: 'mark.svg', motif: 'orbit' },
  learning: {
    dailyMinutes: 15,
    newCardsPerDay: 5,
    reviewMinutes: 4,
    lessonMinutes: 4,
    practiceMinutes: 5,
    reflectionMinutes: 2,
    featuredPathId: '${id}.path.start'
  },
  features: {
    evidence: false,
    playbook: false,
    comparisons: false,
    scenarios: false,
    challenges: false,
    dossiers: false,
    journal: true,
    holdout: false
  },
  labels: { practice: 'تمرین' },
  copy: {
    todayHeadline: 'امروز یک قدم کوچک بردار.',
    todayLead: 'یک مفهوم، یک کارت و یک تمرین برای شروع مسیر یادگیری این آکادمی آماده است.',
    practiceLead: 'پس از خواندن مفهوم، پاسخ را ثبت کن و با معیارها بسنج.',
    sessionComplete: 'جلسهٔ نمونه تکمیل شد.'
  }
} satisfies AcademyConfig;
`;

const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" role="img" aria-label="${escape(faTitle)}">
  <circle cx="32" cy="32" r="22" stroke="currentColor" stroke-width="2.6"/>
  <path d="M22 38 32 22l10 16" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="32" cy="41" r="3" fill="currentColor"/>
</svg>
`;

const category = [
  {
    id: `${id}.category.start`,
    slug: 'start',
    title: 'شروع',
    description: 'دستهٔ نمونه برای اولین مفاهیم آکادمی؛ عنوان و توضیح را جایگزین کن.',
    order: 1,
    status: 'draft'
  }
];
const skills = [
  {
    id: `${id}.skill.start`,
    title: 'مهارت آغازین',
    description: 'مهارت نمونه‌ای که در اولین مفهوم این آکادمی تمرین می‌شود.',
    conceptIds: [`${id}.concept.foundation`],
    status: 'draft'
  }
];
const concept = `---
id: ${id}.concept.foundation
slug: foundation
title: مفهوم آغازین
titleEn: Foundation Concept
categoryId: ${id}.category.start
difficulty: beginner
priority: essential
estimatedMinutes: 4
objectives:
  - هدف اول این مفهوم را با یک فعل قابل مشاهده بنویس
  - هدف دوم را بنویس
sourceIds: []
status: draft
updatedAt: ${date}
---

این متن نمونه برای شروع کار است و در وضعیت پیش‌نویس قرار دارد. پیش از انتشار، آن را با یک درس واقعی و بررسی‌شده جایگزین کن.

## تعریف دقیق

مفهومی را که می‌خواهی آموزش بدهی، با زبان ساده و دقیق تعریف کن. از تعریف‌های دایرة‌المعارفی طولانی پرهیز کن و به خواننده بگو این مفهوم چه چیزی را روشن می‌کند.

## چرا مهم است

توضیح بده این مفهوم در چه تصمیم یا موقعیت واقعی به کار می‌آید. یک مثال مشخص و یک محدودیت واقعی بیاور تا خواننده بداند چه انتظاری از آن داشته باشد.

## مثال

یک مثال کوتاه و واقعی (یا مثال فرضی که صریحاً فرضی معرفی شده) بنویس. نتیجه‌ای را که از مثال می‌گیری جدا از خود مثال توضیح بده.

## کاربرد عملی

سه گام یا پرسش عملی برای به‌کارگیری مفهوم بنویس. هر گام باید در دنیای واقعی قابل انجام باشد، نه یک توصیهٔ کلی.

## خطای رایج

یک خطای رایج را نام ببر و بگو چرا رخ می‌دهد. اگر مفهوم با مفهوم دیگری اشتباه گرفته می‌شود، تفاوت را روشن کن.

## عمیق‌تر

یک لایهٔ تحلیلی اضافه کن: محدودیت، نقد، یا کاربرد در موقعیت تازه. مرجع قابل بررسی را در فهرست منابع اضافه کن؛ از منبع ساختگی استفاده نکن.

## منابع و بازبینی

برای این مفهوم دست‌کم یک منبع اصلی و قابل بررسی اضافه کن: مقاله، کتاب، سند رسمی یا داده‌ای که ادعای اصلی را پشتیبانی کند. در فیلد sourceIds همان شناسهٔ منبع را بنویس و صفحهٔ منبع را با ادعا، محدودیت و تاریخ بررسی کامل کن.

پیش از تبدیل وضعیت به published، این پرسش‌ها را از خودت بپرس: آیا مثال با ادعا هم‌خوان است؟ آیا محدودیت منبع را گفته‌ام؟ آیا هیچ عدد یا نقل‌قولی بدون منبع نمانده است؟ آیا متن برای خوانندهٔ تازه‌وارد قابل فهم است؟ آیا این مفهوم با مفهوم دیگری در آکادمی اشتباه گرفته نمی‌شود؟

اگر پاسخ یکی از پرسش‌ها منفی است، متن را منتشر نکن. وضعیت draft برای همین مرحله است و در خروجی عمومی دیده نمی‌شود. پس از ویرایش، دوباره اعتبارسنجی محتوا و بازبینی انسانی را اجرا کن.
`;
const flashcards = [
  {
    id: `${id}.card.foundation-01`,
    conceptIds: [`${id}.concept.foundation`],
    kind: 'definition',
    prompt: 'مفهوم آغازین را با یک جمله توضیح بده.',
    answer: 'پاسخ کارت نمونه را با پاسخ قابل ارزیابی جایگزین کن.',
    explanation: 'بازخورد توضیح می‌دهد چرا این پاسخ درست یا ناقص است.',
    status: 'draft'
  }
];
const exercises = [
  {
    id: `${id}.exercise.foundation-01`,
    type: 'single-choice',
    conceptIds: [`${id}.concept.foundation`],
    skillIds: [`${id}.skill.start`],
    difficulty: 'beginner',
    status: 'draft',
    holdout: false,
    prompt: 'در موقعیت نمونه، کدام تصمیم با مفهوم آغازین هم‌خوان‌تر است؟',
    options: [
      { id: 'one', text: 'گزینهٔ نمونهٔ اول' },
      { id: 'two', text: 'گزینهٔ نمونهٔ دوم' }
    ],
    correctOptionId: 'one',
    explanation: 'دلیل انتخاب گزینهٔ اول را بنویس و گزینهٔ دوم را نقد کن.',
    optionFeedback: { two: 'بازخورد گزینهٔ دوم را بنویس.' }
  }
];
const paths = [
  {
    id: `${id}.path.start`,
    slug: 'start',
    title: 'شروع مسیر',
    description: 'مسیر نمونه با یک مفهوم؛ با افزودن محتوای واقعی آن را گسترش بده.',
    objectives: ['اولین هدف مسیر', 'دومین هدف مسیر'],
    conceptIds: [`${id}.concept.foundation`],
    estimatedMinutes: 15,
    status: 'draft'
  }
];

await mkdir(path.join(academyDir, 'content', 'concepts'), { recursive: true });
await mkdir(path.join(academyDir, 'content', 'evidence'), { recursive: true });
await mkdir(path.join(academyDir, 'content', 'playbooks'), { recursive: true });
await mkdir(path.join(academyDir, 'assets'), { recursive: true });
await writeFile(path.join(academyDir, 'config.ts'), config);
await writeFile(path.join(academyDir, 'assets', 'mark.svg'), mark);
await writeFile(
  path.join(academyDir, 'content', 'categories.json'),
  `${JSON.stringify(category, null, 2)}\n`
);
await writeFile(
  path.join(academyDir, 'content', 'skills.json'),
  `${JSON.stringify(skills, null, 2)}\n`
);
await writeFile(path.join(academyDir, 'content', 'concepts', 'foundation.md'), concept);
await writeFile(
  path.join(academyDir, 'content', 'flashcards.json'),
  `${JSON.stringify(flashcards, null, 2)}\n`
);
await writeFile(
  path.join(academyDir, 'content', 'exercises.json'),
  `${JSON.stringify(exercises, null, 2)}\n`
);
await writeFile(
  path.join(academyDir, 'content', 'paths.json'),
  `${JSON.stringify(paths, null, 2)}\n`
);
await writeFile(path.join(academyDir, 'content', 'scenarios.json'), '[]\n');
await writeFile(path.join(academyDir, 'content', 'comparisons.json'), '[]\n');
await writeFile(path.join(academyDir, 'content', 'challenges.json'), '[]\n');
await writeFile(path.join(academyDir, 'content', 'dossiers.json'), '[]\n');

console.log(`Created academies/${id} in draft/QA state.`);
console.log(
  'Next: replace the draft content, add real sources, run pnpm content:validate, and only then set release to public.'
);

function escape(value: string): string {
  return value.replace(/'/g, "\\'");
}
