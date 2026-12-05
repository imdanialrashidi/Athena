# MIDAS — Curriculum & Editorial Production Specification

**Version:** 1.0 | **Date:** 2026-12-05 | **Platform:** Athena | **Implementation:** DeepSeek Harness (DSH)

**Mission:** Teach a technology-oriented independent builder to identify valuable customer problems, win appropriate business, deliver profitably, stabilize cash flow and eventually build scalable assets. The learner-facing content is original, natural Persian with canonical English terms. This document fixes the curriculum, priorities and evidence standards; the agent writes and integrates the learning materials, rather than inventing the curriculum again.

## 1. Product boundary and context

MIDAS is a practical business academy, not an MBA glossary, investment recommendation service, live outreach tool or financial dashboard. Use Athena's existing content contracts, design system, review engine, storage and static deployment. Inspect the actual repository; the previous scope files are design references, not proof of implementation. Enable or create MIDAS through the existing academy mechanism if necessary, with minimal registration/configuration edits. Logos and its stable identifiers, data and behavior must remain intact. Other academies are out of scope. Do not redesign the engine, add dependencies or connect external services. If a required content type cannot be represented without material architecture changes, stop and identify the gap; never silently drop it.

Design context: independent software/service businesses, B2B sales to small and medium businesses, project fees, paid pilots, recurring support, landing pages, lead capture, follow-up, and measurable improvements. Begin with cash-generating services, then repeatable processes, recurring revenue, and product assets. Use realistic examples in inflationary and constrained-tool environments, including Iranian SME contexts, with explicitly fictional values. Never expose the owner's private profile, client records, actual financial details or private business documents. This is general educational material; no promises of income, investment returns, universal conversion rates, or definitive legal/tax advice. For jurisdiction-specific laws, platform policies and current data, require verified current primary sources with jurisdiction/date, or omit the specific assertion. Do not imply foreign legal guidance applies to Iran. Distinguish IRR from toman and label units in every financial example.

## 2. Research synthesis and instructional decisions

Research consulted for this brief includes journal metadata/abstracts, accessible paper text, official program descriptions, open textbooks and institutional guidance. Sources below have been located in web research; this is not a full systematic review and does not establish claim-level verification for all 500 lessons. Some publisher full-text pages were inaccessible. The agent must not represent inaccessible full text as read. Use the source IDs and notes below, verify material claims as needed, and avoid unsupported quantitative claims. Textbook models and business heuristics are not causal evidence.

| Finding / source                                                                                                                  | Implication for MIDAS                                                                                               | Limitation                                                                                        |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| R01/R02: adaptive selling and selling knowledge are associated with sales performance                                             | Train industry understanding, needs diagnosis, adapting questions and proposals; do not memorize magic scripts      | Meta-analytic associations, context moderators; not a guarantee of higher sales                   |
| R03/R04: first offers can anchor negotiation; ambitious anchors can also harm agreement or relationships                          | Teach BATNA, reservation values, information asymmetry, multiple issues, and the option not to make the first offer | Negotiation outcomes vary by context; do not teach extreme anchors as universally optimal         |
| R05: randomized entrepreneurship research and replication find changes in idea termination and focused pivots                     | Make hypotheses, evidence thresholds, stop rules and small experiments mandatory                                    | Training studied in specific cohorts; no promise of profit or universal startup success           |
| R06: financial education meta-analysis of 76 randomized experiments reports positive effects on knowledge and downstream behavior | Pair financial literacy with actual cash-flow worksheets, decisions and feedback                                    | Average effects differ; no evidence that MIDAS itself yields wealth                               |
| R07: retrieval and spaced practice review                                                                                         | Require closed-book recall, feedback and scheduled review; pair with varied applications                            | Remembering concepts is not equivalent to being able to sell or manage a business                 |
| R08: customer discovery is a core experiential practice in NSF I-Corps                                                            | Interview real consenting prospects and revise assumptions, rather than building first                              | Program description is a practice model, not proof that its outcomes transfer to all businesses   |
| R19/R20: generative AI field research and risk guidance                                                                           | Measure time, quality, human review cost and privacy risk before scaling automation                                 | Productivity results are task- and worker-dependent; frameworks are guidance, not efficacy trials |

### Research pack (source IDs for the manifest)

Use these as starting references, not as a substitute for inspecting the relevant chapter or abstract and matching the claim. The following links were identified via research for this document; R01 and R05 replication article text were opened and inspected. Other items were located via returned source descriptions/abstracts; exact access and edition must be checked when used. If a source cannot be retrieved with permitted tools, report it as blocked; write only claims supported by available evidence, label unverified items, and avoid fabricated citations. Do not republish textbook wording, paid book passages or proprietary scripts. Paraphrase independently. Vendor sources are suitable for definitions of their own tools and conventions, not universal business evidence.

