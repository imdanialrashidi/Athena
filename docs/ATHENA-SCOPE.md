# ATHENA — Product, Design & Engineering Scope

**Version:** 1.0 · **Status:** پیشنهادی برای پیاده‌سازی · **Architecture:** Static-first / Local-first / Content-driven / PWA  
**Stack:** Astro + TypeScript + Preact + Tailwind CSS 4  
**Language:** فارسی (RTL) با اصطلاحات انگلیسی · **Hosting:** GitHub Pages  
**Audience:** AI coding, design, research and QA agents

> One learning engine. Many disciplines. Real-world mastery.

## 1. Product vision

Athena قالب قابل استفاده مجدد و موتور آموزشی شخصی برای ساخت آکادمی‌های تخصصی است. هدف ساخت یک مجموعه ابزار برای یادگیری ماندگار و تبدیل دانش به مهارت واقعی است؛ نه یک LMS عمومی، سایت مقاله‌محور یا سامانه هوش مصنوعی.

آکادمی‌های آینده:

| Academy   | Domain                       | Skill outcome                               |
| --------- | ---------------------------- | ------------------------------------------- |
| Logos     | منطق، فلسفه، شواهد و مناظره  | تحلیل، استدلال و دفاع مستند از دیدگاه‌ها    |
| Midas     | فروش، مذاکره، پول و کسب‌وکار | مذاکره، خلق ارزش و تصمیم اقتصادی            |
| Charisma  | ارتباطات و مهارت اجتماعی     | مکالمه، قاطعیت، روابط و مدیریت تعارض        |
| Praxis    | عملکرد و خودمدیریتی          | تمرکز، اجرای برنامه و اصلاح عادت‌ها         |
| Architect | مهندسی نرم‌افزار و AI        | قضاوت فنی، معماری و ارزیابی خروجی ایجنت‌ها  |
| Vitalis   | سلامت و عملکرد جسمی          | تصمیم آگاهانه درباره تمرین، تغذیه و ریکاوری |

**نسخه ۱ اکنون دو آکادمی عمومی دارد: Logos و Midas.** Logos با ۵۲۰ مفهوم و Midas با ۵۰۰ مفهوم مطابق `MIDAS-CURRICULUM.md` منتشر شده‌اند؛ موتور همچنان بدون هیچ تغییر وابسته به یک آکادمی خاص، هر `academies/<slug>/config.ts` را از طریق glob کشف می‌کند. با دو آکادمی عمومی، مرکز آکادمی‌ها و selector به‌طور خودکار از داده برمی‌گردند. آکادمی‌های دیگر جدول بالا (Charisma، Praxis، Architect، Vitalis) در این نسخه پیاده‌سازی نشده‌اند و ساخت آن‌ها مرحلهٔ بعد است. این سند جایگزین اسکوپ تخصصی Logos یا Midas نیست.

### Product principles

- Learning first: بازیابی فعال، مرور و تمرین کاربردی مهم‌تر از مصرف محتوا هستند.
- Design excellence: هویت بصری ممتاز، تایپوگرافی دقیق فارسی و UX موبایل از معیارهای اصلی تحویل هستند.
- Reuse without overengineering: یک موتور مشترک، ساختار محتوایی ساده، حداقل انتزاع لازم؛ هیچ کد تخصصی یک آکادمی در منطق عمومی موتور قرار نگیرد.
- Local-first: پیشرفت و یادداشت‌ها در مرورگر، محتوا در Git، هیچ حساب کاربری یا سرویس ابری ضروری نیست.
- Evidence over vanity: نمایش عملکرد واقعی، بدون XP ساختگی، نمره هوش، تسلط یا موفقیت تضمینی.
- Extensible by content: افزودن آکادمی استاندارد فقط با تنظیمات، داده و دارایی‌های بصری ممکن باشد؛ انواع تمرین جدید خارج از قرارداد فعلی می‌توانند نیازمند توسعه موتور باشند.

## 2. Scope boundaries

**In scope:** یک اپلیکیشن Astro، فهرست آکادمی‌ها و سوییچر، Design System، کتابخانه دانش، مسیر یادگیری، فلش‌کارت و FSRS، تمرین و سناریو، مقایسه، شواهد، Playbook، تمرین واقعی، یادداشت و گزارش پیشرفت، جست‌وجو، PWA و دانلود آفلاین، پشتیبان‌گیری و بازیابی، اعتبارسنجی محتوای build-time، ابزار افزودن آکادمی، تست و CI، مستندات توسعه و یک آکادمی نمونهٔ عمومی.

**Out of scope:** محتوای کامل شش محصول، بک‌اند، SSR runtime، API پولی، ورود، پرداخت، کاربران متعدد، CMS گرافیکی، AI زنده یا تصحیح خودکار پاسخ آزاد، شبکه اجتماعی، بازار محتوا، همگام‌سازی ابری، سیستم plugin یا DSL اختصاصی، Monorepo، اپ native، Storybook اجباری، معماری انتشار چندریپازیتوری و داده‌کاوی رفتاری. هیچ deploy یا push واقعی بدون درخواست صریح مالک انجام نشود.

## 3. Architecture decisions

### 3.1 Deployment model

نسخه اول یک ریپازیتوری و یک سایت چندآکادمی است. هر آکادمی مسیر، عنوان، رنگ، لوگو، ناوبری، محتوای تخصصی و داده پیشرفت جدا دارد. ساخت خروجی مستقل در آینده ممکن است، ولی پشتیبانی و تست حالت انتشار جداگانه جزء v1 نیست.

آکادمی فعال هنگام build از فایل‌های تنظیمات خوانده می‌شود؛ همه مسیرها با `getStaticPaths` یا مسیرهای استاتیک Astro تولید می‌شوند. URLها و دارایی‌ها باید در GitHub Pages با base path غیرریشه نیز درست کار کنند. هیچ fallback متکی به سرور برای SPA استفاده نشود.

### 3.2 Technology stack

| Layer            | Technology / decision                                                                        |
| ---------------- | -------------------------------------------------------------------------------------------- |
| Framework        | Astro stable; `output: 'static'`                                                             |
| Language         | TypeScript strict                                                                            |
| Runtime/build    | Node.js LTS سازگار، pnpm، lockfile ثابت                                                      |
| UI               | Astro components + Tailwind CSS 4 via Vite + scoped CSS + semantic CSS tokens                |
| Interaction      | vanilla TS برای رفتار کوچک، Preact Islands برای تجربه stateful                               |
| Icons & graphics | Lucide + lightweight SVG + native HTML                                                       |
| Typography       | Vazirmatn Variable WOFF2 محلی؛ فونت لاتین system در صورت نیاز                                |
| Content          | Astro Content Collections، Markdown و JSON، schema validation با Zod یا سازوکار سازگار Astro |
| Learning         | ts-fsrs پشت یک adapter کوچک، منطق TypeScript مستقل از UI                                     |
| Persistence      | IndexedDB + Dexie؛ localStorage برای تم و تنظیمات سبک                                        |
| Search           | Pagefind + catalog نرمال‌شده عنوان و alias فارسی                                             |
| Offline          | `@vite-pwa/astro` + Workbox (service worker اختصاصی محدود در صورت نیاز)                      |
| QA               | Vitest, Playwright, axe-core, Lighthouse CI, Astro Check, ESLint, Prettier                   |
| CI/hosting       | GitHub Actions + GitHub Pages                                                                |

