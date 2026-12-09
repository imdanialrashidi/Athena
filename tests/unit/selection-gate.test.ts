import { describe, expect, it } from 'vitest';
import { SelectionGate } from '../../src/lib/selection-gate';

describe('file selection gate', () => {
  it('lets the newest selection win even when reads complete out of order', () => {
    const gate = new SelectionGate();
    const first = gate.begin();
    const second = gate.begin();
    // File B completes first, then A arrives late.
    expect(gate.isCurrent(second)).toBe(true);
    expect(gate.isCurrent(first)).toBe(false);
    expect(gate.isCurrent(second)).toBe(true);
  });

  it('invalidates the current selection when the target changes', () => {
    const gate = new SelectionGate();
    const token = gate.begin();
    expect(gate.isCurrent(token)).toBe(true);
    gate.invalidate();
    expect(gate.isCurrent(token)).toBe(false);
  });
});
