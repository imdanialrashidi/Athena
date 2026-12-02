import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { AstroPWAIntegration } from '@vite-pwa/astro';

function normalizeBase(value) {
  if (!value || value === '/') return '/';
  return `/${value.replace(/^\/+|\/+$/g, '')}`;
}

const base = normalizeBase(process.env.BASE_PATH);
const pwaBase = base === '/' ? '/' : `${base}/`;
const site = process.env.SITE_URL ?? 'https://imdanialrashidi.github.io';

// Static-only build: no adapter, no server runtime. Every route is generated
// by getStaticPaths so the artifact works on GitHub Pages at a non-root base.
export default defineConfig({
  site,
  base,
  output: 'static',
  trailingSlash: 'always',
  compressHTML: true,
  devToolbar: { enabled: false },
  integrations: [
    preact(),
    AstroPWAIntegration({
      base: pwaBase,
      scope: pwaBase,
      strategies: 'buildSW',
      filename: 'sw.js',
      injectRegister: false,
      registerType: 'prompt',
      manifest: {
        name: 'آتنا · موتور یادگیری',
        short_name: 'آتنا',
        description: 'موتور یادگیری محلی برای مطالعه، مرور فاصله‌دار و تمرین مهارت‌های واقعی.',
        lang: 'fa',
        dir: 'rtl',
        start_url: pwaBase,
        scope: pwaBase,
        display: 'standalone',
        background_color: '#f7f6f2',
        theme_color: '#f7f6f2',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      buildSW: {
        swSrc: 'src/sw.ts',
        globDirectory: 'dist',
        globPatterns: [
          'index.html',
          'offline/index.html',
          '_astro/**/*.{js,css,woff2}',
          'brand/**/*.svg'
        ],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024
      },
      devOptions: { enabled: false }
    })
  ],
  markdown: {
    syntaxHighlight: false
  },
  vite: {
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url))
      }
    },
    plugins: [tailwindcss()],
    build: {
      cssMinify: true
    }
  }
});