نسخه‌های دقیق پس از بررسی مستندات رسمی و سازگاری واقعی انتخاب و pin شوند. افزودن dependency جدید فقط با نیاز روشن؛ React همزمان با Preact، Redux، backend، chart runtime سنگین، چند کتابخانه UI و سیستم CSS دوم ممنوع. در صورت ناسازگاری، تصمیم جایگزین با شواهد و توضیح trade-off ثبت شود. این سند ادعای تست‌شدن نسخه‌های ابزارها را ندارد.

### 3.3 Logical modules

- Presentation: layouts, navigation, editorial UI, accessible primitives and islands.
- Content: academy registry, loaders, schemas, catalog, relationships and static route generation.
- Learning: session planning, exercise rendering, feedback, review scheduling and mastery signals.
- Persistence: repositories over Dexie, versioned schema, backup and recovery.
- Offline: service worker, content release manifest, per-academy downloads and update UX.

منطق آموزش و زمان‌بندی نباید Preact، DOM، رنگ یا slug آکادمی خاص را بشناسد. دسترسی به IndexedDB فقط در لایه مرورگر و از طریق adapter مشخص باشد. به‌جای event bus یا framework داخلی، توابع خالص و interfaceهای کوچک استفاده شوند. Preact state محلی کافی است؛ تعامل چند island با ذخیره‌سازی مشترک و همگام‌سازی محدود انجام شود.

### 3.4 Repository layout (reference)

```text
athena/
  academies/
    logos/
      config.ts
      content/
      assets/
  src/
    content.config.ts
    pages/
    layouts/
    components/
      ui/
      editorial/
      learning/
    islands/
    engine/
      content/
      learning/
      review/
      exercises/
      progress/
      storage/
    schemas/
    styles/
    utils/
  scripts/
    validate-content.ts
    create-academy.ts
  tests/
  public/
  docs/
    ATHENA-SCOPE.md
    CONTENT-AUTHORING.md
    ARCHITECTURE.md
  .github/workflows/
  AGENTS.md
  README.md
  astro.config.mjs
  package.json
  pnpm-lock.yaml
```

ساختار مرجع است، نه الزام به پوشه‌های خالی. README مالک دستورهای اجرا، معماری مالک قرارداد فنی، و راهنمای محتوا مالک مثال‌ها و فرایند تولید است. اسناد همپوشان نسازید.

## 4. Academy configuration & reusable contract

هر آکادمی یک configuration تایپ‌شده دارد. نمونه مفهومی:

```ts
export default {
  id: 'logos',
  slug: 'logos',
  name: 'Logos',
  titleFa: 'هنر استدلال',
  tagline: 'شفاف فکر کن، دقیق استدلال کن',
  locale: 'fa-IR',
  direction: 'rtl',
  theme: { preset: 'indigo', logo: 'logos.svg' },
  learning: { dailyMinutes: 18, newCardsPerDay: 5 },
  features: {
    evidence: true,
    playbook: true,
    comparisons: true,
    scenarios: true,
    challenges: true,
    journal: true
  },
  labels: { practice: 'باشگاه مناظره' }
};
```

- id و slug یکتا و پایدار؛ نام، توضیحات، لوگو و labels قابل تغییر بدون از بین رفتن پیشرفت.
- رنگ‌های accent و فایل لوگو در config/asset؛ contrast در هر دو تم کنترل شود. config نباید کد اجرایی دلخواه یا HTML خام از داده نامطمئن قبول کند.
- هسته Today، Learn، Review، Practice، Progress برای همه فعال است. قابلیت‌های تکمیلی با flag خاموش شوند؛ ناوبری، جست‌وجو و لینک‌های مرتبط به مسیر غیرفعال اشاره نکنند. مسیر غیرفعال در خروجی عمومی تولید نشود.
- دسته‌ها، ترتیب، مسیرها، اهداف، منابع، نوع تمرین و اصطلاحات تخصصی داده‌محورند؛ واژه‌های Logos یا Midas در هسته نباید hardcode شوند.
- ابزار scaffold یک آکادمی نمونه معتبر با id جدید ایجاد کند و در صورت برخورد شناسه/مسیر، بدون overwrite متوقف شود. دستور واقعی پس از پیاده‌سازی در README ثبت شود.
- آزمون قابلیت استفاده مجدد: یک آکادمی سوم آزمایشی به‌صورت fixture با config، محتوا و assets اضافه شود و بدون تغییر فایل موتور، build، navigation، review و progress isolation آن بررسی شود.

## 5. Information architecture & routes

مسیرهای زیر نسبت به `BASE_URL` هستند و `:academy` در build جایگزین می‌شود. slugها لاتین و پایدار، عنوان‌ها فارسی.

| Route                                    | Purpose                                                                      |
| ---------------------------------------- | ---------------------------------------------------------------------------- |
| `/`                                      | انتخاب آکادمی، ادامه آخرین فعالیت و معرفی کوتاه                              |
| `/:academy/`                             | Today و برنامه روزانه                                                        |
| `/:academy/learn/`                       | کتابخانه، دسته‌ها و مسیرها                                                   |
| `/:academy/learn/concept/:slug/`         | مفهوم/درس مستقل                                                              |
| `/:academy/learn/category/:slug/`        | دسته و فیلترها                                                               |
| `/:academy/learn/path/:slug/`            | مسیر آموزشی                                                                  |
| `/:academy/learn/compare/:slug/`         | مقایسه مفاهیم                                                                |
| `/:academy/review/`                      | مرور FSRS و فلش‌کارت                                                         |
| `/:academy/practice/`                    | تمرین‌های موضوعی، ترکیبی و انتقال                                            |
| `/:academy/practice/:slug/`              | سناریو یا تمرین چندمرحله‌ای                                                  |
| `/:academy/evidence/` و `/:slug/` زیر آن | منابع، داده، ادعاها و جزئیات پژوهش                                           |
| `/:academy/playbook/` و `/:slug/` زیر آن | راهنمای سریع، تکنیک و پرونده موضوعی                                          |
| `/:academy/progress/`                    | عملکرد، یادداشت، نشانک، اشتباهات                                             |
| `/:academy/challenges/`                  | تمرین دنیای واقعی (اختیاری)                                                  |
| `/:academy/settings/`                    | تم، ظرفیت تمرین، آفلاین و بکاپ                                               |
| `/:academy/search/`                      | جست‌وجوی استاتیک و fallback برای Command Palette                             |
| `/design/`                               | گالری داخلی کامپوننت‌ها، در حالت توسعه یا build صریح QA؛ نه بخش عمومی ناوبری |

ناوبری دسکتاپ: سایدبار سمت راست، محتوای اصلی، فهرست داخل درس در سمت چپ در صورت نیاز. موبایل: نوار پایین با امروز، دانش، مرور، تمرین و بیشتر؛ safe-area و بازگشت طبیعی. سوییچر آکادمی و جست‌وجو در همه صفحات. باز شدن مستقیم deep link باید بعد از refresh بدون خطا انجام شود.

## 6. Functional requirements

### F01 — Today & academy selection