- **R01** Verbeke, Dietz & Verwaal (2011), Drivers of sales performance: a contemporary meta-analysis. https://doi.org/10.1007/s11747-010-0211-8 — knowledge and adaptive behavior, with moderators; associations not guaranteed causal effects.
- **R02** Franke & Park (2006), Salesperson Adaptive Selling Behavior and Customer Orientation: A Meta-Analysis. https://doi.org/10.1509/jmkr.43.4.693 — sales adaptation and customer orientation; consult outcome-specific findings.
- **R03** Galinsky & Mussweiler (2001), First offers as anchors. https://pubmed.ncbi.nlm.nih.gov/11642352/ — experiments on first offers and counteracting anchors through alternative/target information.
- **R04** The power and peril of first offers in negotiations (2025), meta-analytic and experimental synthesis. https://www.sciencedirect.com/science/article/pii/S0749597825000603 — benefits and costs, complexity moderation; publisher full text not accessible in initial review, so do not cite uninspected effect estimates.
- **R05** Camuffo et al. (2020), A Scientific Approach to Entrepreneurial Decision Making, https://doi.org/10.1287/mnsc.2018.3249 ; replication and extension (2024), https://doi.org/10.1002/smj.3580 — experiment-driven decisions and termination/focused pivots; replication across four RCTs.
- **R06** Kaiser, Lusardi, Menkhoff & Urban (2022), Financial Education Affects Financial Knowledge and Downstream Behaviors. https://www.kielinstitut.de/publications/financial-education-affects-financial-knowledge-and-downstream-behaviors-17429 — meta-analysis; source abstract/metadata, inspect actual article before detailed effects.
- **R07** Carpenter, Pan & Butler (2022), The science of effective learning with spacing and retrieval practice. https://doi.org/10.1038/s44159-022-00089-1 — review; retrieval, spacing, retention and transfer.
- **R08** NSF I-Corps, About I-Corps. https://www.nsf.gov/funding/initiatives/i-corps/about-i-corps — experiential customer discovery.
- **R09** OpenStax, Principles of Marketing, preface and chapters 5, 6, 12–16. https://openstax.org/books/principles-marketing/pages/preface ; personal selling steps https://openstax.org/books/principles-marketing/pages/15-3-steps-in-the-personal-selling-process ; positioning https://openstax.org/books/principles-marketing/pages/5-6-product-positioning — canonical textbook baseline.
- **R10** OpenStax, Entrepreneurship, business model https://openstax.org/books/entrepreneurship/pages/11-2-designing-the-business-model ; feasibility https://openstax.org/books/entrepreneurship/pages/11-3-conducting-a-feasibility-analysis ; competition https://openstax.org/books/entrepreneurship/pages/5-3-competitive-analysis — model, markets and feasibility.
- **R11** MIT Sloan, Disciplined Entrepreneurship course. https://executive.mit.edu/disciplined-entrepreneurship.html — practical framework and sequencing, not proof of business success.
- **R12** Harvard Program on Negotiation, ZOPA. https://www.pon.harvard.edu/daily/business-negotiations/how-to-find-the-zopa-in-business-negotiations/ — practical BATNA and reservation point framework; source is guidance, not universal law.
- **R13** OpenStax, Principles of Accounting, Volume 2, cost-volume-profit. https://openstax.org/books/principles-managerial-accounting/pages/3-why-it-matters — accounting definitions and calculation models.
- **R14** OpenStax, Principles of Finance 2e, time value of money. https://openstax.org/books/principles-finance-2e/pages/7-2-time-value-of-money-tvm-basics — discounting and compounding. Verify rate/period consistency.
- **R15** US SBA, Plan your business. https://www.sba.gov/counseling/plan-your-business/ — market analysis, costs and business planning; US-specific rules not portable.
- **R16** CFPB, Your Money, Your Goals toolkit. https://www.consumerfinance.gov/consumer-tools/educator-tools/your-money-your-goals/toolkit/ — cash-flow budget and debt worksheets; adapt concepts, not US rules.
- **R17** Investor.gov, Asset Allocation, Diversification and Rebalancing. https://www.investor.gov/additional-resources/general-resources/publications-research/info-sheets/beginners-guide-asset — generic investment education; no local access assumptions, recommendations or return promises.
- **R18** Stripe, SaaS metrics. https://stripe.com/resources/more/essential-saas-metrics — metric definitions; vendor guidance and illustrative heuristics, not universal targets. No assumption of availability in any country.
- **R19** Brynjolfsson, Li & Raymond, Generative AI at Work, NBER working paper 31161 (2023; journal version 2025). https://www.nber.org/papers/w31161 — field evidence from customer support, heterogeneous productivity effects; not proof of autonomous cold outreach effectiveness.
- **R20** NIST, AI Risk Management Framework and GenAI profile (2024). https://www.nist.gov/itl/ai-risk-management-framework — human oversight, evaluation and risks; guidance, not outcome guarantee.
- **R21** Google Search Central SEO Starter Guide. https://developers.google.com/search/docs/fundamentals/seo-starter-guide — search documentation; no ranking guarantee.
- **R22** FTC, Endorsements, Influencers, and Reviews. https://www.ftc.gov/business-guidance/advertising-marketing/endorsements-influencers-reviews — US guidance; ethical examples, not Iranian law.
- **R23** ICO, Direct marketing guidance. https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/direct-marketing-guidance — UK guidance; jurisdiction-specific and may change; verify before any legal claim.

## 3. Fixed inventory and learning architecture

| Domain                                  | Concepts | Core reference IDs                                           |
| --------------------------------------- | -------: | ------------------------------------------------------------ |
| فروش حرفه‌ای و B2B (SAL)                |       60 | R01, R02, R09, R12                                           |
| جذب مشتری و ارتباط اولیه (OUT)          |       55 | R09, R15, R23, R20                                           |
| مذاکره قیمت‌گذاری و قرارداد (NEG)       |       50 | R03, R04, R12, R14                                           |
| طراحی پیشنهاد و جایگاه‌یابی (OFF)       |       45 | R09, R10, R11, R13                                           |
| بازاریابی کپی‌رایتینگ و تبدیل (MKT)     |       45 | R09, R21, R22                                                |
| شناخت بازار و کشف نیاز (RES)            |       40 | R05, R08, R10, R11, R15                                      |
| مدیریت مالی و جریان نقدی کسب‌وکار (FIN) |       40 | R13, R14, R15                                                |
| عملیات تحویل و سیستم‌سازی (OPS)         |       35 | R10, R15, R20 (supplement with inspected operations sources) |
| استراتژی و مدل کسب‌وکار (STR)           |       35 | R05, R10, R11, R15                                           |
| محصول استارتاپ و SaaS (PRD)             |       35 | R05, R08, R10, R18                                           |
| مدیریت پول و ثروت شخصی (WEA)            |       30 | R06, R14, R16, R17                                           |
| هوش مصنوعی و اتوماسیون کسب‌وکار (AUT)   |       30 | R19, R20, R23                                                |
| **Total**                               |  **500** |                                                              |

## 4. Canonical concept manifest — 100 modules, 500 targets

Each row contains exactly five distinct concepts in suggested within-module order. Keys are editorial mapping identifiers, not prescribed runtime IDs. Map `DOMAIN-MM-CC` (e.g. SAL-01-01) to existing or new stable content IDs. Domain order below is inventory order; follow learning paths in §6 for prerequisites. Agent may improve Persian titles and canonical English terminology without changing the underlying targets. If two concepts materially overlap, distinguish their learning objectives explicitly; do not count duplicate pages.

### SAL — فروش حرفه‌ای و B2B (60)

Primary source pack: R01, R02, R09, R12. Supplement only where needed; do not claim these sources support every detailed technique.

| Module | Topic group    | Five concept targets (ordered)                                                                            |
| ------ | -------------- | --------------------------------------------------------------------------------------------------------- |
| SAL-01 | فروش مشاوره‌ای | فروش تراکنشی و رابطه‌ای؛ فروش مشاوره‌ای؛ فروش تطبیقی؛ دانش محصول و صنعت؛ فروش اخلاقی و تناسب مشتری        |
| SAL-02 | چرخه فروش      | مراحل چرخه فروش؛ سرنخ در برابر فرصت؛ معیار خروج از مرحله؛ مدیریت قیف فروش؛ پیش‌بینی فروش وزن‌دار          |
| SAL-03 | آمادگی تماس    | هدف جلسه فروش؛ تحقیق حساب مشتری؛ فرضیه مسئله تجاری؛ آماده‌سازی دستور جلسه؛ شروع حرفه‌ای جلسه              |
| SAL-04 | کشف مسئله      | سؤال باز و بسته؛ پرسش موقعیت؛ پرسش مسئله؛ پرسش پیامد؛ پرسش ارزش راه‌حل                                    |
| SAL-05 | شنیدن و تشخیص  | شنیدن فعال؛ بازتاب و خلاصه‌سازی؛ تفکیک نیاز و خواسته؛ علت ریشه‌ای مسئله مشتری؛ تشخیص هزینه وضع موجود      |
| SAL-06 | صلاحیت‌سنجی    | بودجه و توان پرداخت؛ اختیار تصمیم‌گیری؛ ضرورت و زمان‌بندی؛ فرایند خرید سازمانی؛ رد محترمانه فرصت نامناسب  |
| SAL-07 | ذی‌نفعان       | خریدار اقتصادی؛ کاربر نهایی؛ حامی داخلی؛ مخالف داخلی؛ نقشه ذی‌نفعان خرید                                  |
| SAL-08 | ارائه و دمو    | ارائه مبتنی بر مسئله؛ ترجمه ویژگی به منفعت؛ دموی سناریومحور؛ اثبات ارزش با داده؛ مدیریت محدودیت‌های دمو   |
| SAL-09 | اعتراضات       | تشخیص اعتراض واقعی؛ اعتراض قیمت در برابر بودجه؛ اعتراض اعتماد؛ اعتراض زمان و اولویت؛ اعتراض نیاز به مشورت |
| SAL-10 | بستن معامله    | تشخیص آمادگی خرید؛ درخواست گام بعدی؛ برنامه اقدام مشترک؛ تأیید مکتوب توافق؛ مدیریت فرصت ازدست‌رفته        |
| SAL-11 | حفظ مشتری      | تحویل فروش به اجرا؛ جلسه مرور ارزش؛ فروش مکمل متناسب؛ تمدید مبتنی بر نتیجه؛ درخواست معرفی مشتری           |
| SAL-12 | تحلیل عملکرد   | نرخ تبدیل مرحله‌ای؛ نرخ برد و باخت؛ طول چرخه فروش؛ ارزش متوسط معامله؛ مرور مکالمه و مربیگری فروش          |

