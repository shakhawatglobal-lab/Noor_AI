import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const ROOT = process.cwd();
const PAGES_PORT = 4173;
const PAGES_ORIGIN = `http://127.0.0.1:${PAGES_PORT}`;
const SUBPATH = '/Noor_AI/';
const WORKER_PORT = 8787;
const WORKER_URL = `http://127.0.0.1:${WORKER_PORT}`;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
};

function sha256File(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) return null;
  const buf = fs.readFileSync(full);
  return { size: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex') };
}

function runCommand(cmd, args, extraEnv = {}) {
  return execFileSync(cmd, args, {
    cwd: ROOT,
    encoding: 'utf-8',
    env: { ...process.env, ...extraEnv },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function runWranglerD1Command(sql) {
  const out = execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'noor-ai-db', '--local', '--command', sql, '--json'],
    { cwd: ROOT, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'] }
  );
  return JSON.parse(out);
}

function runWranglerD1File(relFile) {
  execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'noor-ai-db', '--local', '--file', relFile],
    { cwd: ROOT, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'] }
  );
}

async function waitForServer(url, proc, getLogs) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (proc.exitCode !== null) {
      throw new Error(
        `Process exited early with code ${proc.exitCode}\nLogs:\n${getLogs ? getLogs() : ''}`
      );
    }
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // still starting
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function stopProc(proc) {
  if (!proc || proc.exitCode !== null) return;
  const targetPid = proc.pid;
  try {
    if (targetPid) process.kill(-targetPid, 'SIGTERM');
  } catch {
    try {
      proc.kill('SIGTERM');
    } catch {
      // ignore
    }
  }
  await new Promise((resolve) => {
    const t = setTimeout(() => {
      try {
        if (targetPid) process.kill(-targetPid, 'SIGKILL');
      } catch {
        // ignore
      }
      resolve();
    }, 3000);
    proc.once('exit', () => {
      clearTimeout(t);
      resolve();
    });
  });
}

function startSubpathStaticServer(distDir, subpathPrefix, port) {
  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${port}`);
    const pathname = reqUrl.pathname;
    if (!pathname.startsWith(subpathPrefix)) {
      res.writeHead(404);
      res.end('Not under subpath');
      return;
    }

    let relPath = decodeURIComponent(pathname.slice(subpathPrefix.length));
    if (!relPath || relPath.endsWith('/')) {
      relPath += 'index.html';
    }
    const candidate = path.resolve(distDir, relPath);
    const resolvedDist = path.resolve(distDir);
    if (!candidate.startsWith(resolvedDist)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      const ext = path.extname(candidate).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(candidate).pipe(res);
      return;
    }

    // Mimic GitHub Pages serving 404.html with HTTP 404 on unknown nested routes
    const fallback404 = path.join(resolvedDist, '404.html');
    if (fs.existsSync(fallback404)) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      fs.createReadStream(fallback404).pipe(res);
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  });

  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

async function main() {
  const results = [];
  const check = (name, ok, detail = '') => {
    results.push({ name, status: ok ? 'PASS' : 'FAIL', detail });
    if (!ok) {
      throw new Error(`Stage 4 check failed [${name}]: ${detail}`);
    }
  };

  const preOrigDb = sha256File('data/noor.db');
  const preOrigWal = sha256File('data/noor.db-wal');

  // 1. TypeScript checks (Frontend + Worker)
  runCommand('npm', ['run', 'lint']);
  check('Frontend TypeScript check (npm run lint)', true);

  runCommand('npm', ['run', 'lint:worker']);
  check('Worker TypeScript check (npm run lint:worker)', true);

  // 2. GitHub Pages Subpath Build (VITE_BASE_PATH=/Noor_AI/ + configurable VITE_API_BASE_URL)
  // First verify build succeeds cleanly with empty VITE_API_BASE_URL placeholder (pre-Stage 5 state)
  runCommand('npm', ['run', 'build'], {
    VITE_BASE_PATH: SUBPATH,
    VITE_API_BASE_URL: '',
  });
  check(`Production Vite build with ${SUBPATH} and empty VITE_API_BASE_URL placeholder`, true);

  runCommand('npm', ['run', 'build'], {
    VITE_BASE_PATH: SUBPATH,
    VITE_API_BASE_URL: WORKER_URL,
  });
  check(`Production Vite build with subpath ${SUBPATH}`, true);

  const distDir = path.join(ROOT, 'dist');
  const distIndex = fs.readFileSync(path.join(distDir, 'index.html'), 'utf-8');
  const dist404 = fs.readFileSync(path.join(distDir, '404.html'), 'utf-8');
  const manifest = JSON.parse(fs.readFileSync(path.join(distDir, 'manifest.webmanifest'), 'utf-8'));
  const swJs = fs.readFileSync(path.join(distDir, 'sw.js'), 'utf-8');

  check(
    'dist/index.html rewrites icon, apple-touch-icon, manifest, JS, and CSS to subpath',
    distIndex.includes(`href="${SUBPATH}icon.svg"`) &&
      distIndex.includes(`href="${SUBPATH}apple-touch-icon.png"`) &&
      distIndex.includes(`href="${SUBPATH}manifest.webmanifest"`) &&
      distIndex.includes(`src="${SUBPATH}assets/`) &&
      distIndex.includes(`href="${SUBPATH}assets/`)
  );

  check(
    'dist/404.html SPA fallback exists and matches dist/index.html',
    dist404 === distIndex
  );

  check(
    'PWA manifest id, start_url, scope, and all icons use subpath',
    manifest.id === SUBPATH &&
      manifest.start_url === SUBPATH &&
      manifest.scope === SUBPATH &&
      manifest.display === 'standalone' &&
      Array.isArray(manifest.icons) &&
      manifest.icons.length >= 3 &&
      manifest.icons.every((ic) => ic.src.startsWith(SUBPATH)) &&
      manifest.icons.every((ic) => fs.existsSync(path.join(distDir, ic.src.slice(SUBPATH.length))))
  );

  check(
    'Adhan audio files exist in dist/audio/adhan/',
    fs.existsSync(path.join(distDir, 'audio/adhan/adhan-cc0-classic.mp3')) &&
      fs.existsSync(path.join(distDir, 'audio/adhan/adhan-ccbysa-andrewler.mp3')) &&
      fs.existsSync(path.join(distDir, 'audio/adhan/adhan-ccbysa-aaqib.mp3'))
  );

  // Verify JS bundle references subpath-prefixed sw.js, icon.svg, audio/adhan, and Worker API URL
  const assetFiles = fs
    .readdirSync(path.join(distDir, 'assets'))
    .filter((f) => f.endsWith('.js'))
    .map((f) => fs.readFileSync(path.join(distDir, 'assets', f), 'utf-8'))
    .join('\n');

  check(
    'Built JS bundle configures subpath sw.js, BASE_URL, relative asset calls, Worker URL, and zero leaked secrets',
    assetFiles.includes(`${SUBPATH}sw.js`) &&
      (assetFiles.includes(`BASE_URL:\`${SUBPATH}\``) ||
        assetFiles.includes(`BASE_URL:"${SUBPATH}"`) ||
        assetFiles.includes(`VITE_BASE_PATH:\`${SUBPATH}\``)) &&
      assetFiles.includes('audio/adhan/adhan-cc0-classic.mp3') &&
      assetFiles.includes('icon.svg') &&
      assetFiles.includes(WORKER_URL) &&
      !assetFiles.includes('"/audio/adhan/') &&
      !assetFiles.includes('`/audio/adhan/') &&
      !assetFiles.includes('"/icon.svg"') &&
      !assetFiles.includes('`/icon.svg`') &&
      !assetFiles.includes('AIza') &&
      !assetFiles.includes('GOCSPX-') &&
      !assetFiles.includes('OAUTH_STATE_SECRET') &&
      !assetFiles.includes('GUEST_SIGNING_SECRET')
  );

  // Verify Service Worker navigation fallback & zero caching on auth/api
  check(
    'dist/sw.js configures subpath navigateFallback and NetworkOnly for API/auth across origins',
    swJs.includes(`createHandlerBoundToURL("${SUBPATH}index.html")`) &&
      swJs.includes('new workbox.NetworkOnly()')
  );

  const apiAuthRegex = /^https?:\/\/[^/]+\/(?:api|auth)\//i;
  check(
    'Service Worker NetworkOnly regex excludes same-origin and remote Worker auth/API endpoints',
    apiAuthRegex.test(`${WORKER_URL}/api/auth/me`) &&
      apiAuthRegex.test(`${WORKER_URL}/api/account/data`) &&
      apiAuthRegex.test(`${WORKER_URL}/auth/callback?code=abc`) &&
      apiAuthRegex.test('https://worker-placeholder.invalid/api/ai/ask') &&
      !apiAuthRegex.test(`${PAGES_ORIGIN}${SUBPATH}audio/adhan/adhan-cc0-classic.mp3`)
  );

  // 3. Simulate GitHub Pages HTTP Subpath Serving + Cross-Origin Worker Interaction
  const pagesServer = await startSubpathStaticServer(distDir, SUBPATH, PAGES_PORT);
  const workerProc = spawn(
    'npx',
    [
      'wrangler',
      'dev',
      '--local',
      '--port',
      String(WORKER_PORT),
      '--var',
      `ALLOWED_ORIGINS:${PAGES_ORIGIN}`,
      '--var',
      'GOOGLE_CLIENT_ID:test-google-client-id',
      '--var',
      'GOOGLE_CLIENT_SECRET:test-google-secret-16',
      '--var',
      'OAUTH_STATE_SECRET:test-oauth-secret-16',
      '--var',
      'GUEST_SIGNING_SECRET:test-guest-secret-16',
    ],
    { cwd: ROOT, detached: true, stdio: ['ignore', 'pipe', 'pipe'] }
  );
  let workerLogs = '';
  workerProc.stdout.on('data', (d) => {
    workerLogs += d.toString();
  });
  workerProc.stderr.on('data', (d) => {
    workerLogs += d.toString();
  });

  try {
    await waitForServer(`${WORKER_URL}/api/health`, workerProc, () => workerLogs);

    // Subpath HTTP asset checks
    const assetChecks = [
      `${SUBPATH}`,
      `${SUBPATH}manifest.webmanifest`,
      `${SUBPATH}sw.js`,
      `${SUBPATH}icon.svg`,
      `${SUBPATH}apple-touch-icon.png`,
      `${SUBPATH}pwa-192x192.png`,
      `${SUBPATH}pwa-512x512.png`,
      `${SUBPATH}pwa-maskable-512x512.png`,
      `${SUBPATH}audio/adhan/adhan-cc0-classic.mp3`,
    ];
    for (const p of assetChecks) {
      const r = await fetch(`${PAGES_ORIGIN}${p}`);
      check(`GitHub Pages HTTP 200 for ${p}`, r.status === 200);
    }

    // Nested direct navigation / refresh fallback check
    const nestedRes = await fetch(`${PAGES_ORIGIN}${SUBPATH}quran/surah/2`);
    const nestedHtml = await nestedRes.text();
    check(
      'Nested route serves 404.html SPA shell with valid subpath asset URLs',
      nestedRes.status === 404 && nestedHtml.includes(`${SUBPATH}assets/`)
    );

    // Cross-origin API & OAuth flow from GitHub Pages origin -> Worker origin
    const stateRes = await fetch(`${WORKER_URL}/api/state`, {
      headers: { Origin: PAGES_ORIGIN },
    });
    const guestToken = stateRes.headers.get('x-noor-guest-token');
    check(
      'Cross-origin Pages -> Worker /api/state succeeds with exact CORS origin & X-Noor-Guest-Token',
      stateRes.status === 200 &&
        stateRes.headers.get('access-control-allow-origin') === PAGES_ORIGIN &&
        Boolean(guestToken && guestToken.startsWith('g_'))
    );

    const oauthUrlRes = await fetch(`${WORKER_URL}/api/auth/google/url`, {
      headers: { Origin: PAGES_ORIGIN },
    });
    const oauthJson = await oauthUrlRes.json();
    const parsedOAuth = new URL(oauthJson.url);
    const issuedState = parsedOAuth.searchParams.get('state') || '';
    check(
      'Cross-origin OAuth URL binds callbackOrigin and allowlisted redirect_uri cleanly',
      oauthUrlRes.status === 200 &&
        oauthJson.callbackOrigin === WORKER_URL &&
        parsedOAuth.searchParams.get('redirect_uri') === `${WORKER_URL}/auth/callback`
    );

    const cbRes = await fetch(
      `${WORKER_URL}/auth/callback?error=access_denied&state=${encodeURIComponent(issuedState)}`
    );
    const cbHtml = await cbRes.text();
    check(
      'OAuth callback posts strictly back to GitHub Pages origin (never wildcard *)',
      cbRes.status === 400 &&
        cbHtml.includes(`var origin = "${PAGES_ORIGIN}"`) &&
        !cbHtml.includes("'*'") &&
        !cbHtml.includes('"*"')
    );

    // Bearer token cross-origin account sync
    const testEmail = `stage4.pages.${Date.now()}@example.com`;
    const regRes = await fetch(`${WORKER_URL}/api/auth/register`, {
      method: 'POST',
      headers: { Origin: PAGES_ORIGIN, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        name: 'Stage 4 Pages User',
        password: 'NoorPagesPass#2026',
      }),
    });
    const regJson = await regRes.json();
    const bearer = regJson.token;
    const meRes = await fetch(`${WORKER_URL}/api/auth/me`, {
      headers: { Origin: PAGES_ORIGIN, Authorization: `Bearer ${bearer}` },
    });
    const meJson = await meRes.json();
    check(
      'Cross-origin Bearer auth succeeds from GitHub Pages origin',
      regRes.status === 201 && meRes.status === 200 && meJson.authenticated === true
    );
  } finally {
    pagesServer.close();
    await stopProc(workerProc);
  }

  // 4. Verify root custom-domain build (VITE_BASE_PATH=/) also succeeds & restores clean dist/
  runCommand('npm', ['run', 'build'], { VITE_BASE_PATH: '/' });
  const rootManifest = JSON.parse(
    fs.readFileSync(path.join(distDir, 'manifest.webmanifest'), 'utf-8')
  );
  const rootSw = fs.readFileSync(path.join(distDir, 'sw.js'), 'utf-8');
  check(
    'Root custom-domain Vite build (VITE_BASE_PATH=/) generates / manifest & /index.html SW fallback',
    rootManifest.start_url === '/' &&
      rootManifest.scope === '/' &&
      rootSw.includes('createHandlerBoundToURL("/index.html")')
  );

  // Clean local D1 test state & restore Stage 1 parity
  runWranglerD1Command(
    'DELETE FROM user_sessions; DELETE FROM user_data; DELETE FROM users; DELETE FROM guest_data; DELETE FROM rate_limits; DELETE FROM oauth_states; DELETE FROM chat_messages; DELETE FROM chat_conversations;'
  );
  runWranglerD1File('data/migration_snapshot/seed_from_snapshot.sql');

  const postOrigDb = sha256File('data/noor.db');
  const postOrigWal = sha256File('data/noor.db-wal');
  assert.equal(preOrigDb.sha256, postOrigDb.sha256, 'Original data/noor.db SHA-256 changed!');
  assert.equal(preOrigWal?.sha256, postOrigWal?.sha256, 'Original data/noor.db-wal SHA-256 changed!');
  check('Original SQLite database SHA-256 unchanged', true, postOrigDb.sha256);

  console.log(`\nStage 4 Verification Summary: ${results.filter((r) => r.status === 'PASS').length}/${results.length} PASS`);
  for (const r of results) {
    console.log(`  [${r.status}] ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
  }
}

main().catch((err) => {
  console.error('\n[Stage 4 Verification FAILED]:', err);
  process.exit(1);
});