- صفحه مادر ساده و کاربردی، بدون landing تبلیغاتی؛ آکادمی‌های موجود، آخرین آکادمی و امکان ادامه فعالیت.
- صفحه Today: یک CTA اصلی «شروع تمرین امروز»، تعداد مرور موعدرسیده، ادامه مسیر، نقطه ضعف مستند به داده، زمان تخمینی و وضعیت آفلاین.
- برنامه روزانه قابل تنظیم، پیش‌فرض ۱۵–۲۰ دقیقه: ۵ دقیقه مرور، ۴ دقیقه درس، ۷ دقیقه کاربرد، ۲ دقیقه بازنگری. زمان تقریبی است؛ هیچ محدودیت اجباری.
- وضعیت اولین استفاده، صف خالی، مرور انباشته، جلسه ناقص، پایان جلسه و خطای ذخیره طراحی شود. هیچ آمار یا فعالیت ساختگی.

### F02 — Knowledge library & paths

- دسته، سطح، اولویت، وضعیت، زمان مطالعه، جست‌وجو و مرتب‌سازی. فیلترها در موبایل قابل استفاده باشند و نتیجه خالی راه خروج داشته باشد.
- مفهوم: خلاصه ۲–۵ دقیقه‌ای، عنوان انگلیسی، تعریف دقیق، اهمیت، مثال و نامصداق، کاربرد عملی، خطای رایج، توضیح عمیق‌تر و منابع. مطالب اصلی بدون JavaScript قابل خواندن باشند.
- دکمه تمرین مرتبط، نشانک، یادداشت، و مرور. محتوا از Markdown است، نه hardcode در JSX.
- مسیر آموزشی: اهداف، مراحل، پیش‌نیاز توصیه‌ای، ادامه از آخرین مرحله و درصد تکمیل بر اساس واحدهای واقعی. مطالعه آزاد همیشه ممکن است.
- مقایسه: جدول با معیارهای ثابت و توضیح تفاوت؛ طراحی موبایل برای داده‌های پهن. تمرین تمایز مرتبط با مقایسه.

### F03 — Review & flashcards

- کارت‌ها دارای question و answer؛ انواع تعریف، یادآوری معکوس، تشخیص، تمایز، کاربرد و تولید. هر کارت هدف مشخص و پاسخ قابل خودارزیابی دارد.
- ابتدا سؤال؛ پاسخ فقط بعد از اقدام آگاهانه کاربر. امتیازدهی Again/Hard/Good/Easy با برچسب فارسی و راهنمای کوتاه. پاسخ آزاد با معیار مرجع، نه grading خودکار.
- رتبه فقط بعد از reveal ثبت شود؛ double-click یا reload نباید دو review برای یک اقدام بسازد. صف جدید و موعدرسیده جدا؛ مرور زودهنگام و تمرین آزاد به‌صورت پیش‌فرض schedule اصلی را تغییر ندهند.
- مرور متمرکز، میانبر کیبورد، گزارش پایان جلسه، خروج و resume. صف خالی امکان مرور آزاد یا یادگیری جدید بدهد.

### F04 — Universal Practice Engine

یک renderer عمومی برای قراردادهای محدود و مشخص زیر؛ بدون DSL، موتور گراف پیچیده یا سیستم plugin.

| Type                  | Interaction                               | Feedback                                   |
| --------------------- | ----------------------------------------- | ------------------------------------------ |
| `single-choice`       | انتخاب یک گزینه                           | جواب و دلیل، نقد گزینه‌های غلط             |
| `multiple-choice`     | انتخاب مجموعه گزینه‌ها                    | مجموعه پاسخ صحیح و توضیح                   |
| `free-response`       | نوشتن یا گفتن پاسخ                        | پاسخ نمونه و rubric خودارزیابی             |
| `comparison`          | تشخیص تفاوت/شباهت در موقعیت               | توضیح محور تمایز                           |
| `worked-example`      | مطالعه مثال حل‌شده، سپس سؤال ناقص و مستقل | تحلیل مرحله‌ای                             |
| `scenario`            | موقعیت واقعی و پاسخ                       | پاسخ پیشنهادی، محدودیت و گزینه‌های جایگزین |
| `multi-step-scenario` | ۳–۵ گام ثابت به همراه پاسخ                | بازخورد هر گام و جمع‌بندی                  |
| `reflection`          | توضیح با زبان خود، ثبت اشتباه یا تصمیم    | سؤال راهنما و checklist                    |

فلش‌کارت مسیر مرور جدا دارد؛ چالش واقعی نوع محتوای مستقل است. سناریو چندمرحله‌ای ثابت است و ادعای پاسخ‌گویی پویا به متن کاربر نمی‌کند. پاسخ‌های آزاد score خودکار ندارند. برای سؤالات عینی، گزینه‌ها و پاسخ صحیح باید با شناسه پایدار تعریف شوند؛ shuffle نباید پاسخ درست را تغییر دهد. پاسخ قبل از بازخورد ثبت شود؛ اصلاح پاسخ، attempt جدید محسوب شود یا صریحاً تمرین آزاد باشد.

### F05 — Evidence, playbook & comparisons

- کتابخانه منابع با عنوان، نویسنده/نهاد، سال، URL/DOI، نوع منبع، ادعای پشتیبانی‌شده، محدودیت و تاریخ بررسی. آمار همراه تعریف شاخص، زمان، جمعیت و واحد.
- Playbook برای تکنیک‌های عملی: چه زمانی استفاده شود، چه زمانی مناسب نیست، مثال، اقدام پیشنهادی و تمرین مرتبط. صفحه پرونده موضوعی بتواند دیدگاه‌ها و نقدها را ارائه دهد.
- محتوا دارای جست‌وجو و فیلتر، پیوند به درس‌ها و تمرین. خروجی کپی متن استناد با منبع اصلی.
- منبع بیرونی ممکن است آفلاین نباشد؛ متن خلاصه داخلی قابل استفاده آفلاین است. دسترسی به منبع خارجی وعده داده نشود.

### F06 — Real-world challenges & reflection

- چالش‌ها: هدف، دستور عملی، زمان تقریبی، معیار موفقیت، محدودیت و پرسش بازنگری. وضعیت شروع/انجام/ردکردن بدون اجبار یا امتیاز تنبیهی.
- نمونه: Logos توضیح یک استدلال برای دوست با رضایت او؛ Midas تمرین بیان ارزش یک خدمت یا تحلیل اعتراض مشتری.
- دفترچه بازتاب: چه کار کردم، چه نتیجه‌ای گرفتم، چه چیزی تغییر می‌دهم؟ داده محلی، قابل ویرایش و حذف. هیچ ضبط صدا، داده طرف مقابل یا اشتراک‌گذاری خودکار.

### F07 — Progress & notes

- تاریخچه مرور، تعداد کارت‌های موعدرسیده، عملکرد بر اساس مهارت و حوزه، پیشرفت مسیر، دفتر اشتباهات، نشانک‌ها و یادداشت‌ها.
- تمایز صریح میان درصد پاسخ عینی درست، خودارزیابی پاسخ آزاد، تعداد مرور موفق و تکمیل مطالعه. تعداد نمونه و بازه زمانی همراه شاخص‌ها.
- آزمون جدید و دیده‌نشده برای سنجش انتقال، با بانک سؤال holdout جدا از تمرین عادی؛ پس از دیدن بازخورد دیگر «دیده‌نشده» نیست.
- استمرار اختیاری و مینیمال؛ بدون leaderboard، پاداش تصادفی یا ادعای سنجش IQ. صفحه بدون داده پیشنهاد اولین تمرین بدهد.

### F08 — Search & discovery

