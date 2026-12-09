import { describe, expect, it } from 'vitest';
import { shortcutsAllowed, type ShortcutEventLike } from '../../src/lib/keyboard';

const base: ShortcutEventLike = {};

describe('session shortcut ownership', () => {
  it('allows a plain key when the page owns the foreground', () => {
    expect(shortcutsAllowed(base, { dialogOpen: false, editable: false })).toBe(true);
  });

  it('yields to an open dialog and to editable targets', () => {
    expect(shortcutsAllowed(base, { dialogOpen: true, editable: false })).toBe(false);
    expect(shortcutsAllowed(base, { dialogOpen: false, editable: true })).toBe(false);
  });

  it('ignores handled, repeated, composing and modified keys', () => {
    expect(
      shortcutsAllowed({ defaultPrevented: true }, { dialogOpen: false, editable: false })
    ).toBe(false);
    expect(shortcutsAllowed({ repeat: true }, { dialogOpen: false, editable: false })).toBe(false);
    expect(shortcutsAllowed({ isComposing: true }, { dialogOpen: false, editable: false })).toBe(
      false
    );
    expect(shortcutsAllowed({ ctrlKey: true }, { dialogOpen: false, editable: false })).toBe(false);
    expect(shortcutsAllowed({ metaKey: true }, { dialogOpen: false, editable: false })).toBe(false);
    expect(shortcutsAllowed({ altKey: true }, { dialogOpen: false, editable: false })).toBe(false);
  });
});
