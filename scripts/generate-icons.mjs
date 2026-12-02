import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const source = await readFile(new URL('../src/assets/brand/icon-source.svg', import.meta.url));
const iconDir = fileURLToPath(new URL('../public/icons', import.meta.url));
await mkdir(iconDir, { recursive: true });

const outputs = [
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['apple-touch-icon.png', 180],
  ['favicon-32.png', 32]
];

for (const [name, size] of outputs) {
  await sharp(source).resize(size, size).png({ compressionLevel: 9 }).toFile(`${iconDir}/${name}`);
}

// Maskable icons need extra safe area inside the same artwork.
const pad = 88;
const inner = 512 - pad * 2;
const base = await sharp(source).resize(inner, inner).png().toBuffer();
await sharp({
  create: { width: 512, height: 512, channels: 4, background: '#101114' }
})
  .composite([{ input: base, left: pad, top: pad }])
  .png({ compressionLevel: 9 })
  .toFile(`${iconDir}/icon-maskable-512.png`);

console.log('Generated PWA icons in public/icons');