- Pagefind بعد از build خروجی استاتیک را index کند؛ پیش‌فرض محدود به آکادمی فعال، امکان جست‌وجوی کل کتابخانه با انتخاب صریح.
- catalog سبک عنوان و alias با تطبیق فارسی/انگلیسی؛ نرمال‌سازی `ي/ی`، `ك/ک`، فاصله و نیم‌فاصله برای lookup و حفظ متن اصلی برای نمایش. کیفیت جست‌وجوی فارسی با queryهای واقعی تست شود؛ ریشه‌یابی فارسی ادعا نشود.
- Command Palette با Ctrl/Cmd+K، صفحه جست‌وجو، کلیدهای جهت، Escape، focus return، no results. جست‌وجو lazy-load؛ در حالت بدون index آفلاین، catalog موجود یا پیام واضح نمایش داده شود.

### F09 — Settings & backup

- theme: light/dark/system؛ تنظیم زمان روزانه و سقف کارت جدید؛ وضعیت و دانلود آفلاین آکادمی؛ export/import JSON.
- نمایش زمان آخرین backup فقط اگر انجام شده؛ نمایش خطا در صورت quota/storage failure. حذف داده با تأیید صریح و انتخاب محدوده آکادمی؛ عدم حذف cache به‌معنای عدم حذف progress و برعکس.
- بازیابی v1 به روش replace محدوده انتخاب‌شده، نه merge مبهم. پیش از import، preview شمارش/نسخه، اعتبارسنجی کامل، تأیید و بکاپ داده فعلی. عملیات تراکنشی؛ invalid/unsupported backup هیچ تغییری ندهد. امکان export کل آکادمی‌ها و export یک آکادمی.

## 7. Learning architecture

| Research-informed principle | Implementation                                      |
| --------------------------- | --------------------------------------------------- |
| Retrieval practice          | بازیابی پاسخ پیش از مشاهده جواب                     |
| Distributed practice        | مرور فاصله‌دار با FSRS                              |
| Interleaving                | مخلوط کردن تمرین دسته‌های مشابه بعد از آشنایی اولیه |
| Worked examples / fading    | مثال کامل، تمرین نیمه‌کامل، حل مستقل                |
| Self-explanation            | توضیح چرایی با زبان خود                             |
| Elaborated feedback         | بازخورد علت‌محور، نه فقط درست/غلط                   |
| Transfer practice           | زمینه جدید، سؤال holdout و کاربرد خارج از سایت      |
| Reflection                  | ثبت اشتباه و اصلاح روش                              |

### Scheduling contract

- ts-fsrs مرور را زمان‌بندی می‌کند؛ الگوریتم سفارشی یا optimizer سنگین در client نسازید. پارامترهای پیش‌فرض نسخه پین‌شده، و تنظیمات فقط در صورت نیاز. تاریخ موعد و event timestamp استاندارد؛ نمایش با timezone دستگاه. تغییر timezone/DST نباید تاریخچه را از بین ببرد.
- scheduler adapter تابع قابل تست با clock ورودی باشد. هر رویداد مرور یک شناسه یکتا داشته باشد؛ event و state جدید در یک تراکنش نوشته شوند. failure به معنی عدم تأیید ذخیره است.
- صف: ابتدا کارت‌های موعدرسیده، سپس کارت‌های جدید با سقف روزانه؛ در backlog زیاد کارت جدید محدود شود. کارت‌های یک موضوع به‌صورت محدود و ترکیبی انتخاب شوند؛ session فعلی پس از reload ترتیب و وضعیت خود را حفظ کند.
- تسلط موضوعی یک معیار تقریبی است و حافظه با کاربرد متفاوت است. هیچ نمره ترکیبی غیرقابل توضیح یا تضمین بهبود واقعی ارائه نشود.
- بودجه زمانی، سقف کارت و ترکیب جلسه تصمیم محصول هستند، نه ادعای مقدار علمی بهینه. اثربخشی ترکیب Athena هنوز آزمایش نشده است.

## 8. Content model & editorial standards

### 8.1 Content entities

| Entity       | Format                 | Required contract (minimum)                                                                      |
| ------------ | ---------------------- | ------------------------------------------------------------------------------------------------ |
| Academy      | typed TS config        | id, slug, name, theme, locale, features, learning settings                                       |
| Category     | JSON                   | id, title, description, order                                                                    |
| Concept      | Markdown + frontmatter | id, slug, title, categoryId, difficulty, priority, estimatedMinutes, objectives, sourceIds, body |
| Lesson       | Markdown               | id, slug, title, objectives, conceptIds, sourceIds, body                                         |
| Flashcard    | JSON                   | id, conceptIds, kind, prompt, answer, optional explanation/sourceIds                             |
| Exercise     | JSON                   | id, type, skillIds, conceptIds, difficulty, prompt, typed answer/feedback contract               |
| Scenario     | JSON                   | id, title, context, ordered steps, final reflection                                              |
| Comparison   | JSON                   | id, title, comparedIds, dimensions, cells, caveats, sourceIds                                    |
| Evidence     | Markdown/JSON          | id, title, authors/org, year/date, URL/DOI, claim, limitations, checkedAt                        |
| LearningPath | JSON                   | id, title, objectives, ordered concept/lesson ids                                                |
| Playbook     | Markdown               | id, slug, title, context, steps, examples, limits, relatedIds                                    |
| Challenge    | Markdown/JSON          | id, title, instructions, successCriteria, reflectionPrompts                                      |

تمام entityها به آکادمی مالک تعلق دارند. id سراسری با namespace مانند `logos.logic.straw-man`؛ type و شناسه ثابت، slug قابل تغییر با تصمیم مهاجرت مسیر در صورت نیاز. وضعیت محتوا draft/reviewed/published؛ فقط published وارد خروجی عمومی شود. شناسه کارت ثابت بماند؛ تغییر معنایی اساسی کارت با شناسه جدید انجام شود تا سوابق قبلی منحرف نشوند.

نمونه frontmatter:

```yaml
id: logos.logic.straw-man
slug: straw-man
title: مغالطه مرد پوشالی
titleEn: Straw Man Fallacy
categoryId: logos.logic
difficulty: beginner
priority: essential
estimatedMinutes: 4
objectives:
  - تشخیص تحریف استدلال
  - پاسخ بدون تحریف متقابل
sourceIds:
  - logos.source.example
status: draft
```

شناسه منبع بالا صرفاً نمونه schema است؛ برای publish باید به منبع واقعی موجود و بررسی‌شده ارجاع دهد.

نمونه تمرین:

```json
{
  "id": "midas.exercise.price-objection-01",
  "type": "free-response",
  "conceptIds": ["midas.sales.value"],
  "skillIds": ["midas.negotiation"],
  "difficulty": "beginner",
  "prompt": "مشتری می‌گوید یک نفر دیگر همین پروژه را ارزان‌تر انجام می‌دهد. چه پاسخی می‌دهی؟",
  "sampleAnswer": "ابتدا محدوده، کیفیت و ارزش خروجی هر دو پیشنهاد را مقایسه می‌کنم.",
  "rubric": ["کشف نیاز", "مقایسه ارزش", "پرهیز از تخفیف شتاب‌زده"]
}
```

### 8.2 Build-time validation

