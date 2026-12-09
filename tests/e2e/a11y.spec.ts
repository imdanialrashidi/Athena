import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const keyPages = [
  { name: 'hub', path: '' },
  { name: 'today', path: 'logos/' },
  { name: 'midas today', path: 'midas/' },
  { name: 'library', path: 'logos/learn/' },
  { name: 'category', path: 'logos/learn/category/logic/' },
  { name: 'concept', path: 'logos/learn/concept/argument/' },
  { name: 'review', path: 'logos/review/' },
  { name: 'practice', path: 'logos/practice/' },
  { name: 'progress', path: 'logos/progress/' },
  { name: 'settings', path: 'logos/settings/' },
  { name: 'search', path: 'logos/search/' },
  { name: 'evidence', path: 'logos/evidence/' },
  { name: 'evidence detail', path: 'logos/evidence/sep-argument/' },
  { name: 'playbook', path: 'logos/playbook/' },
  { name: 'playbook detail', path: 'logos/playbook/reconstruct-argument/' },
  { name: 'comparison', path: 'logos/learn/compare/causation-vs-statistics/' },
  { name: 'path', path: 'logos/learn/path/everyday-ethics/' },
  { name: 'dossier', path: 'logos/dossier/free-speech-limits/' },
  { name: 'challenges', path: 'logos/challenges/' },
  { name: 'scenario', path: 'logos/practice/news-claim/' }
];

for (const theme of ['light', 'dark'] as const) {
  test.describe(`accessibility (${theme})`, () => {
    test.use({ colorScheme: theme });
    for (const item of keyPages) {
      test(`${item.name} has no serious axe violations`, async ({ page }) => {
        await page.goto(item.path);
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(600);
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        if (results.violations.length > 0) {
          console.error(
            JSON.stringify(
              results.violations.map((violation) => ({
                id: violation.id,
                impact: violation.impact,
                help: violation.help,
                nodes: violation.nodes.map((node) => ({
                  target: node.target,
                  summary: node.failureSummary
                }))
              })),
              null,
              2
            )
          );
        }
        expect(results.violations).toEqual([]);
      });
    }
  });
}

test('library level filter updates the visible count and pressed state', async ({ page }) => {
  await page.goto('logos/learn/');
  const count = page.locator('[data-visible-count]');
  await expect(count).toBeVisible({ timeout: 20_000 });
  const before = await count.innerText();
  const level = page.getByRole('button', { name: 'مقدماتی', exact: true });
  await level.click();
  await expect(level).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'همه', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false'
  );
  await expect(count).not.toHaveText(before);
});

test.describe('responsive composition', () => {
  for (const width of [320, 390, 768, 1024, 1440]) {
    test(`no horizontal page overflow at ${width}px`, async ({ page }) => {
      for (const item of keyPages) {
        await page.setViewportSize({ width, height: width <= 390 ? 844 : 1000 });
        await page.goto(item.path);
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(250);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        );
        expect(overflow, `${item.name} at ${width}px`).toBeLessThanOrEqual(1);
      }
    });
  }
});
