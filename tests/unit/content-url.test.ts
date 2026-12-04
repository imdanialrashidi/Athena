import { describe, expect, it } from 'vitest';
import {
  contentPath,
  contentUrl,
  parsePracticeEntry,
  parseReviewEntry,
  practiceEntry,
  progressReflection,
  reviewEntry,
  storedContentPath,
  wantsReflection
} from '../../src/lib/content-url';

describe('content paths and URLs', () => {
  it('builds academy-qualified, slash-terminated content paths', () => {
    expect(contentPath('logos', 'concept', 'argument')).toBe('logos/learn/concept/argument/');
    expect(contentPath('logos', 'category', 'logic')).toBe('logos/learn/category/logic/');
    expect(contentPath('logos', 'path', 'reasoning')).toBe('logos/learn/path/reasoning/');
    expect(contentPath('logos', 'evidence', 'sep-argument')).toBe('logos/evidence/sep-argument/');
    expect(contentPath('logos', 'challenge')).toBe('logos/challenges/');
    expect(contentPath('logos', 'dossier', 'ai-risk')).toBe('logos/dossier/ai-risk/');
  });

  it('encodes refs and strips stray slashes', () => {
    expect(contentPath('logos', 'concept', '/a b/')).toBe('logos/learn/concept/a%20b/');
  });

  it('returns an href under the configured base', () => {
    expect(contentUrl('logos', 'concept', 'argument')).toBe('/logos/learn/concept/argument/');
  });

  it('normalizes legacy stored paths without doubling the academy', () => {
    expect(storedContentPath('logos', 'learn/concept/argument/')).toBe(
      'logos/learn/concept/argument/'
    );
    expect(storedContentPath('logos', 'logos/learn/concept/argument/')).toBe(
      'logos/learn/concept/argument/'
    );
    expect(storedContentPath('logos', '/logos/learn/concept/argument/')).toBe(
      'logos/learn/concept/argument/'
    );
  });
});

describe('practice and review entries', () => {
  it('builds and parses practice entries', () => {
    const href = practiceEntry('logos', {
      exercise: 'logos.exercise.one',
      focus: 'logos.concept.one',
      mode: 'mixed',
      assessment: true,
      resume: true
    });
    expect(href).toContain('/logos/practice/?');
    const entry = parsePracticeEntry(href.slice(href.indexOf('?')));
    expect(entry).toEqual({
      exercise: 'logos.exercise.one',
      focus: 'logos.concept.one',
      mode: 'mixed',
      assessment: true,
      resume: true
    });
    expect(parsePracticeEntry('')).toEqual({ assessment: false, resume: false });
  });

  it('builds and parses review entries', () => {
    expect(reviewEntry('logos')).toBe('/logos/review/');
    const href = reviewEntry('logos', { focus: 'logos.concept.one' });
    expect(href).toBe('/logos/review/?focus=logos.concept.one');
    expect(parseReviewEntry('?focus=logos.concept.one')).toEqual({
      focus: 'logos.concept.one'
    });
  });

  it('builds the reflection entry and detects it', () => {
    expect(progressReflection('logos')).toBe('/logos/progress/?reflect=1');
    expect(wantsReflection('?reflect=1')).toBe(true);
    expect(wantsReflection('?reflect=0')).toBe(false);
  });
});