- schema برای هر نوع، discriminated union برای تمرین‌ها، enumهای معتبر، id/slug یکتا، reference و category معتبر، ترتیب مراحل، پاسخ‌های موجود در گزینه‌ها، مسیرهای بدون ارجاع شکسته و عدم استفاده از draft در published.
- ورودی نامعتبر با مسیر فایل و دلیل build را fail کند؛ هیچ حذف خاموش محتوای نامعتبر. وجود فایل منبع به معنای صحت علمی منبع نیست؛ اعتبارسنجی محتوا و بازبینی انسانی/ایجنت مستقل جدا هستند.
- بررسی لینک‌های داخلی تولیدشده؛ URL بیرونی معتبر از نظر قالب و بازبینی منبع در مرحله تحریریه. شکست سرویس خارجی به‌تنهایی نباید بدون گزارش به شکست دائمی همه buildها تبدیل شود.
- برای متن فارسی، نیم‌فاصله، واژه‌نامه تخصصی و تاریخ بررسی؛ از Markdown امن و sanitize HTML یا منع raw HTML استفاده شود. کد، منابع و محتوای وارداتی داده نامطمئن محسوب شوند.

### 8.3 Editorial quality

منابع اصلی و قابل بررسی، تفکیک ادعا از تفسیر و ارزش‌گذاری، محدودیت پژوهش، عدم قطعیت، نقد دیدگاه مخالف و مثال‌های متنوع. مثال ساختگی باید مشخص باشد. محتوای علمی، مالی یا سلامت آینده نباید وعده قطعی بدهد یا جایگزین مشاوره تخصصی معرفی شود. نقل مطالب دارای مجوز، عدم کپی طولانی کتاب و مقاله، ثبت منبع و تاریخ بررسی. هیچ DOI، آمار یا پژوهش ساختگی برای تکمیل quota.

## 9. Art direction & Design System

### 9.1 Visual identity

Quiet intelligence + editorial precision + contemporary product design. Athena هسته بصری مشترک است و هر آکادمی شخصیت خود را دارد. الهام از نظم Linear و Vercel و تجربه تمرین متمرکز محصولات آموزشی، بدون کپی برند یا رابط. صفحه پر از کارت‌های هم‌شکل، گرادیان‌های بی‌هدف، glassmorphism افراطی و آمار تزئینی پذیرفته نیست.

| Preset             | Identity            | Accent direction     |
| ------------------ | ------------------- | -------------------- |
| Athena             | یادگیری هدفمند      | خنثی با accent ملایم |
| Logos              | دقت، تفکر، استدلال  | Indigo               |
| Midas              | ارزش، تصمیم، مذاکره | Gold / warm amber    |
| Charisma (future)  | ارتباط انسانی       | Rose                 |
| Praxis (future)    | تمرکز و اقدام       | Violet               |
| Architect (future) | مهندسی              | Blue                 |
| Vitalis (future)   | سلامت و عملکرد      | Green                |

آکادمی نمونهٔ عمومی (Logos) باید علاوه بر accent، نشان، عنوان، تصویرسازی هندسی محدود و کپی متناسب داشته باشد. تفاوت به‌واسطه داده و theme tokens ایجاد شود، نه fork کامپوننت‌ها. سایر presetها الزام به ساخت آکادمی کامل نیستند.

### 9.2 Tokens & layout

| Semantic token    | Light starting point | Dark starting point |
| ----------------- | -------------------- | ------------------- |
| canvas            | #F8F9FB              | #101114             |
| surface           | #FFFFFF              | #17191E             |
| elevated          | #F0F2F6              | #20232A             |
| text              | #171923              | #F1F2F5             |
| muted             | #555D6B              | #ADB3C0             |
| border            | #DEE2E9              | #30343D             |
| accent (Logos)    | #4946C5              | #A9A7FF             |
| accent-on (Logos) | #FFFFFF              | #15132B             |
| success           | #166534              | #86EFAC             |
| danger            | #B91C1C              | #FCA5A5             |

مقادیر اولیه‌اند و با contrast audit اصلاح شوند. accent و رنگ موفقیت/هشدار معنای مستقل داشته باشند. کامپوننت‌ها از CSS custom properties و توکن‌های semantic استفاده کنند؛ رنگ خام محدود به نمودار یا illustration مستند باشد.

- spacing scale: 4/8/12/16/24/32/48/64px. radius کنترل ۸–۱۰px و پنل ۱۰–۱۴px. سایه ظریف، border و فضای سفید به‌جای card nesting غیرضروری.
- عرض قاب دسکتاپ حدود ۱۴۴۰px، سایدبار راست ۲۴۰–۲۶۰px، عرض خواندن درس حدود ۶۸۰–۷۶۰px. hierarchy تیتر، متن، caption و CTA کاملاً متمایز.
- فونت Vazirmatn Variable محلی، وزن‌های ۴۰۰/۵۰۰/۶۰۰/۷۰۰، متن درس ۱۶–۱۸px با line-height حدود ۱٫۸–۲، UI ۱۴–۱۵px، عنوان ۲۴–۴۰px. حروف فارسی letter-spacing نداشته باشند. فایل مجوز فونت همراه پروژه؛ بدون CDN ضروری.
- `lang="fa" dir="rtl"` در ریشه؛ `bdi` و `dir="ltr" lang="en"` برای اصطلاح، DOI، کد و URL؛ CSS logical properties، فلش‌های جهت‌دار سازگار با RTL. اعداد نمایشی با `Intl.NumberFormat('fa-IR')`؛ شناسه و DOI بدون تبدیل.
- light/dark/system با اعمال پیش از paint و بدون flash محسوس؛ رنگ‌ها در هر دو تم مستقل audit شوند. کنترل تم با کیبورد قابل استفاده.
- حرکت ۱۲۰–۲۲۰ms با transform/opacity و CSS؛ احترام به `prefers-reduced-motion`؛ بدون انیمیشن اجباری طولانی، سه‌بعدی یا parallax. View Transitions تنها progressive enhancement، نه پیش‌نیاز ناوبری؛ در صورت ناسازگاری PWA یا focus حذف شود.
- responsive از ۳۲۰px؛ هدف touch target حداقل ۴۴×۴۴px برای کنترل‌های اصلی. جلوگیری از overflow متن؛ جدول فقط در ظرف مناسب افقی اسکرول شود. قابلیت zoom 200%، focus واضح، صفحه‌خوان، skip link، aria-live و عدم اتکا صرف به رنگ یا hover.

### 9.3 Component library

| Group      | Reusable components                                                                                       |
| ---------- | --------------------------------------------------------------------------------------------------------- |
| Shell      | AppShell, Sidebar, MobileNav, AcademySwitcher, Breadcrumb, PageHeader                                     |
| Primitives | Button, Input, Select, Tabs, Badge, Dialog, Toast, Disclosure, Tooltip, Empty/ErrorState                  |
| Editorial  | Prose, ConceptCard, Definition, Example, Citation, ComparisonTable, TableOfContents                       |
| Learning   | Flashcard, RatingControls, Question, OptionGroup, FreeResponse, Feedback, ScenarioStepper, SessionSummary |
| Discovery  | SearchDialog, SearchResults, FilterBar, CategoryList, LearningPath                                        |
| Progress   | SkillBreakdown, ReviewHistory, ProgressBar, SimpleChart, MistakeList, NoteEditor                          |
| Offline    | DownloadStatus, UpdateNotice, StorageError, BackupPreview                                                 |

نام‌ها مرجع‌اند نه الزام به ساخت فایل برای هر نام. HTML بومی و Astro برای بخش استاتیک، Preact فقط جایی که state و تعامل واقعی لازم است. Dialog با focus trap، Escape و focus restoration. گالری داخلی شامل stateهای default/hover/focus/disabled/loading/empty/error، متن طولانی فارسی و LTR، هر دو تم و نمونه accent هر آکادمی باشد.

