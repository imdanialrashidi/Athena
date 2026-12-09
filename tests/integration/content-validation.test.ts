import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const tsx = path.join(root, 'node_modules', '.bin', 'tsx');

function runValidator(args: string[]): { status: number; stdout: string; stderr: string } {
  try {
    const stdout = execFileSync(tsx, ['scripts/validate-content.ts', ...args], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe']
    });
    return { status: 0, stdout, stderr: '' };
  } catch (error) {
    const failure = error as { status?: number; stdout?: string; stderr?: string };
    return {
      status: failure.status ?? 1,
      stdout: failure.stdout ?? '',
      stderr: failure.stderr ?? ''
    };
  }
}

describe('content validation CLI', () => {
  it('passes the real demo library with the full inventory', () => {
    const result = runValidator(['--inventory']);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Logos');
    expect(result.stdout).toContain(
      '| Logos | public | 13 | 520 | 1560 | 530 | 40 | 10 | 467 | 30 | 15 | 14 | 30 | 60 |'
    );
    expect(result.stdout).toContain(
      '| Midas | public | 12 | 500 | 1524 | 280 | 50 | 12 | 51 | 30 | 24 | 24 | 30 | 60 |'
    );
    expect(result.stdout).not.toContain('sample |');
  });

  it('fails on a negative fixture and reports file-level reasons', () => {
    const result = runValidator(['--root', 'tests/fixtures/invalid-content']);
    expect(result.status).not.toBe(0);
    const output = `${result.stdout}\n${result.stderr}`;
    expect(output).toContain('محتوای نامعتبر');
    expect(output).toContain('broken.source.missing');
    expect(output).toContain('گزینهٔ صحیح');
    expect(output).toContain('Invalid discriminator value');
    expect(output).toContain('content/concepts/one.md');
    // Astro loads `**/*.md`; the CLI must validate nested records too.
    expect(output).toContain('content/concepts/nested/deep.md');
    expect(output).toContain('broken.source.nested-missing');
    expect(output).toContain('content/paths.json');
    expect(output).toContain('HTML خام');
    expect(output).toContain('منتشر نشده');
    expect(output).toContain('broken.concept.missing');
    expect(output).toContain('ترتیب دسته');
  });
});