### OUT — جذب مشتری و ارتباط اولیه (55)

Primary source pack: R09, R15, R23, R20. Supplement only where needed; do not claim these sources support every detailed technique.

| Module | Topic group        | Five concept targets (ordered)                                                                                          |
| ------ | ------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| OUT-01 | استراتژی جذب       | کانال ورودی و خروجی؛ انتخاب کانال متناسب؛ قیف جذب خدمات؛ اولویت‌بندی حساب‌ها؛ تعیین ظرفیت پیگیری                        |
| OUT-02 | فهرست مشتریان      | منابع عمومی کسب‌وکار؛ اعتبارسنجی هویت شرکت؛ نقش شغلی مخاطب؛ کیفیت داده سرنخ؛ حذف رکوردهای تکراری                        |
| OUT-03 | تحقیق پیش از تماس  | نشانه نیاز در وب‌سایت؛ تحلیل مسیر تماس؛ فرضیه اصطکاک تبدیل؛ سیگنال زمانی خرید؛ تمایز مشاهده و استنباط                   |
| OUT-04 | شخصی‌سازی          | ارتباط موضوعی پیام؛ شخصی‌سازی مبتنی بر شواهد؛ افتتاحیه کوتاه؛ ارزش پیشنهادی مختص مخاطب؛ دعوت به اقدام کم‌اصطکاک         |
| OUT-05 | پیام نخست          | پیام سرد محترمانه؛ موضوع ایمیل؛ ساختار پیام کوتاه؛ مقایسه دو نسخه پیام؛ بازبینی انسانی پیش از ارسال                     |
| OUT-06 | پیگیری             | توالی پیگیری محدود؛ زمان‌بندی متناسب با کانال؛ ارزش تازه در پیگیری؛ ثبت عدم علاقه؛ توقف پس از مخالفت                    |
| OUT-07 | مکالمه اولیه       | پاسخ به علاقه؛ پاسخ به درخواست اطلاعات؛ پاسخ به عدم نیاز؛ دعوت به جلسه کوتاه؛ تأیید و یادآوری جلسه                      |
| OUT-08 | کانال‌های رابطه‌ای | شبکه معرفی؛ همکاری با کسب‌وکار مکمل؛ ارتباط در رویداد حرفه‌ای؛ محتوای ورودی مسئله‌محور؛ بازفعال‌سازی مشتری قبلی با مجوز |
| OUT-09 | سنجش جذب           | نرخ تحویل پیام؛ نرخ پاسخ مثبت؛ نرخ رزرو جلسه؛ نرخ حضور جلسه؛ هزینه هر جلسه واجد شرایط                                   |
| OUT-10 | آزمایش جذب         | طراحی فرضیه پیام؛ انتخاب متغیر واحد؛ گروه مقایسه پیام؛ نویز نمونه کوچک؛ معیار توقف آزمایش جذب                           |
| OUT-11 | حریم و اعتبار      | حداقل‌سازی اطلاعات تماس؛ مبنای مجاز ارتباط؛ سیاست کانال و نرخ ارسال؛ فهرست عدم تماس؛ ریسک اعتبار فرستنده                |

### NEG — مذاکره قیمت‌گذاری و قرارداد (50)

Primary source pack: R03, R04, R12, R14. Supplement only where needed; do not claim these sources support every detailed technique.

| Module | Topic group      | Five concept targets (ordered)                                                                                  |
| ------ | ---------------- | --------------------------------------------------------------------------------------------------------------- |
| NEG-01 | آمادگی مذاکره    | BATNA؛ قیمت ترک مذاکره؛ هدف مذاکره؛ ZOPA؛ نقشه منافع و مواضع                                                    |
| NEG-02 | خلق و تقسیم ارزش | مذاکره توزیعی؛ مذاکره تلفیقی؛ تبادل امتیاز با اولویت متفاوت؛ معیار عینی توافق؛ توافق مشروط                      |
| NEG-03 | پیشنهاد اولیه    | لنگر قیمتی؛ مزیت و ریسک پیشنهاد اول؛ پیشنهاد چندگزینه‌ای هم‌ارزش؛ ضدپیشنهاد مستدل؛ امتیازدهی متقابل             |
| NEG-04 | تعیین قیمت       | قیمت‌گذاری هزینه‌محور؛ قیمت‌گذاری بازارمحور؛ قیمت‌گذاری ارزش‌محور؛ قیمت کف پروژه؛ قیمت‌گذاری بر اساس عدم قطعیت  |
| NEG-05 | مدل قرارداد      | نرخ ساعتی؛ قیمت ثابت؛ پرداخت مرحله‌ای؛ قرارداد ماهانه؛ قرارداد مبتنی بر نتیجه و ریسک انتساب                     |
| NEG-06 | کنترل دامنه      | شرح محدوده کار؛ اقلام خارج از محدوده؛ معیار پذیرش تحویل؛ درخواست تغییر؛ محدوده اصلاحات                          |
| NEG-07 | مدیریت وصول      | پیش‌پرداخت؛ نقاط عطف قابل اندازه‌گیری؛ زمان‌بندی صدور صورت‌حساب؛ شرط توقف کار؛ ریسک نکول و پیگیری محترمانه      |
| NEG-08 | تورم و پرداخت    | اعتبار زمانی پیش‌فاکتور؛ ارزش واقعی اقساط؛ تعدیل قیمت و شاخص مرجع؛ ریسک ارزی قرارداد؛ شفافیت ریال و تومان       |
| NEG-09 | بندهای تجاری     | مالکیت فکری و انتقال؛ مسئولیت داده و محرمانگی؛ تعهد پشتیبانی و SLA؛ فسخ و خاتمه؛ مرز تضمین عملکرد و تضمین نتیجه |
| NEG-10 | مذاکره دشوار     | درخواست تخفیف؛ مقایسه با رقیب ارزان؛ تغییر دامنه بعد از توافق؛ تأخیر پرداخت مشتری؛ خروج محترمانه از معامله بد   |

### OFF — طراحی پیشنهاد و جایگاه‌یابی (45)

Primary source pack: R09, R10, R11, R13. Supplement only where needed; do not claim these sources support every detailed technique.

