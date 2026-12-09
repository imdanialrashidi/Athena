/**
 * Lighthouse metrics are gated independently, so each must get its own median.
 * Selecting the row with the median performance score and reusing its LCP/CLS
 * would let one metric's ranking decide another metric's value.
 */
export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle];
  return (sorted[middle - 1] + sorted[middle]) / 2;
}

export function summarizeRuns(runs) {
  const metric = (key) => median(runs.map((run) => run[key]));
  return {
    runs: runs.length,
    performance: metric('performance'),
    accessibility: metric('accessibility'),
    lcp: metric('lcp'),
    cls: metric('cls'),
    tbt: metric('tbt')
  };
}

export function evaluatePerformanceGates(summary) {
  return summary.performance >= 95 && summary.lcp <= 2500 && summary.cls <= 0.1;
}
