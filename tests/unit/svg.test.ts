import { describe, expect, it } from 'vitest';
import { assertSafeAcademyMark } from '../../src/engine/content/svg';

const SAFE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="نشان">
  <path d="M10 17h13" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>
  <circle cx="32" cy="32" r="2.6" fill="currentColor"/>
</svg>`;

describe('academy mark allowlist', () => {
  it('accepts the constrained static SVG form used by academies', () => {
    expect(assertSafeAcademyMark(SAFE)).toContain('<svg');
  });

  it.each([
    ['script', '<svg><script>alert(1)</script></svg>'],
    ['event handler', '<svg><path d="M0 0" onload="alert(1)"/></svg>'],
    ['foreignObject', '<svg><foreignObject><div>x</div></foreignObject></svg>'],
    ['style attribute', '<svg><path d="M0 0" style="background:url(x)"/></svg>'],
    ['external use', '<svg><use xlink:href="https://evil.example/x.svg#a"/></svg>'],
    ['iframe', '<svg><iframe src="https://evil.example"/></svg>'],
    ['entity declaration', '<!DOCTYPE svg><svg><path d="M0 0"/></svg>']
  ])('rejects %s', (_name, source) => {
    expect(() => assertSafeAcademyMark(source)).toThrow();
  });
});