| Module | Topic group         | Five concept targets (ordered)                                                                                               |
| ------ | ------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| OFF-01 | بخش هدف             | بخش‌بندی بازار؛ بازار هدف اولیه؛ پروفایل مشتری ایده‌آل؛ مشتری نامناسب؛ انتخاب نیچ بر اساس شواهد                              |
| OFF-02 | ارزش پیشنهادی       | مسئله قابل پرداخت؛ کار مورد انتظار مشتری؛ نتیجه مطلوب؛ تمایز ارزش و ویژگی؛ بیانیه ارزش پیشنهادی                              |
| OFF-03 | جایگاه‌یابی         | دسته‌بندی ذهنی محصول؛ جایگزین‌های واقعی مشتری؛ تمایز قابل اثبات؛ محور مقایسه جایگاه؛ پیام جایگاه‌یابی                        |
| OFF-04 | بسته‌بندی خدمات     | خدمت محصول‌سازی‌شده؛ بسته پایه؛ بسته توسعه؛ افزونه اختیاری؛ حدود سفارشی‌سازی بسته                                            |
| OFF-05 | طراحی پیشنهاد       | ساختار پیشنهاد تجاری؛ تحلیل وضعیت فعلی؛ راه‌حل و محدوده؛ برآورد زمان و فرضیات؛ گام بعدی روشن                                 |
| OFF-06 | کاهش ریسک خرید      | پایلوت پولی؛ نمونه کار معتبر؛ مطالعه موردی شفاف؛ مرجع مشتری با اجازه؛ تضمین محدود قابل اجرا                                  |
| OFF-07 | ارزش اقتصادی        | برآورد ارزش برای مشتری؛ سناریوی بدبینانه و خوش‌بینانه؛ مفروضات نرخ تبدیل؛ هزینه کل مالکیت؛ مرز ROI پیش‌بینی‌شده و مشاهده‌شده |
| OFF-08 | تمایز خدمات دیجیتال | ممیزی مسیر مشتری؛ پیشنهاد لندینگ جذب؛ پیشنهاد ثبت و پیگیری لید؛ پیشنهاد بهبود دوره‌ای؛ پیشنهاد پشتیبانی مبتنی بر محدوده      |
| OFF-09 | بازنگری پیشنهاد     | بازخورد پیشنهاد ردشده؛ آزمون تمایل به پرداخت؛ آزمون بسته‌ها؛ تحلیل سود هر بسته؛ بازنشسته‌کردن پیشنهاد ضعیف                   |

### MKT — بازاریابی کپی‌رایتینگ و تبدیل (45)

Primary source pack: R09, R21, R22. Supplement only where needed; do not claim these sources support every detailed technique.

| Module | Topic group       | Five concept targets (ordered)                                                                                       |
| ------ | ----------------- | -------------------------------------------------------------------------------------------------------------------- |
| MKT-01 | بنیان بازاریابی   | آمیخته بازاریابی؛ سفر مشتری؛ آگاهی در برابر تقاضا؛ جذب در برابر تبدیل؛ بازاریابی رابطه‌ای                            |
| MKT-02 | پیام و تحقیق زبان | صدای مشتری؛ سطح آگاهی مخاطب؛ بیان مسئله با زبان مشتری؛ پیام منفعت‌محور؛ پیام مبتنی بر اثبات                          |
| MKT-03 | کپی‌رایتینگ       | تیتر روشن؛ ساختار مسئله و راه‌حل؛ ساختار AIDA به عنوان الگو؛ دعوت به اقدام؛ ویرایش برای وضوح                         |
| MKT-04 | لندینگ            | تطابق پیام ورودی و صفحه؛ سلسله‌مراتب اطلاعات؛ اثبات اجتماعی واقعی؛ کاهش اصطکاک فرم؛ اعتماد و شفافیت اطلاعات تماس     |
| MKT-05 | تبدیل             | تعریف رویداد تبدیل؛ مخرج نرخ تبدیل؛ تحلیل ریزش قیف؛ تبدیل باکیفیت در برابر تعداد لید؛ پیگیری بعد از ثبت فرم          |
| MKT-06 | محتوا و جستجو     | قصد جستجو؛ نقشه موضوعی محتوا؛ صفحه خدمات محلی؛ SEO فنی در حد کسب‌وکار؛ محتوای پاسخ به سؤال خرید                      |
| MKT-07 | تبلیغات           | بودجه آزمون تبلیغ؛ CPC؛ CPA؛ ROAS و محدودیت آن؛ تفاوت بازدید و درآمد افزایشی                                         |
| MKT-08 | اندازه‌گیری       | UTM؛ انتساب کانال؛ انتساب در برابر علیت؛ آزمون A/B و افق زمانی؛ اثر فصل و ترکیب ترافیک                               |
| MKT-09 | اخلاق بازاریابی   | ادعای قابل اثبات؛ افشای رابطه تجاری؛ کمیابی واقعی در برابر ساختگی؛ نقد الگوهای فریبنده؛ رضایت و دسترس‌پذیری در تبدیل |

### RES — شناخت بازار و کشف نیاز (40)

Primary source pack: R05, R08, R10, R11, R15. Supplement only where needed; do not claim these sources support every detailed technique.

| Module | Topic group | Five concept targets (ordered)                                                                                    |
| ------ | ----------- | ----------------------------------------------------------------------------------------------------------------- |
| RES-01 | تعریف بازار | بازار در برابر صنعت؛ اندازه بازار TAM؛ بازار قابل خدمت SAM؛ بازار قابل دستیابی SOM؛ برآورد پایین‌به‌بالای بازار   |
| RES-02 | مسئله مشتری | مسئله در برابر راه‌حل؛ فراوانی مسئله؛ شدت مسئله؛ راهکار فعلی مشتری؛ هزینه تغییر برای مشتری                        |
| RES-03 | مصاحبه      | نمونه‌گیری هدفمند؛ مصاحبه غیرالقایی؛ پرسش درباره رفتار گذشته؛ ثبت مشاهدات مصاحبه؛ تشخیص تعارف و قصد واقعی         |
| RES-04 | تحقیق کیفی  | کدگذاری پاسخ‌ها؛ الگوی تکرار مسئله؛ شواهد مخالف فرضیه؛ اشباع کیفی و محدودیت آن؛ ترکیب یافته‌های کیفی و کمی        |
| RES-05 | رقابت       | رقیب مستقیم؛ رقیب غیرمستقیم؛ گزینه انجام ندادن؛ نقشه جایگزین و تمایز؛ تحلیل قیمت و شرایط رقبا                     |
| RES-06 | اعتبارسنجی  | فرضیه قابل ابطال؛ آزمایش کم‌هزینه؛ پیش‌فروش شفاف؛ سنجش تعهد واقعی؛ معیار رد فرضیه                                 |
| RES-07 | انتخاب فرصت | جذابیت بخش بازار؛ دسترسی به تصمیم‌گیر؛ توان پرداخت بخش؛ هزینه خدمت‌رسانی؛ امتیازدهی فرصت و عدم قطعیت              |
| RES-08 | تصمیم بازار | مقایسه بخش‌های اولیه؛ ریسک نمونه‌گیری؛ اندازه اثر و اهمیت عملی؛ تصمیم ادامه یا توقف؛ بازبینی دوره‌ای فرضیات بازار |

### FIN — مدیریت مالی و جریان نقدی کسب‌وکار (40)

