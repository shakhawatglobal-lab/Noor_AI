import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

function normalizeBasePath(raw?: string): string {
  const trimmed = (raw || '/').trim();
  if (!trimmed || trimmed === '/') return '/';
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const isGitHubActions = (env.GITHUB_ACTIONS || process.env.GITHUB_ACTIONS) === 'true';
  const defaultBase = isGitHubActions ? '/Noor_AI/' : '/';
  const basePath = normalizeBasePath(env.VITE_BASE_PATH || process.env.VITE_BASE_PATH || defaultBase);
  const baseDenylistPrefix =
    basePath === '/' ? [] : [new RegExp(`^${escapeRegExp(basePath)}(?:api|auth)/`)];

  return {
    base: basePath,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: false,
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'audio/adhan/*.mp3',
        ],
        manifest: {
          id: basePath,
          name: 'Noor AI — Islamic Companion & Verified Knowledge',
          short_name: 'Noor AI',
          description:
            'Offline-first futuristic Islamic companion for Prayer Times, Qibla, Digital Tasbih, Verified Quran, Dua, Hadith, Zakat, Hijri Calendar, and Gemini Islamic Assistant.',
          start_url: basePath,
          scope: basePath,
          display: 'standalone',
          orientation: 'portrait-primary',
          theme_color: '#040B0E',
          background_color: '#040B0E',
          categories: ['lifestyle', 'education', 'books'],
          icons: [
            {
              src: `${basePath}pwa-192x192.png`,
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: `${basePath}pwa-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
            },
            {
              src: `${basePath}pwa-maskable-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: `${basePath}icon.svg`,
              sizes: 'any',
              type: 'image/svg+xml',
            },
          ],
          shortcuts: [
            {
              name: 'Prayer Time Widget',
              short_name: 'Prayer HUD',
              description: 'Launch futuristic Islamic live Salah countdown widget',
              url: `${basePath}?widget=prayer`,
              icons: [
                {
                  src: `${basePath}pwa-192x192.png`,
                  sizes: '192x192',
                  type: 'image/png',
                },
              ],
            },
            {
              name: 'Qibla Compass',
              short_name: 'Qibla',
              description: 'Open offline Qibla direction vector compass',
              url: `${basePath}?tool=qibla`,
              icons: [
                {
                  src: `${basePath}pwa-192x192.png`,
                  sizes: '192x192',
                  type: 'image/png',
                },
              ],
            },
          ],
        },
        workbox: {
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,jpg,webp,mp3}'],
          navigateFallback: `${basePath}index.html`,
          navigateFallbackDenylist: [/^\/api\//, /^\/auth\//, ...baseDenylistPrefix],
          runtimeCaching: [
            {
              // Never cache API, authentication, or OAuth responses (same-origin OR remote Worker)
              urlPattern: /^https?:\/\/[^/]+\/(?:api|auth)\//i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'noor-google-fonts-v1',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/cdn\.islamic\.network\/quran\/audio\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'noor-quran-audio-v1',
                expiration: {
                  maxEntries: 250,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      {
        name: 'noor-html-base-assets',
        transformIndexHtml(html: string) {
          if (basePath === '/') return html;
          return html
            .replace('href="/icon.svg"', `href="${basePath}icon.svg"`)
            .replace('href="/apple-touch-icon.png"', `href="${basePath}apple-touch-icon.png"`);
        },
      },
      // Guard vite-plugin-pwa's dev HMR virtual script when DISABLE_HMR=true
      // (AI Studio disables Vite HMR WebSockets, which causes Vite 8's
      // HMRClient.send to throw SendBeforeConnectError if called).
      {
        name: 'noor-pwa-dev-hmr-guard',
        apply: 'serve',
        enforce: 'pre',
        load(id: string) {
          if (id === '\0/@vite-plugin-pwa/pwa-entry-point-loaded') {
            return 'export default function registerDevSW() {}';
          }
          return undefined;
        },
      },
      {
        name: 'noor-pwa-strip-dev-hmr-script',
        apply: 'serve',
        enforce: 'post',
        transformIndexHtml(html: string) {
          return html.replace(
            /<script id="vite-plugin-pwa:register-dev-sw"[\s\S]*?<\/script>\s*/g,
            ''
          );
        },
      },
      // Copies src/assets into dist/ and generates GitHub Pages 404.html SPA fallback
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
          const indexFile = path.resolve(distDir, 'index.html');
          const notFoundFile = path.resolve(distDir, '404.html');
          if (fs.existsSync(indexFile)) {
            fs.copyFileSync(indexFile, notFoundFile);
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
