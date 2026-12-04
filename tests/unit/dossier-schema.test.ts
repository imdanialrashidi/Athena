import { describe, expect, it } from 'vitest';
import { dossierSchema } from '../../src/schemas/content';

function baseDossier() {
  return {
    id: 'logos.dossier.test',
    slug: 'test',
    title: 'یک پروندهٔ آزمایشی',
    question: 'آیا این پرسش به‌اندازهٔ کافی روشن است؟',
    summary:
      'خلاصه‌ای کوتاه از اختلاف و اینکه چرا این پرسش اهمیت دارد و چه چیزهایی به هم مربوط‌اند.',
    conceptIds: ['logos.concept.one'],
    definitions: [
      { term: 'اصطلاح یک', definition: 'تعریفی روشن و کوتاه از اصطلاح یک برای خواننده.' },
      { term: 'اصطلاح دو', definition: 'تعریفی روشن و کوتاه از اصطلاح دو برای خواننده.' }
    ],
    sharedPremises: ['طرف‌ها بر سر وجود اختلاف توافق دارند.', 'شواهد تجربی محدود است.'],
    positions: [
      {
        label: 'موضع یک',
        strongestArgument: 'این موضع بر اساس یک استدلال اخلاقی روشن و یک نمونهٔ عینی شکل گرفته است.',
        replies: ['پاسخ رقیب این است که استدلال به یک مقدمهٔ اثبات‌نشده تکیه می‌کند.']
      },
      {
        label: 'موضع دو',
        strongestArgument: 'این موضع بر شواهد نهادی و پیامدهای عملی تصمیم‌ها تأکید می‌کند.',
        replies: ['پاسخ رقیب این است که شواهد موجود برای تعمیم کافی نیستند.']
      }
    ],
    distinctions: {
      fact: ['یک ادعای واقعی دربارهٔ اثر سیاست.'],
      value: ['یک انتخاب ارزشی دربارهٔ وزن دادن به آزادی.'],
      forecast: ['یک پیش‌بینی دربارهٔ پیامدهای بلندمدت.']
    },
    evidenceIds: ['logos.source.one'],
    cruxes: ['آیا مقدمهٔ اصلی موضع یک قابل دفاع است؟', 'شواهد موجود چه چیزی را نشان می‌دهند؟'],
    shortResponse: 'پاسخ کوتاه باید اختلاف را روشن کند و نشان دهد کدام مقدمه محل نزاع است.',
    longResponse:
      'پاسخ بلند باید موضع‌ها را بازسازی کند، نقاط اشتراک را توضیح دهد و روشن کند چه شاهدی می‌تواند اختلاف را جلو ببرد. همچنین باید از ادعای توازن ساختگی پرهیز کند و محدودیت شواهد را بگوید. در پایان، پرسش‌های باز برای گفت‌وگو باقی می‌گذارد.',
    discussionQuestions: ['چه چیزی نظر تو را تغییر می‌دهد؟', 'کدام شاهد را قانع‌کننده می‌دانی؟'],
    status: 'published'
  };
}

describe('dossier schema', () => {
  it('accepts a complete dossier with two competing positions', () => {
    const result = dossierSchema.safeParse(baseDossier());
    expect(result.success).toBe(true);
  });

  it('rejects duplicate definition terms and position labels', () => {
    const duplicateTerms = baseDossier();
    duplicateTerms.definitions[1]!.term = duplicateTerms.definitions[0]!.term;
    const termsResult = dossierSchema.safeParse(duplicateTerms);
    expect(termsResult.success).toBe(false);

    const duplicateLabels = baseDossier();
    duplicateLabels.positions[1]!.label = duplicateLabels.positions[0]!.label;
    const labelsResult = dossierSchema.safeParse(duplicateLabels);
    expect(labelsResult.success).toBe(false);
  });

  it('rejects empty required fields and missing disagreement structure', () => {
    const empty = baseDossier();
    empty.positions[0]!.strongestArgument = '   ';
    empty.shortResponse = '';
    const emptyResult = dossierSchema.safeParse(empty);
    expect(emptyResult.success).toBe(false);

    const tooManyPositions = baseDossier();
    tooManyPositions.positions.push({
      label: 'موضع سه',
      strongestArgument: 'این موضع سوم نیز استدلالی مستقل و قابل بررسی ارائه می‌کند.',
      replies: ['پاسخ رقیب به این موضع نیز باید بررسی شود.']
    });
    tooManyPositions.positions.push({
      label: 'موضع چهار',
      strongestArgument: 'این موضع چهارم نباید در یک پرونده پذیرفته شود.',
      replies: ['پاسخ رقیب نیز نباید پرونده را نامعتبر کند.']
    });
    expect(dossierSchema.safeParse(tooManyPositions).success).toBe(false);

    const missingCruxes = baseDossier();
    missingCruxes.cruxes = ['تنها یک نقطه'];
    expect(dossierSchema.safeParse(missingCruxes).success).toBe(false);
  });
});