Primary source pack: R13, R14, R15. Supplement only where needed; do not claim these sources support every detailed technique.

| Module | Topic group   | Five concept targets (ordered)                                                                                        |
| ------ | ------------- | --------------------------------------------------------------------------------------------------------------------- |
| FIN-01 | صورت‌های مالی | درآمد و وصول؛ هزینه و پرداخت؛ صورت سود و زیان؛ ترازنامه؛ صورت جریان نقدی                                              |
| FIN-02 | سود و هزینه   | هزینه ثابت؛ هزینه متغیر؛ بهای تمام‌شده خدمت؛ حاشیه سود ناخالص؛ حاشیه مشارکت                                           |
| FIN-03 | اقتصاد پروژه  | هزینه زمان بنیان‌گذار؛ هزینه فرصت ظرفیت؛ سود پروژه بعد از دوباره‌کاری؛ نقطه سربه‌سر؛ نرخ مؤثر درآمد ساعتی             |
| FIN-04 | جریان نقدی    | پیش‌بینی نقدینگی سیزده‌هفته‌ای؛ مطالبات دریافتنی؛ بدهی پرداختنی؛ سرمایه در گردش؛ کسری نقدی با وجود سود                |
| FIN-05 | درآمد پایدار  | درآمد تکرارشونده در برابر یک‌باره؛ تمرکز درآمد مشتری؛ نرخ تمدید قرارداد؛ کیفیت درآمد؛ پوشش هزینه ثابت با درآمد تکراری |
| FIN-06 | برنامه‌ریزی   | بودجه عملیاتی؛ تحلیل انحراف بودجه؛ سناریوی نقدینگی؛ آزمون حساسیت هزینه؛ ذخیره عملیاتی                                 |
| FIN-07 | تورم و سنجش   | درآمد اسمی و واقعی؛ هزینه جایگزینی تجهیزات؛ حاشیه واقعی در تورم؛ تحلیل اقساط تنزیل‌شده؛ تطبیق ارز درآمد و هزینه       |
| FIN-08 | کنترل مالی    | جداسازی حساب شخصی و تجاری؛ ثبت سند و رسید؛ تطبیق حساب‌ها؛ ذخیره تعهدات مالیاتی؛ تشخیص نشانه‌های بحران نقدینگی         |

### OPS — عملیات تحویل و سیستم‌سازی (35)

Primary source pack: R10, R15, R20 (supplement with inspected operations sources). Supplement only where needed; do not claim these sources support every detailed technique.

| Module | Topic group   | Five concept targets (ordered)                                                                               |
| ------ | ------------- | ------------------------------------------------------------------------------------------------------------ |
| OPS-01 | فرایند تحویل  | نقشه فرایند خدمت؛ جلسه شروع پروژه؛ وابستگی به اطلاعات مشتری؛ تعریف پایان کار؛ تحویل و آموزش مشتری            |
| OPS-02 | ظرفیت         | ظرفیت قابل فروش؛ کار در جریان WIP؛ گلوگاه تحویل؛ برآورد با بازه؛ بافر عدم قطعیت                              |
| OPS-03 | کیفیت         | چک‌لیست تحویل؛ معیار کیفیت قابل سنجش؛ بازبینی قبل از انتشار؛ هزینه خطا و دوباره‌کاری؛ تحلیل علت ریشه‌ای خطا  |
| OPS-04 | مدیریت ارتباط | گزارش وضعیت پروژه؛ ثبت تصمیمات؛ مدیریت انتظار مشتری؛ اعلام تأخیر زودهنگام؛ جلسه بازنگری پایان پروژه          |
| OPS-05 | سیستم‌سازی    | SOP؛ قالب قابل استفاده مجدد؛ اتوماسیون بعد از استانداردسازی؛ واگذاری با معیار پذیرش؛ کنترل نسخه دارایی‌ها    |
| OPS-06 | همکاران       | انتخاب پیمانکار؛ نمونه کار آزمایشی؛ توافق خروجی و پرداخت؛ بازبینی کار همکار؛ ریسک وابستگی به یک فرد          |
| OPS-07 | تاب‌آوری      | نقطه شکست واحد؛ پشتیبان داده و بازیابی؛ جایگزین ابزار و کانال؛ طرح تداوم کار هنگام اختلال؛ مرور ریسک عملیاتی |

### STR — استراتژی و مدل کسب‌وکار (35)

Primary source pack: R05, R10, R11, R15. Supplement only where needed; do not claim these sources support every detailed technique.

| Module | Topic group      | Five concept targets (ordered)                                                                                |
| ------ | ---------------- | ------------------------------------------------------------------------------------------------------------- |
| STR-01 | مدل کسب‌وکار     | خلق ارزش؛ تحویل ارزش؛ تصاحب ارزش؛ بوم مدل کسب‌وکار؛ فرضیات اقتصادی مدل                                        |
| STR-02 | مزیت رقابتی      | هزینه در برابر تمایز؛ تمرکز راهبردی؛ مبادله راهبردی؛ منابع و قابلیت‌ها؛ دفاع‌پذیری مزیت                       |
| STR-03 | تحلیل صنعت       | قدرت خریدار؛ قدرت تأمین‌کننده؛ تهدید ورود؛ تهدید جایگزین؛ شدت رقابت                                           |
| STR-04 | انتخاب راهبرد    | تشخیص مسئله راهبردی؛ سیاست راهنما؛ اقدام منسجم؛ انتخاب نکردن فرصت‌ها؛ شاخص پیشرو و پسرو                       |
| STR-05 | مسیر رشد         | خدمات سفارشی؛ استانداردسازی خدمت؛ قراردادهای تکرارشونده؛ تیم و شبکه همکار؛ دارایی محصولی مقیاس‌پذیر           |
| STR-06 | تخصیص منابع      | تخصیص زمان و سرمایه؛ ارزش مورد انتظار پروژه؛ هزینه برگشت‌ناپذیر؛ تصمیم ساخت یا خرید؛ تصمیم توقف یا تغییر مسیر |
| STR-07 | تاب‌آوری راهبردی | ریسک تمرکز بازار؛ ریسک وابستگی کانال؛ ریسک ابزار خارجی؛ گزینه‌های واقعی و آزمایش کوچک؛ سناریونویسی رشد و بقا  |

### PRD — محصول استارتاپ و SaaS (35)

Primary source pack: R05, R08, R10, R18. Supplement only where needed; do not claim these sources support every detailed technique.