### 9.4 Signature screens & visual acceptance

1. Academy hub: معرفی کوتاه و انتخاب/ادامه، بدون hero تبلیغاتی بزرگ.
2. Today: یک CTA غالب، برنامه تمرین واقعی، ادامه مسیر و وضعیت مرور؛ بدون dashboard پر از KPI.
3. Concept: مطالعه editorial، عنوان فارسی و اصطلاح انگلیسی، مثال، کاربرد، disclosure مطالعه عمیق، TOC و اقدام تمرین.
4. Review: محیط آرام، سؤال مرکزی، reveal و رتبه‌دهی واضح، میانبر، خروج و resume.
5. Practice: تمایز روشن سؤال، ورودی، بازخورد و مراحل؛ امکان پاسخ شفاهی با خودارزیابی بدون نیاز به microphone.
6. Library/Search: فهرست سریع، filter و نتیجه خوانا؛ جست‌وجو بدون context switch غیرضروری.
7. Progress: نمودار ساده با متن جایگزین، حجم نمونه و تفکیک سنجه‌ها؛ صفر واقعی به‌جای داده نمایشی.

قبل از توسعه انبوه، Today، Concept، Review و Practice را با محتوای فارسی واقعی برای آکادمی عمومی Logos در هر دو تم طراحی و اجرا کنید. در ۳۲۰، ۳۹۰، ۷۶۸، ۱۰۲۴ و ۱۴۴۰px runtime inspection انجام شود. screenshotهای واقعی به همراه چک‌لیست فارسی، خوانایی، hierarchy، overflow و consistency بررسی شوند. screenshot اثبات عملکرد تعامل نیست؛ تست مرورگر جداگانه لازم است. اگر ابزار مرورگر در محیط در دسترس نبود، بررسی بصری را blocked/unexecuted ثبت کنید، نه passed.

## 10. Persistence, privacy & offline

### 10.1 Local data ownership

| Store             | Key / essential fields                                             |
| ----------------- | ------------------------------------------------------------------ |
| preferences       | academyId یا global scope، theme، daily budget، new-card limit     |
| reviewStates      | academyId + cardId، serialized FSRS state، dueAt                   |
| reviewEvents      | unique eventId، academyId، cardId، rating، timestamp               |
| attempts          | attemptId، academyId، exerciseId، response/result، mode، timestamp |
| sessions          | sessionId، academyId، ordered items، cursor، status                |
| bookmarks         | academyId + contentId                                              |
| notes/reflections | id، academyId، contentId اختیاری، text، created/updatedAt          |
| challenges        | academyId + challengeId، status، reflection                        |

نام دقیق storeها در پیاده‌سازی تعیین شود. namespace اپلیکیشن و academyId برای همه داده‌های شخصی؛ IndexedDB بر اساس origin است، نه مسیر URL. جداسازی منطقی مانع خواندن داده توسط کد دیگر همان origin نیست و ادعای sandbox امنیتی نشود. هیچ داده شخصی در build، Git، log عمومی یا query string ذخیره نشود. analytics و telemetry خارجی در v1 وجود ندارد.

- schema versioned با migration تست‌شده؛ تغییر slug یا عنوان باعث گم‌شدن progress نشود. محتوای حذف‌شده با orphan history قابل بازیابی/نمایش باشد؛ داده ناشناس خودکار پاک نشود.
- تراکنش برای تغییرات چند store، جلوگیری از double-write؛ برای همزمانی tabها refresh/invalidations مشخص یا محدودیت صریح جلسه همزمان با پیام مناسب. quota و unavailable storage با پیام قابل اقدام؛ هیچ نمایش موفقیت پیش از commit.
- بکاپ شامل `formatVersion`, `appId`, `exportedAt`, `scope`, `academies`, داده شخصی و شمارش. فایل ورودی untrusted؛ محدودیت حجم معقول و مستند، اعتبارسنجی پیش از تغییر، عدم اجرای HTML/JS، rejection برای نسخه ناسازگار، id تکراری یا namespace نامعتبر. اطلاعات آکادمی ناشناخته با پیام واضح و بدون حذف silent.
- بکاپ‌ها می‌توانند حاوی یادداشت شخصی باشند؛ هشدار نگهداری خصوصی. ذخیره مرورگر تضمین دائمی نیست؛ در صورت پشتیبانی مرورگر می‌توان درخواست persistent storage داد، بدون وعده پذیرش.
- reset محدوده با تأیید و امکان export قبل از حذف؛ cache آفلاین از اطلاعات شخصی جدا.

### 10.2 Offline contract

- PWA manifest با name/icons/start_url/scope مطابق base path؛ نصب در مرورگرهای پشتیبان، بدون وعده نصب یکسان روی همه دستگاه‌ها.
- Service worker فقط در scope پروژه، نه کل دامنه GitHub Pages. cache names namespace و release-version داشته باشند. هیچ cache از سایت دیگر حذف نشود.
- precache کوچک شامل shell، CSS، فونت، آیکن، کد ضروری؛ محتوای آکادمی‌ها به‌صورت دانلود اختیاری و جداگانه. برای هر release یک manifest فایل‌های موردنیاز شامل HTML route، JS/CSS، data chunks، fonts/assets و فایل‌های جست‌وجوی آفلاین فراهم شود. حجم و وضعیت دانلود نمایش داده شود.
- دانلود ناقص یا quota error نباید وضعیت «آفلاین آماده» نشان دهد؛ manifest کامل verify شود. نسخه قبلی آماده تا تکمیل نسخه جدید حفظ شود یا عدم آمادگی به‌صورت صریح گزارش شود. cleanup پس از موفقیت یا اقدام صریح کاربر.
- مسیرهای cache شده با refresh آفلاین باز شوند؛ تمرین، FSRS، note و progress بدون اینترنت کار کنند. صفحه‌ای که هنوز دانلود نشده با fallback فارسی و بازگشت به بخش قابل دسترس پاسخ داده شود. search offline محدود به index دانلودشده/کاتالوگ محلی با برچسب روشن.
- به‌روزرسانی با notice؛ refresh اجباری وسط جلسه ممنوع. قبل از فعال‌سازی نسخه جدید، وضعیت جلسه و داده پایدار ذخیره شود. حذف cache محتوایی نباید IndexedDB را حذف کند.
- اولین دسترسی آنلاین لازم است. لینک DOI و منبع خارجی آفلاین تضمین نمی‌شود. build pipeline فقط artifact استاتیک تولید می‌کند؛ runtime هیچ endpoint بیرونی ضروری ندارد.

## 11. Performance, accessibility & security

| Metric                      | Proposed release target                            | Verification                                                                |
| --------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------- |
| Lighthouse Performance      | ≥95 برای صفحات Today/Concept نمونه، mobile profile | production build، محیط ثبت‌شده، median سه اجرا                              |
| LCP                         | ≤2.5s هدف Core Web Vitals                          | lab گزارش شود؛ field percentile فقط با داده واقعی                           |
| INP                         | ≤200ms هدف field                                   | تعامل browser و proxy lab ثبت شود؛ بدون داده field ادعای پاس INP نشود       |
| CLS                         | ≤0.1                                               | Lighthouse / browser                                                        |
| Initial JS on content page  | ≤40KB gzip first-load JS attributable to page      | خروجی build و اندازه‌گیری bundle؛ lazy search جدا گزارش شود                 |
| Accessibility               | WCAG 2.2 AA هدف                                    | axe + keyboard + contrast + manual RTL/screen-reader checks where available |
| External runtime dependency | 0 required                                         | network isolation و مشاهده requestها                                        |

