import { describe, expect, it } from 'vitest';
import { classifySearchQuery, matchCatalogEntries, mergeSearchResults } from '../../src/lib/search';

describe('search query policy', () => {
  it('classifies 0, 1 and 2+ normalized characters without leaving a loading state', () => {
    expect(classifySearchQuery('   ').kind).toBe('empty');
    expect(classifySearchQuery('ا').kind).toBe('short');
    expect(classifySearchQuery('ي').kind).toBe('short');
    expect(classifySearchQuery('من').kind).toBe('search');
    expect(classifySearchQuery(' a ').kind).toBe('short');
    expect(classifySearchQuery('ab').kind).toBe('search');
    expect(classifySearchQuery('استدلال').normalized).toBe('استدلال');
  });

  it('matches normalized catalog text and scopes to one academy', () => {
    const entries = [
      {
        academyId: 'logos',
        title: 'ساختار استدلال',
        titleEn: 'Argument structure',
        summary: 'منطق',
        aliases: ['argument'],
        url: '/athena/logos/learn/concept/argument/'
      },
      {
        academyId: 'midas',
        title: 'ارزش و اعتراض',
        titleEn: 'Value objection',
        summary: 'ارزش‌گذاری',
        aliases: ['objection'],
        url: '/athena/midas/learn/concept/value/'
      }
    ];
    expect(matchCatalogEntries(entries, classifySearchQuery('استدلال').normalized)).toHaveLength(1);
    expect(matchCatalogEntries(entries, classifySearchQuery('argument').normalized)).toHaveLength(
      1
    );
    // Arabic variants normalize to the same lookup key.
    expect(matchCatalogEntries(entries, classifySearchQuery('منطق').normalized)).toHaveLength(1);
    expect(
      matchCatalogEntries(entries, classifySearchQuery('ارزش').normalized, { academyId: 'midas' })
    ).toHaveLength(1);
  });

  it('keeps full-text order, dedupes and truncates after merging', () => {
    const primary = Array.from({ length: 3 }, (_, index) => ({
      url: `/a/${index}/`,
      title: `p${index}`
    }));
    const fallback = [
      { url: '/a/0/', title: 'duplicate' },
      { url: '/b/one/', title: 'catalog one' },
      { url: '/a/1', title: 'duplicate variant' }
    ];
    const merged = mergeSearchResults(primary, fallback, 4);
    expect(merged.items.map((item) => item.title)).toEqual(['p0', 'p1', 'p2', 'catalog one']);
    expect(merged.addedFallback).toBe(true);
    expect(mergeSearchResults(primary, fallback, 2).items).toHaveLength(2);
  });
});