| Module | Topic group       | Five concept targets (ordered)                                                                                                      |
| ------ | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| PRD-01 | کشف محصول         | مسئله محصول؛ تناسب مسئله و راه‌حل؛ فرضیه مشتری اولیه؛ محدوده MVP؛ آزمون قابلیت استفاده                                              |
| PRD-02 | اعتبارسنجی محصول  | نمونه دستی Concierge؛ آزمایش Wizard of Oz با افشای لازم؛ پایلوت محصول؛ معیار موفقیت MVP؛ تناسب محصول و بازار به عنوان شواهد چندگانه |
| PRD-03 | قیمت و درآمد SaaS | مدل اشتراک؛ قیمت بر اساس مصرف؛ قیمت پلکانی؛ درآمد ماهانه MRR؛ درآمد سالانه ARR                                                      |
| PRD-04 | رفتار مشتری       | فعال‌سازی؛ زمان رسیدن به ارزش؛ ماندگاری cohort؛ ریزش مشتری؛ ریزش درآمد                                                              |
| PRD-05 | اقتصاد واحد       | CAC؛ LTV با فرضیات؛ دوره بازگشت CAC؛ حاشیه ناخالص SaaS؛ تحلیل نسبت LTV به CAC بدون آستانه جهانی                                     |
| PRD-06 | رشد محصول         | ورود اولیه کاربر؛ بازخورد مشتریان پولی؛ رشد از طریق محصول؛ حلقه معرفی محصول؛ گسترش حساب مشتری                                       |
| PRD-07 | تصمیم محصول       | اولویت‌بندی نقشه راه؛ هزینه فرصت فیچر؛ معیار North Star و محدودیت آن؛ بازنشستگی قابلیت؛ بوت‌استرپ در برابر سرمایه‌پذیری             |

### WEA — مدیریت پول و ثروت شخصی (30)

Primary source pack: R06, R14, R16, R17. Supplement only where needed; do not claim these sources support every detailed technique.

| Module | Topic group   | Five concept targets (ordered)                                                                                        |
| ------ | ------------- | --------------------------------------------------------------------------------------------------------------------- |
| WEA-01 | پایه مالی     | ارزش خالص دارایی؛ بودجه با درآمد نامنظم؛ هزینه ضروری و اختیاری؛ صندوق اضطراری؛ هدف مالی و افق زمانی                   |
| WEA-02 | ریسک و زمان   | ارزش زمانی پول شخصی؛ سود مرکب و کارمزد؛ بازده واقعی؛ نقدشوندگی؛ ریسک کاهش سرمایه                                      |
| WEA-03 | بدهی و تصمیم  | هزینه مؤثر بدهی؛ توان بازپرداخت؛ اهرم و ریسک آن؛ هزینه مالکیت خرید بزرگ؛ مقایسه درآمد شغل و فریلنس و کسب‌وکار         |
| WEA-04 | دارایی        | سرمایه انسانی؛ دارایی کسب‌وکاری؛ سهام و مالکیت؛ اوراق بدهی و ریسک اعتباری؛ وجه نقد و معادل نقد                        |
| WEA-05 | مدیریت سبد    | تنوع‌بخشی؛ تخصیص دارایی؛ بازتنظیم سبد؛ ریسک تمرکز ارز و کشور؛ اثر کارمزد و مالیات بر بازده                            |
| WEA-06 | حفاظت از ثروت | شناخت کلاهبرداری مالی؛ وعده بازده تضمینی؛ ریسک طرف مقابل و نگهداری؛ سناریوی کاهش قدرت خرید؛ سیاست مالی شخصی و بازبینی |

### AUT — هوش مصنوعی و اتوماسیون کسب‌وکار (30)

Primary source pack: R19, R20, R23. Supplement only where needed; do not claim these sources support every detailed technique.

| Module | Topic group      | Five concept targets (ordered)                                                                                                |
| ------ | ---------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| AUT-01 | انتخاب کاربرد    | نقشه کار قابل اتوماسیون؛ تشخیص کار حساس به خطا؛ خط مبنای زمان و کیفیت؛ هزینه کل استفاده از AI؛ تصمیم انسان یا AI یا ترکیب     |
| AUT-02 | تحقیق مشتری      | استخراج داده عمومی مجاز؛ خلاصه‌سازی شواهد مشتری؛ تشخیص ادعای ساختگی AI؛ اعتبارسنجی داده خروجی؛ حداقل‌سازی اطلاعات شخصی        |
| AUT-03 | فروش با AI       | تولید پیش‌نویس شخصی‌سازی‌شده؛ کنترل کیفیت لحن؛ طبقه‌بندی پاسخ سرنخ؛ پیشنهاد گام بعدی؛ بازبینی انسانی و توقف ارسال             |
| AUT-04 | اتوماسیون عملیات | ورود داده به CRM؛ حذف تکرار عملیات؛ مرحله تأیید انسانی؛ ثبت رخداد و خطا؛ بازیابی دستی هنگام قطعی                              |
| AUT-05 | کیفیت و امنیت    | توهم مدل؛ تزریق دستور از محتوای خارجی؛ محرمانگی داده مشتری؛ ارزیابی خروجی روی نمونه ثابت؛ مجوز کمینه و کنترل هزینه            |
| AUT-06 | ارزیابی اقتصادی  | صرفه‌جویی واقعی زمان؛ هزینه نظارت و اصلاح؛ خطای مثبت و منفی اتوماسیون؛ آزمایش کنترل‌شده فرایند؛ تصمیم گسترش یا توقف اتوماسیون |

## 5. Production contract for learning content

- 500 published concepts, exactly the manifest targets (demo concepts may count only if mapped, improved and verified; preserve IDs and existing progress). Three distinct cards per concept: meaning/mechanism, discrimination/error diagnosis, and application/decision. Total at least 1,500 cards; avoid cosmetic variations.
- 250 standalone exercises, 50 multi-stage scenarios (3–5 stages), 30 comparisons, 30 business case dossiers, 24 reusable playbooks, 24 real-world challenges, 12 learning paths, 60 held-out assessment items, and at least 50 distinct verified evidence records. Do not count the same content item twice across inventory types; where schema types overlap, use stable logical IDs and report a transparent mapping. These are editorial targets, not evidence-based optimal counts.
- The first six domains account for 295 concepts (59%); reserve at least 55% of scenarios, challenges and playbooks for customer discovery, sales, acquisition, offers, marketing and negotiation. At least 100 standalone exercises should require a concrete choice, calculation, rewrite or diagnosis rather than definition recall. At least 40 exercises use numeric data; at least 40 use open responses with explicit rubrics. If the runtime cannot render a specified format, use a supported equivalent only if the learning outcome and contract remain intact; otherwise report the blocker.
- Daily session target 15–20 minutes: due review first, one short concept, applied practice and feedback. Mix related concepts; do not overfill new-card queues. First 30 days prioritize completing the first revenue path and field exercises, not reading all 500 pages. Estimated timings are adjustable, not scientific constants.
- Every concept: Persian title and canonical English term when established, 1–2 measurable objectives, concise summary, explanation of mechanism, why it matters, original example, boundary/when not to use, common failure, a real-world action or decision rule, relevant prerequisites and references. Core read ~250–500 Persian words with optional deeper treatment where necessary; avoid rigid word padding. Use tables, short scripts and calculations when clearer. Write in natural professional Persian, not English word order. Do not invent canonical English terminology for original local practices.
- For every scenario: role, facts, unknowns, competing goals, constraints, stage prompt, plausible alternative choices, answer or rubric, why alternatives fail or succeed, and debrief. Include valid outcomes of no deal, delay, referral or disqualification. Never reward manipulation or deception.
- For field challenges: actual output, time budget, ethical boundary, evidence of completion, reflection and a retry or revision step. Completion is self-reported, not proof of real-world mastery. Never send live messages, scrape accounts, access CRM, modify real contracts, or transact through the learning website or build agent.
- For evidence records: exact author/title/date, stable URL or DOI, source type, supported claim, population/context, limitations, and date accessed. Use claim-level evidence for material quantitative or causal assertions. Prefer exact chapters for definitions. If a paper is abstract-only, disclose that and do not infer missing details. No fake citations, fake testimonials, unsupported ROI or guaranteed results.

