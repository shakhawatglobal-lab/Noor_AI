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

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const isGitHubActions = (env.GITHUB_ACTIONS || process.env.GITHUB_ACTIONS) === 'true';
  const defaultBase = isGitHubActions ? '/Noor_AI/' : '/';
  const basePath = normalizeBasePath(env.VITE_BASE_PATH || process.env.VITE_BASE_PATH || defaultBase);
  const baseDenylistPrefix =
    basePath === '/' ? [] : [new RegExp(`^${escapeRegExp(basePath)}(?:api|auth)/`)];

  return {
    base: basePath,
    define: {
      __QALB_IS_BUILD__: JSON.stringify(command === 'build'),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: false,
        manifest: {
          id: basePath,
          name: 'QALB',
          short_name: 'QALB',
          description: 'Your Complete Islamic Companion',
          start_url: basePath,
          scope: basePath,
          display: 'standalone',
          orientation: 'portrait-primary',
          theme_color: '#092B67',
          background_color: '#FDFBF7',
          categories: ['lifestyle', 'education', 'books'],
          icons: [
            {
              src: `${basePath}pwa-192x192.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${basePath}pwa-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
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
              purpose: 'any',
            },
          ],
          shortcuts: [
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
          cacheId: 'qalb-pwa-v5',
          importScripts: ['push-sw.js'],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,mjs,css,html,ico,png,svg,woff2,jpg,jpeg,webp,mp3,wasm}'],
          globIgnores: [
            'assets/aistudio/**',
            'audio/adhan/**',
            '**/*.pdf',
            'pdfjs/wasm/quickjs-eval.*',
            'pdfjs/wasm/*_nowasm_fallback.js',
            'assets/vendor-three-*.js',
            'assets/three.module-*.js',
            'assets/MoonDetailView-*.js',
            'assets/Tasbih3DView-*.js',
            'vapid-generator.html',
            '404.html',
          ],
          navigateFallback: `${basePath}index.html`,
          navigateFallbackDenylist: [
            /^\/api\//,
            /^\/auth\//,
            /^\/sw\.js$/,
            /^\/push-sw\.js$/,
            /^\/workbox-/,
            /\/assets\/aistudio\//,
            /\.pdf$/i,
            ...baseDenylistPrefix,
          ],
          runtimeCaching: [
            {
              // Never cache API, authentication, or OAuth responses (same-origin OR remote Worker)
              urlPattern: /^https?:\/\/[^/]+\/(?:api|auth)\//i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /\/pdfjs\/(?:wasm|standard_fonts|cmaps)\//i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'qalb-pdfjs-runtime-v2',
                expiration: {
                  maxEntries: 250,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'qalb-google-fonts-css-v3',
                expiration: {
                  maxEntries: 15,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'qalb-google-fonts-webfonts-v3',
                expiration: {
                  maxEntries: 80,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              // Let HTML5 audio handle HTTP 206 range streaming directly on external CDNs;
              // explicit offline recitation caching is managed safely in CacheStorage via offlineQuran.ts.
              urlPattern:
                /^https:\/\/(?:verses\.quran\.foundation|everyayah\.com|cdn\.islamic\.network)\/.*/i,
              handler: 'NetworkOnly',
            },
            {
              // Only user-downloaded Adhan recordings cached via CacheStorage ('noor-adhan-offline-v1') are stored offline
              urlPattern: /\/audio\/adhan\/.*\.mp3$/i,
              handler: 'NetworkOnly',
            },
            {
              // Runtime cache lazy 3D chunks (Three.js, 3D Moon, 3D Tasbih) after first use to keep initial precache lightweight.
              // Only cache verified HTTP 200 JavaScript responses so HTML SPA fallbacks can never poison the cache.
              urlPattern:
                /\/assets\/(?:vendor-three|three\.module|MoonDetailView|Tasbih3DView|tasbih-audio)-.*\.(?:js|mjs)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'qalb-lazy-3d-v2',
                expiration: {
                  maxEntries: 24,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                plugins: [
                  {
                    cacheWillUpdate: async ({ response }: { response: Response }) => {
                      if (!response || response.status !== 200) return null;
                      const contentType = response.headers.get('content-type') || '';
                      if (!/(?:javascript|ecmascript)/i.test(contentType)) {
                        return null;
                      }
                      return response;
                    },
                  },
                ],
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
      {
        name: 'noor-html-base-assets',
        transformIndexHtml(html: string) {
          if (basePath === '/') return html;
          return html
            .replaceAll('href="/favicon.ico"', `href="${basePath}favicon.ico"`)
            .replaceAll('href="/pwa-192x192.png"', `href="${basePath}pwa-192x192.png"`)
            .replaceAll('href="/pwa-512x512.png"', `href="${basePath}pwa-512x512.png"`)
            .replaceAll('href="/icon.svg"', `href="${basePath}icon.svg"`)
            .replaceAll('href="/apple-touch-icon.png"', `href="${basePath}apple-touch-icon.png"`);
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
      // Serves & bundles pdfjs-dist runtime assets (wasm, standard_fonts, cmaps) for offline JPX/JBIG2 PDF rendering
      {
        name: 'noor-pdfjs-runtime-assets',
        configureServer(server) {
          const pdfjsRoot = path.resolve(__dirname, 'node_modules/pdfjs-dist');
          const allowedDirs = ['wasm', 'standard_fonts', 'cmaps'] as const;
          const mimeTypes: Record<string, string> = {
            '.wasm': 'application/wasm',
            '.js': 'application/javascript; charset=utf-8',
            '.mjs': 'application/javascript; charset=utf-8',
            '.bcmap': 'application/octet-stream',
            '.ttf': 'font/ttf',
            '.pfb': 'application/octet-stream',
          };

          server.middlewares.use((req, res, next) => {
            const rawUrl = (req.url || '').split('?')[0];
            const stripped =
              basePath !== '/' && rawUrl.startsWith(basePath)
                ? `/${rawUrl.slice(basePath.length)}`
                : rawUrl;
            const match = /^\/pdfjs\/(wasm|standard_fonts|cmaps)\/(.+)$/.exec(stripped);
            if (!match) {
              next();
              return;
            }
            const subDir = match[1] as (typeof allowedDirs)[number];
            if (!allowedDirs.includes(subDir)) {
              next();
              return;
            }
            const relFile = decodeURIComponent(match[2]).replace(/^\/+/, '');
            const baseDir = path.resolve(pdfjsRoot, subDir);
            const resolved = path.resolve(baseDir, relFile);
            if (!resolved.startsWith(`${baseDir}${path.sep}`) || !fs.existsSync(resolved)) {
              res.statusCode = 404;
              res.end('Not found');
              return;
            }
            const ext = path.extname(resolved).toLowerCase();
            res.setHeader('Content-Type', mimeTypes[ext] || 'application/octet-stream');
            res.setHeader('Cache-Control', 'public, max-age=86400');
            fs.createReadStream(resolved).pipe(res);
          });
        },
        writeBundle() {
          const distDir = path.resolve(__dirname, 'dist');
          const pdfjsRoot = path.resolve(__dirname, 'node_modules/pdfjs-dist');
          for (const subDir of ['wasm', 'standard_fonts', 'cmaps'] as const) {
            const srcDir = path.join(pdfjsRoot, subDir);
            const destDir = path.join(distDir, 'pdfjs', subDir);
            if (fs.existsSync(srcDir)) {
              fs.cpSync(srcDir, destDir, { recursive: true, force: true });
            }
          }
        },
      },
      // Copies src/assets in writeBundle (before Workbox precache scan) and generates 404.html + install/index.html
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        writeBundle() {
          const distDir = path.resolve(__dirname, 'dist');
          // Copy only actively referenced src/assets/covers (skipping unused src/assets/images ~2.4 MB)
          const srcCovers = path.resolve(__dirname, 'src/assets/covers');
          const distCovers = path.resolve(distDir, 'src/assets/covers');
          if (fs.existsSync(distDir) && fs.existsSync(srcCovers)) {
            fs.cpSync(srcCovers, distCovers, { recursive: true, force: true });
          }

          // Prune unreferenced AI Studio attachments from dist/assets/aistudio while preserving active offline PDF & logo fallback
          const distAistudio = path.resolve(distDir, 'assets/aistudio');
          const keptAistudioFiles = new Set([
            'Nurani_Quran_LQ_QA_9b9d23d4.pdf',
            'F6551C56-D5E6-400C-A36F-C0DA85672091_5e09658a.png',
          ]);
          if (fs.existsSync(distAistudio)) {
            for (const entry of fs.readdirSync(distAistudio)) {
              if (!keptAistudioFiles.has(entry)) {
                fs.rmSync(path.join(distAistudio, entry), { recursive: true, force: true });
              }
            }
          }
        },
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const indexFile = path.resolve(distDir, 'index.html');
          const notFoundFile = path.resolve(distDir, '404.html');
          if (fs.existsSync(indexFile)) {
            fs.copyFileSync(indexFile, notFoundFile);

            const rawHtml = fs.readFileSync(indexFile, 'utf8');
            const installTitle = 'Install QALB — Universal App Installation Center';
            const installDesc =
              'Install QALB directly on Android, iPhone / iOS, or Windows PC for instant access to Quran, Prayer Times, Qibla compass, and your offline Islamic companion.';
            const rawSiteUrl = (
              env.VITE_PUBLIC_SITE_URL ||
              process.env.VITE_PUBLIC_SITE_URL ||
              'https://shakhawatglobal-lab.github.io/Noor_AI'
            )
              .trim()
              .replace(/\/+$/, '');
            const canonicalInstallUrl = `${rawSiteUrl}/install/`;

            const installHtml = rawHtml
              .replace(/<title>[\s\S]*?<\/title>/i, `<title>${installTitle}</title>`)
              .replace(
                /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
                `<meta name="description" content="${installDesc}" />`
              )
              .replace(
                /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
                `<meta property="og:title" content="${installTitle}" />`
              )
              .replace(
                /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
                `<meta property="og:description" content="${installDesc}" />`
              )
              .replace(
                '</head>',
                `  <meta property="og:url" content="${canonicalInstallUrl}" />\n    <link rel="canonical" href="${canonicalInstallUrl}" />\n  </head>`
              );

            const installDir = path.resolve(distDir, 'install');
            fs.mkdirSync(installDir, { recursive: true });
            fs.writeFileSync(path.join(installDir, 'index.html'), installHtml, 'utf8');
          }
        },
      },
    ],
    build: {
      chunkSizeWarningLimit: 600,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
              { name: 'vendor-icons', test: /node_modules[\\/]lucide-react[\\/]/ },
              { name: 'vendor-motion', test: /node_modules[\\/](motion|framer-motion)[\\/]/ },
              { name: 'vendor-three', test: /node_modules[\\/]three[\\/]/ },
              { name: 'vendor-pdfjs', test: /node_modules[\\/]pdfjs-dist[\\/]/ },
              { name: 'vendor-adhan', test: /node_modules[\\/]adhan[\\/]/ },
              { name: 'vendor-qr', test: /node_modules[\\/]qrcode[\\/]/ },
              { name: 'tasbih-audio', test: /src[\\/]utils[\\/]tasbihAudio\.ts$/ },
            ],
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
      dedupe: ['react', 'react-dom'],
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'lucide-react',
        'three',
        'three/examples/jsm/controls/OrbitControls.js',
        'three/examples/jsm/environments/RoomEnvironment.js',
        'adhan',
        'pdfjs-dist',
        'qrcode',
        '@capacitor/core',
      ],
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
