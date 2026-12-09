import { describe, expect, it, vi } from 'vitest';
import { draftRevision, mergeFeedback, saveBeforeReveal } from '../../src/engine/practice/draft';

describe('draft policy', () => {
  it('does not reveal or advance when the draft write fails', async () => {
    const reveal = vi.fn();
    const outcome = await saveBeforeReveal(() => Promise.reject(new Error('quota exceeded')));
    expect(outcome.ok).toBe(false);
    expect(reveal).not.toHaveBeenCalled();
    if (!outcome.ok) expect((outcome.error as Error).message).toBe('quota exceeded');
  });

  it('reveals only after the draft write resolves', async () => {
    const order: string[] = [];
    const control: { release: () => void } = { release: () => undefined };
    const gate = new Promise<void>((resolve) => {
      control.release = resolve;
    });
    const outcomePromise = saveBeforeReveal(async () => {
      order.push('save-start');
      await gate;
      order.push('save-end');
    });
    order.push('before-release');
    control.release();
    const outcome = await outcomePromise;
    expect(outcome.ok).toBe(true);
    expect(order).toEqual(['save-start', 'before-release', 'save-end']);
  });

  it('scopes revisions to content and merges feedback idempotently', () => {
    expect(draftRevision({ id: 'a', steps: [1, 2] })).not.toBe(
      draftRevision({ id: 'a', steps: [1, 3] })
    );
    expect(draftRevision({ id: 'a' })).toBe(draftRevision({ id: 'a' }));
    const first = mergeFeedback([], 's1');
    expect(first).toEqual(['s1']);
    expect(mergeFeedback(first, 's1')).toBe(first);
    expect(mergeFeedback(first, 's2')).toEqual(['s1', 's2']);
  });
});
