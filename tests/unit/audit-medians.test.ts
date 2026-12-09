import { describe, expect, it } from 'vitest';
import { evaluatePerformanceGates, median, summarizeRuns } from '../../scripts/lib/stats.mjs';

describe('performance audit medians', () => {
  it('computes per-metric medians instead of selecting one run', () => {
    const runs = [
      { performance: 99, accessibility: 100, lcp: 1800, cls: 0.02, tbt: 20 },
      { performance: 90, accessibility: 100, lcp: 2400, cls: 0.04, tbt: 30 },
      { performance: 92, accessibility: 100, lcp: 2600, cls: 0.03, tbt: 25 }
    ];
    const summary = summarizeRuns(runs);
    expect(summary.performance).toBe(92);
    expect(summary.lcp).toBe(2400);
    // The median performance run (90) is not the median LCP run (2400).
    expect(summary.performance).not.toBe(runs[1]!.performance);
    expect(summary.lcp).not.toBe(runs[0]!.lcp);
    expect(summary.cls).toBeCloseTo(0.03);
    // Median performance 92 is below the gate even though one run scored 99.
    expect(evaluatePerformanceGates(summary)).toBe(false);
    const passing = runs.map((run) => ({ ...run, performance: 99 }));
    expect(evaluatePerformanceGates(summarizeRuns(passing))).toBe(true);
    // A slow median LCP fails independently of a perfect performance score.
    expect(
      evaluatePerformanceGates(summarizeRuns(passing.map((run) => ({ ...run, lcp: 2600 }))))
    ).toBe(false);
  });

  it('averages the middle pair for an even sample', () => {
    expect(median([1, 3])).toBe(2);
    expect(median([5])).toBe(5);
    expect(median([])).toBeNull();
  });
});
