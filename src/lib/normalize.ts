/**
 * Persian-aware lookup normalization. Original text is never mutated for
 * display; this is only used for matching queries, aliases and IDs.
 */
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function normalizeFa(input: string): string {
  let value = input.normalize('NFKC').toLowerCase();
  value = value
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[ۀة]/g, 'ه')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[ؤئ]/g, 'ی')
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/\u200c|\u200d|\u200e|\u200f|\u202a|\u202b|\u202c|\u202d|\u202e/g, ' ')
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return value;
}

export function includesNormalized(haystack: string, query: string): boolean {
  const normalizedQuery = normalizeFa(query);
  if (!normalizedQuery) return true;
  return normalizeFa(haystack).includes(normalizedQuery);
}