این‌ها اهداف مهندسی هستند، نه نتیجه بنچمارک. اگر هدفی با عملکرد ضروری تضاد دارد، ابتدا علت، اندازه‌گیری و گزینه‌ها گزارش شوند؛ تغییر معیار بدون تأیید مالک ممنوع. صفحه محتوا نباید تمام JSON آکادمی‌ها را hydrate کند؛ داده‌ها بر اساس route/feature split شوند. از فونت محلی subset مناسب، SVG و lazy load استفاده شود. درخواست‌های prefetch بی‌هدف و download کل کتابخانه در اولین بازدید ممنوع.

امنیت: محتوای Markdown و backup ورودی داده نامطمئن؛ sanitize یا منع HTML خام، اعتبارسنجی URL و عدم اجرای string به‌عنوان کد. داده شخصی و secret وارد repo، fixture، log یا screenshot نشود. CI با حداقل permissions، actionها از منبع معتبر و pin مناسب، هیچ secret ضروری برای build عمومی. وابستگی‌ها با lockfile و بررسی سازگاری. static بودن به‌خودی‌خود امنیت کامل ایجاد نمی‌کند.

## 12. Demo content & reuse proof

هدف نسخه اول تولید محتوا به‌اندازه‌ای است که همه مسیرها و انواع تمرین با داده واقعی و قابل بررسی امتحان شوند؛ نه آرشیو بزرگ.

| Content                               | Logos demo |
| ------------------------------------- | ---------: |
| Categories                            |          3 |
| Concepts                              |         12 |
| Flashcards                            |         36 |
| Exercises (excluding cards/scenarios) |         16 |
| Multi-step scenarios                  |          3 |
| Learning paths                        |          2 |
| Evidence entries                      |          4 |
| Comparisons                           |          2 |
| Playbook entries                      |          4 |
| Real-world challenges                 |          3 |
| Holdout assessment items              |          6 |

خروجی عمومی نسخه ۱ اکنون Logos و Midas را دارد؛ آکادمی‌های دیگر جدول بالا در این سند به‌عنوان مسیر آینده باقی می‌مانند و منتشر نمی‌شوند. Midas از حداقل‌های جدول بالا فراتر می‌رود (۱۲ دسته، ۵۰۰ مفهوم، ۱٬۵۲۴ کارت، ۲۸۰ تمرین عادی و ۶۰ آیتم holdout، شامل ۱۲ پاسخ آزاد با rubric). شمارش‌های جدول بالا حداقل پیشنهادی v1 و موارد یکتا هستند. تمرین‌ها در مجموع همه rendererها و stateها را پوشش دهند. نمونه Logos: ساختار استدلال، بار اثبات، مرد پوشالی، علیت، مثال نقض. منابع واقعی بازبینی شوند؛ اعداد ساختگی فقط با برچسب مثال فرضی. هیچ محتوای placeholder در صفحات منتشرشده.

### Reuse acceptance

- اثبات reuse فعلی: آکادمی synthetic با نام `beta` در تست‌های Vitest storage/backup ساخته می‌شود و جداسازی review، note، preference و کلیدهای backup را بدون تغییر کد موتور بررسی می‌کند؛ `scripts/verify-public-build.mjs` نیز یک manifest برای هر آکادمی عمومی (Logos و Midas)، نبود مسیرهای QA/design و ماندن لینک‌ها در base را تأیید می‌کند.
- آزمون isolation: فعالیت Logos نباید داده یا موعد مرور آکادمی دوم را تغییر دهد؛ تغییر هویت بصری آکادمی دوم نباید تم Logos را به‌جز تنظیم سراسری light/dark/system تغییر دهد.
- هر fixture سوم/QA فقط در تست یا build صریح QA می‌ماند و هرگز وارد خروجی عمومی نمی‌شود. نسخه عمومی دو آکادمی مصوب دارد: Logos و Midas. `academies/qa-fixture/` یک آکادمی سوم ساختگی است که مسیر Today، کتابخانه، تمرین و علمکردن feature flag را در build آزمون بررسی می‌کند و بازرسی خروجی عمومی نبود آن را در مسیرها، داده، کاتالوگ و manifest تأیید می‌کند.

## 13. Testing & acceptance criteria

هر معیار با evidence واقعی پیوند بخورد. آزمون‌ها از رفتار قابل مشاهده حمایت کنند؛ نه صرفاً import شدن ماژول. failure path متناسب با ریسک اجباری است.

| ID  | Observable acceptance                                                                                             | Required proof                                                                                                       |
| --- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| A1  | یک آکادمی عمومی کامل روی موتوری که افزودن آکادمی دوم فقط با config/محتوا ممکن است؛ flagهای واقعی و مسیرهای static | content/build validation + base-path deep-link tests + registry/integration isolation tests                          |
| A2  | UI ممتاز فارسی، RTL بومی، دو تم، موبایل و دسکتاپ، کنترل‌های قابل دسترس و stateهای کامل                            | screenshot audit واقعی + keyboard/interaction + axe/contrast checks                                                  |
| A3  | همه journeyهای Today→Learn→Review→Practice→Progress با داده واقعی؛ FSRS، resume، feedback و تفکیک سنجه‌ها         | deterministic unit tests + end-to-end sessions, wrong-answer/empty/double-click tests                                |
| A4  | محتوای demo کامل، منابع بازبینی‌شده، هیچ ارجاع شکسته یا schema نامعتبر                                            | inventory report + source/editorial audit + negative content-validation fixtures                                     |
| A5  | داده آکادمی‌ها جدا، refresh و migration امن، backup/restore صحیح؛ import خراب/شکست ذخیره داده موجود را تغییر ندهد | storage and transaction tests + synthetic cross-academy isolation tests + invalid/unsupported backup/rollback checks |
| A6  | static build بدون backend؛ آفلاین پس از دانلود کامل، جست‌وجو و تمرین آفلاین و update امن                          | production build at non-root base + offline browser tests including failed download and update during session        |
| A7  | کیفیت و آمادگی GitHub Pages طبق بودجه و مستندات؛ دستورهای واقعی build/check/test و ساخت آکادمی مستند              | executed quality gates + bundle/Lighthouse evidence + workflow/config inspection + README reproduction               |

### Minimum test coverage by risk

- Unit: FSRS adapter با clock ثابت، ترتیب و محدودیت صف، rating duplicate، محاسبه progress، صحیح/غلط و shuffle، validation config/content/backup، migration.
- Integration: IndexedDB transaction/rollback، import export round-trip، scope isolation، روابط محتوا، feature flags و catalog فارسی.
- E2E: شروع کاربر جدید، انتخاب آکادمی، یادگیری، مرور، تمرین آزاد و سناریو، resume، جست‌وجو با حروف عربی/فارسی، theme، reset/import، direct deep-link، آفلاین و update. test منفی برای duplicate، import خراب و دانلود ناقص.
- Visual: پنج عرض و دو تم، Academy switch، متن فارسی طولانی، focus، خطا و empty. نتیجه accessibility خودکار جایگزین بازبینی دستی نیست.
- CI: کشف/تعریف دستورهای واقعی از manifest و README؛ install با frozen lockfile، type/check، content validation، unit و build، browser/accessibility/performance متناسب با lane. تست‌ها برای سبزشدن ضعیف یا skip نشوند.

## 14. Agent execution plan (DSH Workflow)