## 6. Learning paths (sequenced)

Paths can share concepts but inventory counts remain unique. Use actual supported prerequisite links. First pass in each path = core modules; advanced modules follow after feedback and transfer tasks. Cross-reference earlier lessons rather than repeating definitions.

| Path                  | Sequence / modules                                            | Capstone output                                                             |
| --------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------- |
| P01 درآمد اول         | RES 01–03 → OFF 01–02 → OUT 01–05 → SAL 01–06 → NEG 01, 04–07 | qualified prospect, original outreach draft, sales call and priced proposal |
| P02 کشف بازار         | RES 01–08 → OFF 01–03                                         | evidence-backed niche selection memo                                        |
| P03 جذب مشتری پایدار  | OUT 01–11 → MKT 01–02, 08–09                                  | ethical prospecting pipeline with measurement plan                          |
| P04 فروش مشاوره‌ای    | SAL 01–12                                                     | recorded practice call or written transcript and debrief                    |
| P05 مذاکره و قرارداد  | NEG 01–10 → FIN 03, 07                                        | BATNA worksheet and payment/scope negotiation                               |
| P06 طراحی پیشنهاد     | OFF 01–09 → NEG 04–05                                         | three service packages with costs and exclusions                            |
| P07 بازاریابی و تبدیل | MKT 01–09 → OFF 06–07                                         | annotated landing page and test design                                      |
| P08 نقدینگی و سود     | FIN 01–08 → NEG 07–08                                         | 13-week forecast and stress test                                            |
| P09 سیستم‌سازی خدمات  | OPS 01–07 → SAL 11 → STR 05                                   | repeatable delivery SOP and recurring service plan                          |
| P10 استراتژی و محصول  | STR 01–07 → PRD 01–07                                         | go/no-go memo and unit economics                                            |
| P11 استقلال مالی      | WEA 01–06 → FIN 07                                            | fictional personal budget and risk-aware decision worksheet                 |
| P12 AI در کسب‌وکار    | AUT 01–06 → OUT 11 → OPS 05                                   | safe simulated automation evaluation with human gates                       |

## 7. Practice bank: 50 multi-stage scenarios

Each item below is a unique case. Expand into 3–5 stages with new information revealed only at its designated stage; static content, no AI scoring. Use existing runtime types.

- S01–S10 (sales): owner wants a site but cannot explain why; low-quality inbound lead; two decision-makers disagree; buyer has no budget; customer asks for guaranteed revenue; demo fails; prospect wants more features but problem is follow-up; objection about trust; buyer says wait three months; qualified opportunity has no next step.
- S11–S20 (acquisition): contact a local clinic using public business information only; low-relevance prospect must be rejected; wrong contact role; response requests price immediately; no reply after limited follow-up; explicit opt-out; referral partner introduction; duplicate lead in CRM; campaign has many responses but few qualified meetings; AI draft invents a client fact.
- S21–S30 (negotiation): competitor quotes half the price; customer requests 30% discount; buyer offers installments with inflation exposure; scope expansion after signing; prepayment disagreement; overdue milestone; customer wants indefinite support; no ZOPA; client wants ownership of third-party assets; outcome-based contract with weak attribution.
- S31–S35 (offer/marketing): choose a paid audit vs free proposal; website pitch vs lead-system pitch; landing page attracts unqualified users; fake testimonial suggestion; misleading attribution after a campaign.
- S36–S40 (discovery/strategy): enthusiastic interviews but no payments; two niches with different acquisition cost; pilot users abandon workflow; sunk-cost startup; profitable project competes with speculative product.
- S41–S45 (finance/ops): profitable project with cash shortfall; high revenue but unpaid invoices; capacity overbooking; supplier/tool interruption; recurring support consumes too many hours.
- S46–S50 (product/wealth/AI): high signup low activation; churn makes LTV estimate unreliable; irregular income and large purchase; attractive return claim hides downside; automated follow-up sends after opt-out in simulation.

## 8. Comparison bank (30)

1. Consultative vs transactional selling; 2. discovery vs pitching; 3. lead vs qualified opportunity; 4. buyer vs user; 5. objection vs disqualification; 6. inbound vs outbound; 7. personalized vs mass outreach; 8. reply rate vs qualified-meeting rate; 9. follow-up vs harassment; 10. referrals vs paid acquisition; 11. BATNA vs reservation value; 12. distributive vs integrative negotiation; 13. fixed price vs hourly; 14. milestone vs deferred payment; 15. value-based vs cost-based price; 16. productized vs custom service; 17. features vs outcomes; 18. pilot vs free work; 19. conversion vs incremental effect; 20. ROAS vs profit; 21. stated intent vs paid commitment; 22. revenue vs profit vs cash; 23. gross margin vs contribution margin; 24. nominal vs real return; 25. MRR vs cash collected; 26. CAC vs CAC payback; 27. customer churn vs revenue churn; 28. employment vs freelancing vs product ownership; 29. diversification vs concentration; 30. autonomous automation vs human-in-the-loop.

## 9. Case dossiers (30)

All cases use fictional or clearly licensed/anonymized data; do not invent facts about real companies. Each has decision memo, alternatives, assumptions, calculations where relevant, risks, falsifiers, and model answer. The learner must attempt the decision before seeing the answer.

1. Local clinic appointment funnel; 2. industrial distributor inquiry capture; 3. retailer mobile checkout; 4. professional service lead qualification; 5. restaurant direct booking vs third-party channel; 6. B2B maintenance service segment selection; 7. cold-message campaign diagnosis; 8. referral partner program; 9. customer research with conflicting interviews; 10. rewrite a weak proposal; 11. pricing three service packages; 12. competitor undercuts a web project; 13. milestone payment under inflation; 14. scope creep and change request; 15. contract support renewal; 16. late payment cash stress; 17. gross margin vs time consumed; 18. thirteen-week cash plan; 19. choosing between two contracts; 20. lead-quality funnel analysis; 21. local SEO versus paid media experiment; 22. website conversion before/after confound; 23. operational bottleneck and WIP; 24. contractor quality incident; 25. recurrent support productization; 26. service-to-SaaS decision; 27. SaaS cohort and retention analysis; 28. personal purchase under income uncertainty; 29. fraudulent investment offer; 30. AI-assisted prospect research quality and costs.

## 10. Playbooks and field challenges

### 24 reusable playbooks

PB01 customer interview guide; PB02 niche scoring; PB03 prospect research; PB04 first-contact message; PB05 bounded follow-up; PB06 qualification call; PB07 discovery meeting; PB08 stakeholder map; PB09 product demo; PB10 objection diagnosis; PB11 next-step agreement; PB12 proposal template; PB13 pricing worksheet; PB14 BATNA preparation; PB15 milestone plan; PB16 scope-change request; PB17 collections conversation; PB18 landing-page audit; PB19 conversion experiment; PB20 customer value review; PB21 cash forecast; PB22 delivery SOP; PB23 product validation experiment; PB24 AI automation approval checklist. These are original teaching templates, not legal forms or copied scripts. Add example filled versions and conditions for use.

### 24 challenges

