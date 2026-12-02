import { describe, expect, it } from 'vitest';
import { includesNormalized, normalizeFa } from '../../src/lib/normalize';

describe('Persian lookup normalization', () => {
  it('normalizes Arabic/Persian letter variants, digits and ZWNJ', () => {
    expect(normalizeFa('علي')).toBe('علی');
    expect(normalizeFa('كتاب')).toBe('کتاب');
    expect(normalizeFa('نيم‌فاصله')).toBe('نیم فاصله');
    expect(normalizeFa('۱۲۳')).toBe('123');
    expect(normalizeFa('١٢٣')).toBe('123');
    expect(normalizeFa('  مرد   پوشالی  ')).toBe('مرد پوشالی');
    expect(normalizeFa('BĀTNA')).toBe('bātna');
  });

  it('matches across variants without mutating display text', () => {
    const display = 'استدلالِ علي (كتاب)';
    expect(includesNormalized(display, 'علی')).toBe(true);
    expect(includesNormalized(display, 'کتاب')).toBe(true);
    expect(includesNormalized(display, '۱۲۳')).toBe(false);
    expect(display).toBe('استدلالِ علي (كتاب)');
  });
});
