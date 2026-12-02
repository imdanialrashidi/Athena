import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const baseUrl = args.includes('--base-url')
  ? (args[args.indexOf('--base-url') + 1] ?? 'http://127.0.0.1:4173/athena/')
  : 'http://127.0.0.1:4173/athena/';
const outDir = path.resolve(
  args.includes('--out')
    ? (args[args.indexOf('--out') + 1] ?? 'artifacts/screenshots')
    : 'artifacts/screenshots'
);
const widths = [320, 390, 768, 1024, 1440];
const themes = ['light', 'dark'] as const;
const pages = [
  { name: 'today-logos', path: 'logos/' },
  { name: 'library-logos', path: 'logos/learn/' },
  { name: 'category-logos', path: 'logos/learn/category/logic/' },
  { name: 'concept-logos', path: 'logos/learn/concept/argument/' },
  { name: 'review-logos', path: 'logos/review/' },
  { name: 'practice-logos', path: 'logos/practice/' },
  { name: 'progress-logos', path: 'logos/progress/' },
  { name: 'settings-logos', path: 'logos/settings/' },
  { name: 'search-logos', path: 'logos/search/' },
  { name: 'evidence-logos', path: 'logos/evidence/' },
  { name: 'playbook-logos', path: 'logos/playbook/' },
  { name: 'compare-logos', path: 'logos/learn/compare/causation-vs-statistics/' },
  { name: 'source-logos', path: 'logos/evidence/sep-argument/' },
  { name: 'path-logos', path: 'logos/learn/path/reasoning/' }
];

await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const manifest = [];
try {
  for (const theme of themes) {
    for (const width of widths) {
      const context = await browser.newContext({
        viewport: { width, height: width <= 390 ? 844 : width <= 768 ? 1024 : 1000 },
        deviceScaleFactor: 1,
        colorScheme: theme
      });
      await context.addInitScript((value) => {
        try {
          localStorage.setItem('athena:theme', value);
        } catch {
          /* ignore */
        }
      }, theme);
      const page = await context.newPage();
      for (const item of pages) {
        const url = new URL(item.path, baseUrl).toString();
        await page.goto(url, { waitUntil: 'networkidle' });
        await page.waitForTimeout(450);
        const file = path.join(outDir, `${item.name}-${width}-${theme}.png`);
        await page.screenshot({ path: file, fullPage: true });
        manifest.push({ name: item.name, width, theme, url, file });
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
}
await writeFile(path.join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`captured ${manifest.length} screenshots in ${outDir}`);