C01 compare three niches using public information; C02 write an interview guide; C03 conduct one consenting customer discovery interview; C04 revise a hypothesis from evidence; C05 audit a public website's contact path; C06 produce five prospect research briefs; C07 draft three individualized first-contact messages without sending from Athena; C08 practice a discovery call with a consenting partner; C09 analyze a fictional transcript; C10 build a qualification checklist; C11 draft a one-page proposal; C12 price three service tiers; C13 calculate project margin; C14 simulate negotiation with a partner; C15 compare milestone schedules; C16 write a change request; C17 build a fictional cash-flow forecast; C18 diagnose a funnel dataset; C19 write a landing-page experiment; C20 document a delivery SOP; C21 design a recurring service review; C22 calculate hypothetical SaaS unit economics; C23 complete a private offline budget worksheet; C24 evaluate AI drafts against a manual baseline on synthetic prospects. No actual personal records in the repository. Any optional real-world interaction occurs separately under learner control and applicable rules.

### 60 held-out items

Five per domain, new industries/numbers/examples, excluded from review cards and training examples. For each domain: one explain, one discriminate, one calculation or evidence appraisal, one open response, one transfer case. Use only supported scoring; label human self-assessment as such. Score objective items separately from rubric self-ratings; no artificial mastery or income projection.

## 11. Quantitative anchors and worked examples

Use fictional data with consistent units and show the arithmetic. These are illustrative answer keys for creating varied exercises, not market forecasts.

- Sales funnel: 100 eligible delivered messages, 12 positive replies, 6 qualified meetings, 2 wins. Positive reply rate 12%, meeting rate 6% per delivery, win rate 33.3% per qualified meeting, overall win rate 2%. Different denominators answer different questions; do not count bounces as deliveries.
- Project economics: price 120 million IRR, direct costs 30 million IRR, 45 hours valued at 1 million IRR/hour, allocated overhead 10 million IRR. Direct gross profit 90m before time/overhead if direct costs exclude labor; economic surplus 35m after those stated deductions. Explain accounting treatment and avoid double-counting labor. Distinguish profit from cash collected.
- Inflation illustration: 100m IRR due in six months; assumed price level rises 30% over that same six-month period. Purchasing power in today's money = 100/1.30 = 76.92m IRR. This is a hypothetical inflation adjustment, not a quoted inflation rate, interest rate, exchange rate or legal clause.
- Break-even illustration: fixed monthly cost 60m IRR, per-service price 30m, variable cost 12m. Contribution 18m; break-even = 60/18 = 3.33, so 4 whole services, assuming stable unit economics and capacity.
- Cash timing: opening cash 20m, receipts 15m, outflows 45m in week one. Closing cash -10m; financing gap is 10m before buffers. Do not confuse invoice revenue with receipt.
- Lead value: 100 additional qualified inquiries × hypothetical 20% purchase conversion × 2m contribution per purchase = 40m incremental contribution before acquisition and delivery-related incremental costs. If there is no control or credible baseline, call it a scenario rather than proven causal uplift.
- SaaS simplified cohort: 20 new paying accounts; acquisition cost 100m IRR, so CAC 5m. Monthly revenue/account 2m, gross margin 75%, monthly gross contribution 1.5m; simple payback 5/1.5 = 3.33 months before churn/timing effects. Do not use 1/churn as lifetime without stating constant churn, cohort and model assumptions.
- Personal finance: hypothetical nominal annual return 20%, inflation 30% over same period; real return = 1.20/1.30 - 1 = -7.69%, before taxes/fees. Not a forecast or investment recommendation.
- AI cost test: manual 10 minutes per brief; AI draft 3 minutes plus human review 5 minutes = 8 minutes, 20% time saving before setup/exception costs. Include accuracy and privacy gate; time saved alone does not justify deployment.

## 12. DSH execution and completion

Read `AGENTS.md`, applicable instructions and existing Athena/Logos content contracts. Inspect the working tree, real validators, loaders, routes, search, exercises, and existing academy config. Do not guess paths or commands. Use one primary writer; fresh-context `subagent` may independently audit content, or handle truly isolated work only when supported. Do not load all skills at once. A complex `/build` task is appropriate with short bounded plan and staged verify/review; if a material product/architecture decision opens, stop and report rather than silently redesign. Use existing documentation conventions for any checkpoint; if no progress artifact convention exists, report checkpoints in conversation rather than creating a second contract. Stable manifest keys enable resumption by inspecting files.

1. Baseline: inventory and content/schema checks; map manifest keys to stable actual IDs; locate MIDAS registration mechanism. Prove a minimal real MIDAS module builds and routes correctly. Pilot RES01 or SAL01, including cards and exercises; validate actual rendered experience when available.
2. Produce sequentially in batches of 5–10 concepts using the domain manifest and source packs. For each batch verify unique IDs, references, prerequisite graph, correct-answer keys, Persian text, formulas, source support and schema. The agent may write original examples without external research if explicitly fictional and consistent with supported principles. No placeholder generation scripts or mass paraphrase templates counted as completed content.
3. Add supporting materials by learning path; validate inventory mapping and negative fixtures for duplicate IDs, broken references and invalid answers where relevant. Check Logos unchanged. Verify final static build, search, sample review/practice journey and cross-academy isolation using repository tools when available.
4. Review the complete diff; obtain fresh-context editorial/technical review when available. Audit all numerical answers and source IDs, plus a stratified sample of at least two concepts and two supporting exercises per domain (expand sampling where defects recur). Check all material legal/current/financial risk assertions. No factual or arithmetic errors may remain in sampled content. Do not interpret a sample as verification of every prose statement. Repair confirmed findings within two rounds per reviewed slice. Report unresolved gaps.

### Acceptance criteria

- A1 Inventory: exactly 500 unique manifest targets, supporting minimums in §5 and all 12 paths; evidence = actual parsed inventory and coverage mapping (not number of files alone).
- A2 Editorial/research: meaningful original Persian lessons, reliable source linkage, correctly bounded evidence and calculations; evidence = source ledger, numerical checks and editorial audit with sample coverage and limitations.
- A3 Practical learning: recall/application/discrimination cards, exercises, scenarios, field challenges and held-out assessments operate without pretending free responses are automatically correct; evidence = content audit and actual practice/review runtime tests if supported.
- A4 Integration: MIDAS is selectable and reachable; pages, search, supported learning features and production static build work at actual deployment base path; proof = project checks and representative runtime journeys. If browser tool unavailable report the appropriate status, not a screenshot-free visual pass.
- A5 Isolation: preserve Logos, other academies, IDs, personal data and existing engine; no private data in public content; proof = diff, baseline regression checks and applicable cross-academy tests.
- A6 Negative paths: reject duplicate/invalid content and broken references using existing validation; no weakened tests or fabricated evidence; proof = targeted negative controls and rerun checks.

Report checks as `passed`, `failed`, `blocked`, `unproven`, or `unexecuted`, with command, cwd, exit code or blocker, relevant output and criterion mapping. Report actual published content counts and outstanding keys by domain, independent review status, residual risks and next step. Do not commit, push, open a PR, merge, publish, deploy or release. No external actions, live messages, purchases, scraping of restricted data or changes to payment infrastructure. If source access, runtime capabilities, permissions or session limits prevent completion, stop at a verified coherent slice and state exact remaining scope; never represent partial delivery as complete.
