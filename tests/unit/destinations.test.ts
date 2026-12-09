import { describe, expect, it } from 'vitest';
import { bookmarkHref, contentDestination } from '../../src/lib/destinations';

const sources = {
  exercises: [{ id: 'logos.exercise.one' }, { id: 'logos.exercise.two' }],
  scenarios: [{ id: 'logos.scenario.news-claim', slug: 'news-claim' }]
};

describe('stored-content destinations', () => {
  it('replays a current exercise through the practice entry', () => {
    const destination = contentDestination('logos', 'logos.exercise.two', sources);
    expect(destination.kind).toBe('practice');
    if (destination.kind !== 'practice') return;
    expect(destination.href).toContain('practice/?exercise=logos.exercise.two');
  });

  it('opens a standalone scenario on its own route', () => {
    const destination = contentDestination('logos', 'logos.scenario.news-claim', sources);
    expect(destination).toEqual({
      kind: 'scenario',
      href: expect.stringContaining('practice/news-claim/'),
      label: 'دیدن سناریو'
    });
  });

  it('keeps removed items as archived history instead of a dead link', () => {
    const destination = contentDestination('logos', 'logos.removed.item', sources);
    expect(destination).toEqual({ kind: 'archived', label: 'از محتوای فعلی حذف شده' });
  });

  it('resolves bookmarks by stable content id and reports retired ones', () => {
    expect(
      bookmarkHref({ 'logos.concept.one': 'logos/learn/concept/one/' }, 'logos.concept.one')
    ).toBe('logos/learn/concept/one/');
    expect(bookmarkHref({}, 'logos.concept.one')).toBeNull();
    expect(bookmarkHref(undefined, 'x')).toBeNull();
  });
});