یک پروژه cross-cutting با نقاط پرریسک در persistence، import/reset، CI و offline update است. `docs/ATHENA-SCOPE.md` مرجع scope؛ `AGENTS.md` و policyهای واقعی repo مرجع اجرای workflow. تصمیم باز مؤثر بر داده، امنیت یا architecture ابتدا با spec روشن شود؛ در غیر این صورت build با staged verify و review. یک primary writer، کار موازی فقط برای تحقیق مستقل، batch محتوایی جدا یا review تازه‌context.

| Slice                         | Deliverable                                                     | Gate before next slice                                            |
| ----------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------- |
| 0 — Discovery                 | بررسی repository، وابستگی و مسیرها؛ برنامه کوتاه با معیار اثبات | تصمیم‌ها و blockerها روشن؛ stack سازگار                           |
| 1 — Design foundation         | Astro shell، tokens، RTL، دو تم، گالری و چهار صفحه واقعی        | visual/keyboard review و responsive evidence                      |
| 2 — Content foundation        | registry/config، collections، route، schema، search و یک نمونه  | build at base path، negative schema test، theme/data مستقل        |
| 3 — Learning & storage        | FSRS، session، review، progress و backup                        | unit + E2E + invalid import/rollback                              |
| 4 — Practice engine           | rendererها، سناریو، path، evidence، playbook، challenge         | نمونه همه نوع تمرین و feedback، resume و accessibility            |
| 5 — Demo content & reuse      | محتوای کامل یک آکادمی، scaffold و اثبات reuse در سطح موتور      | editorial/content audit + registry/reuse proof                    |
| 6 — Offline & release quality | PWA، per-academy download، update، CI، docs                     | offline negative paths، Lighthouse، accessibility، complete build |
| 7 — Review                    | بررسی diff و معیارهای A1–A7                                     | review مستقل تازه‌context در صورت دسترسی، repair و reverify       |

ترتیب می‌تواند با کشف وابستگی‌های واقعی اصلاح شود؛ هیچ مرحله‌ای صرفاً با plan یا mock تحویل نشود. ایجنت‌ها محتوای واقعی را پس از تثبیت قراردادها تولید کنند. هیچ بازنویسی گسترده یا abstraction فرضی برای محصولات آینده قبل از اثبات نیاز. برای بخش پرریسک review مستقل در صورت دسترسی لازم است؛ در غیر این صورت unexecuted گزارش شود. repair حداکثر دو دور مطابق policy. در صورت blocker یا نیاز به تصمیم مالک، توقف و گزارش؛ عدم دورزدن permission یا کاهش معیار.

### Reporting contract

برای هر check: exact command، working directory، exit code یا blocker، relevant output، و معیار مرتبط. وضعیت‌ها: `passed`, `failed`, `blocked`, `unproven`, `unexecuted`. هیچ اسکرین‌شات به‌تنهایی اثبات تعامل یا accessibility کامل نیست. گزارش نهایی شامل تغییرات، inventory واقعی محتوا، شواهد A1–A7، review، محدودیت‌ها و اقدام مالک باشد.

## 15. Documentation & Definition of Done

README: پیش‌نیاز، دستور نصب، اجرای local، build/preview/test، ساخت آکادمی، مسیر config/content و محدودیت ذخیره/آفلاین. راهنمای تولید محتوا: مثال معتبر هر entity، ID strategy، editorial workflow و validation errors. معماری: قرارداد config و route، data ownership، migration و cache lifecycle. تغییر قرارداد در سند مالک آن منعکس شود؛ source of truth تکراری نسازید.

قالب نسخه ۱ زمانی تمام است که:

- آکادمی عمومی Logos با هویت و محتوای واقعی، همه journeyهای هسته و featureهای مصوب را اجرا کند؛ هیچ dead button، placeholder یا آمار ساختگی وجود نداشته باشد.
- اضافه کردن آکادمی سوم صرفاً با config/content/assets در آزمون اثبات شده باشد.
- A1–A7 با شواهد واقعی پاس شوند؛ هر معیار با وضعیت دیگر به معنی release-ready نبودن است، مگر مالک صریحاً تصمیم و ریسک را ثبت کند.
- visual audit فارسی و هر دو تم انجام شده، باگ‌های مهم حل شده و diff بازبینی شده باشد.
- build استاتیک و artifact آماده GitHub Pages موجود باشد؛ دستورهای واقعی مستند و قابل تکرار باشند. آماده انتشار با انتشار واقعی یکی نیست.
- هیچ commit، push، PR، merge، deploy یا release بدون درخواست صریح مالک انجام نشود.

## 16. Known assumptions & open decisions

- نام Athena، دو آکادمی عمومی Logos و Midas (روی موتور چندآکادمی)، حالت یک سایت یکپارچه، حداقل محتوای demo، اعداد budget و tokenها تصمیم این scope هستند. این تصمیم‌ها برای کاهش پیچیدگی و اثبات reuse انتخاب شده‌اند.
- انتشار مستقل هر آکادمی، monorepo و محتوای کامل ۵۲۰+ مفهوم Logos خارج از v1 قالب هستند. در صورت نیاز به سایت‌های واقعاً مستقل، قبل از توسعه pipeline جدا، تصمیم معماری بازبینی شود.
- نسخه‌های dependencyها pin شده‌اند و build/test فعلی سازگاری Astro/PWA/Pagefind را تأیید می‌کنند؛ رفتار cache/storage در مرورگرهای غیر Chromium هنوز کامل تست نشده است. هنگام تغییر نسخه، با مستندات رسمی و تست تأیید شود.
- داده محلی تضمین ماندگاری ندارد و بین دستگاه‌ها sync نمی‌شود؛ بکاپ ضروری است. پاسخ آزاد و موفقیت چالش واقعی خودارزیابی‌اند. هیچ تضمین نتیجه آموزشی، درآمدی یا مناظره وجود ندارد.

## 17. Reference material for implementation

این لینک‌ها نقطه شروع بررسی رسمی هستند؛ نسخه و API هنگام اجرا دوباره بررسی شوند. مبانی آموزشی از scope قبلی Logos به هسته عمومی منتقل شده‌اند.

- Astro documentation: https://docs.astro.build/
- Astro content collections: https://docs.astro.build/en/guides/content-collections/
- Astro Preact integration: https://docs.astro.build/en/guides/integrations-guide/preact/
- GitHub Pages with Astro: https://docs.astro.build/en/guides/deploy/github/
- Tailwind CSS: https://tailwindcss.com/docs
- Pagefind: https://pagefind.app/docs/
- ts-fsrs: https://github.com/open-spaced-repetition/ts-fsrs
- Dexie: https://dexie.org/docs/
- Vite PWA: https://vite-pwa-org.netlify.app/
- Workbox: https://developer.chrome.com/docs/workbox/
- Playwright: https://playwright.dev/docs/intro
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- Web Vitals: https://web.dev/articles/vitals
- Dunlosky et al. (2013), Improving Students’ Learning With Effective Learning Techniques: https://doi.org/10.1177/1529100612453266
- Agarwal et al. (2021), Retrieval Practice Consistently Benefits Student Learning: https://doi.org/10.1007/s10648-021-09595-9
- Abrami et al. (2015), Strategies for Teaching Students to Think Critically: https://doi.org/10.3102/0034654314551063
- Pan & Rickard (2018), Transfer of test-enhanced learning: https://doi.org/10.1037/bul0000151

---

End of ATHENA Scope v1.0
