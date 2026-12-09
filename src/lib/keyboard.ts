/**
 * Session shortcuts only belong to the page when no dialog owns the foreground
 * and the user is not editing. Modifiers, key repeat and IME composition are
 * never treated as a shortcut.
 */
export interface ShortcutGuardContext {
  dialogOpen: boolean;
  editable: boolean;
}

export interface ShortcutEventLike {
  defaultPrevented?: boolean;
  repeat?: boolean;
  isComposing?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
}

export function shortcutsAllowed(event: ShortcutEventLike, context: ShortcutGuardContext): boolean {
  if (context.dialogOpen || context.editable) return false;
  if (event.defaultPrevented || event.repeat || event.isComposing) return false;
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  return true;
}
