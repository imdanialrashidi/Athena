/**
 * Repository-authored academy marks are trusted build input, but inlining them
 * with `set:html` still requires a constrained form. This allowlist rejects
 * anything outside simple static vector shapes instead of trying to strip it.
 */
const ALLOWED_TAGS = new Set([
  'svg',
  'g',
  'path',
  'circle',
  'ellipse',
  'rect',
  'line',
  'polyline',
  'polygon',
  'defs',
  'lineargradient',
  'radialgradient',
  'stop',
  'clippath',
  'mask',
  'title',
  'desc'
]);

const ALLOWED_ATTRIBUTES = new Set([
  'xmlns',
  'viewbox',
  'width',
  'height',
  'preserveaspectratio',
  'fill',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'opacity',
  'd',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'x',
  'y',
  'x1',
  'x2',
  'y1',
  'y2',
  'points',
  'offset',
  'stop-color',
  'stop-opacity',
  'gradientunits',
  'id',
  'role',
  'aria-label',
  'transform',
  'clip-path',
  'mask',
  'clip-rule'
]);

const FORBIDDEN_CONTENT = /javascript:|data:text\/html|<!ENTITY|<!DOCTYPE|<!\[CDATA\[/i;

export function assertSafeAcademyMark(source: string): string {
  const svg = source.replace(/<!--[\s\S]*?-->/g, '').trim();
  if (!/^<svg[\s>]/i.test(svg)) {
    throw new Error('نشان آکادمی باید یک SVG ایستا باشد.');
  }
  if (FORBIDDEN_CONTENT.test(svg)) {
    throw new Error('نشان آکادمی محتوای اجرایی یا موجودیت خارجی دارد.');
  }
  for (const match of svg.matchAll(/<\s*\/?\s*([a-zA-Z][\w:-]*)/g)) {
    const tag = match[1]!.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      throw new Error(`نشان آکادمی از عنصر مجاز نیست: <${tag}>`);
    }
  }
  for (const match of svg.matchAll(/\s([a-zA-Z_:][\w:.-]*)\s*=/g)) {
    const attribute = match[1]!.toLowerCase();
    if (!ALLOWED_ATTRIBUTES.has(attribute)) {
      throw new Error(`نشان آکادمی از ویژگی مجاز نیست: ${attribute}`);
    }
  }
  return svg;
}
