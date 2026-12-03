import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const WORKER_PORT = 8787;
const BASE_URL = `http://127.0.0.1:${WORKER_PORT}`;
const OAUTH_PORT = 8789;
const OAUTH_URL = `http://127.0.0.1:${OAUTH_PORT}`;
const BENCH_PORT = 8788;
const BENCH_URL = `http://127.0.0.1:${BENCH_PORT}`;
const ALLOWED_ORIGIN = 'http://localhost:3000';
const DISALLOWED_ORIGIN = 'https://evil-untrusted-site.example';

function sha256File(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) return null;
  const buf = fs.readFileSync(full);
  return { size: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex') };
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
        `Wrangler process exited early with code ${proc.exitCode}\nLogs:\n${getLogs ? getLogs() : ''}`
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
  throw new Error(`Timed out waiting for ${url}\nLogs:\n${getLogs ? getLogs() : ''}`);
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
        try {
          proc.kill('SIGKILL');
        } catch {
          // ignore
        }
      }
      resolve();
    }, 3000);
    proc.once('exit', () => {
      clearTimeout(t);
      resolve();
    });
  });
}

async function req(pathname, opts = {}) {
  const headers = new Headers(opts.headers || {});
  if (opts.origin !== undefined) {
    if (opts.origin) headers.set('Origin', opts.origin);
  } else {
    headers.set('Origin', ALLOWED_ORIGIN);
  }
  const hasPayload = opts.rawBody !== undefined || opts.body !== undefined;
  if (hasPayload && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(`${opts.baseUrl || BASE_URL}${pathname}`, {
    method: opts.method || 'GET',
    headers,
    body:
      opts.rawBody !== undefined
        ? opts.rawBody
        : opts.body !== undefined
          ? JSON.stringify(opts.body)
          : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // non-JSON (e.g., HTML or 204)
  }
  return { res, text, json };
}

async function benchmarkCryptoInWorkerd() {
  const benchFile = path.join(ROOT, '.wrangler', 'bench_crypto_worker.ts');
  fs.mkdirSync(path.dirname(benchFile), { recursive: true });
  fs.writeFileSync(
    benchFile,
    `
import { scrypt } from 'node:crypto';
import { hashPassword, verifyPassword, verifyLegacyScrypt } from '../worker/auth.ts';

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/health') return new Response('ok');
    if (url.pathname === '/bench') {
      const pw = 'NoorBenchmarkPass!2026';
      const legacySalt = '0123456789abcdef0123456789abcdef';
      const legacyHash = await new Promise<string>((resolve, reject) => {
        scrypt(pw, legacySalt, 64, { N: 16384, r: 8, p: 1 }, (err, key) => {
          if (err) reject(err);
          else resolve(key.toString('hex'));
        });
      });
      const pbk = await hashPassword(pw);

      await verifyLegacyScrypt(pw, legacySalt, legacyHash);
      await verifyPassword(pw, pbk.salt, pbk.hash);

      const scryptSamples: number[] = [];
      for (let i = 0; i < 5; i++) {
        const t0 = performance.now();
        const ok = await verifyLegacyScrypt(pw, legacySalt, legacyHash);
        const t1 = performance.now();
        if (!ok) throw new Error('scrypt mismatch');
        scryptSamples.push(Number((t1 - t0).toFixed(3)));
      }

      const pbkdf2Samples: number[] = [];
      for (let i = 0; i < 5; i++) {
        const t0 = performance.now();
        const res = await verifyPassword(pw, pbk.salt, pbk.hash);
        const t1 = performance.now();
        if (!res.valid) throw new Error('pbkdf2 mismatch');
        pbkdf2Samples.push(Number((t1 - t0).toFixed(3)));
      }

      return Response.json({
        scryptSamplesMs: scryptSamples,
        pbkdf2SamplesMs: pbkdf2Samples,
        scryptAvgMs: Number((scryptSamples.reduce((a, b) => a + b, 0) / scryptSamples.length).toFixed(3)),
        pbkdf2AvgMs: Number((pbkdf2Samples.reduce((a, b) => a + b, 0) / pbkdf2Samples.length).toFixed(3)),
      });
    }
    return new Response('not found', { status: 404 });
  }
};
`.trim(),
    'utf-8'
  );

  const proc = spawn(
    'npx',
    [
      'wrangler',
      'dev',
      benchFile,
      '--local',
      '--port',
      String(BENCH_PORT),
      '--compatibility-date',
      '2024-11-01',
      '--compatibility-flags',
      'nodejs_compat',
    ],
    { cwd: ROOT, detached: true, stdio: ['ignore', 'pipe', 'pipe'] }
  );
  let benchLogs = '';
  proc.stdout.on('data', (d) => {
    benchLogs += d.toString();
  });
  proc.stderr.on('data', (d) => {
    benchLogs += d.toString();
  });

  try {
    await waitForServer(`${BENCH_URL}/health`, proc, () => benchLogs);
    const res = await fetch(`${BENCH_URL}/bench`);
    assert.equal(res.status, 200, 'workerd crypto benchmark failed');
    return await res.json();
  } finally {
    await stopProc(proc);
    if (fs.existsSync(benchFile)) fs.unlinkSync(benchFile);
  }
}

async function main() {
  const preOrigDb = sha256File('data/noor.db');
  const preOrigWal = sha256File('data/noor.db-wal');

  console.log('1) Running workerd crypto benchmark (legacy scrypt vs Web Crypto PBKDF2)...');
  const cryptoBench = await benchmarkCryptoInWorkerd();
  console.log('   workerd benchmark result:', JSON.stringify(cryptoBench));

  console.log('2) Starting main Noor AI Worker locally with Wrangler + local D1...');
  const workerProc = spawn(
    'npx',
    ['wrangler', 'dev', '--local', '--port', String(WORKER_PORT)],
    { cwd: ROOT, detached: true, stdio: ['ignore', 'pipe', 'pipe'] }
  );

  let logs = '';
  workerProc.stdout.on('data', (d) => {
    logs += d.toString();
  });
  workerProc.stderr.on('data', (d) => {
    logs += d.toString();
  });

  const routeResults = [];
  const check = (name, ok, detail = '') => {
    routeResults.push({ name, status: ok ? 'PASS' : 'FAIL', detail });
    if (!ok) {
      throw new Error(`Check failed [${name}]: ${detail}`);
    }
  };

  try {
    await waitForServer(`${BASE_URL}/api/health`, workerProc, () => logs);

    // 1. Health & CORS
    {
      const { res, json } = await req('/api/health');
      check('GET /api/health', res.status === 200 && json?.ok === true && json?.runtime === 'cloudflare-workers', `tables=${json?.d1Tables}`);
      check(
        'CORS allowed origin header',
        res.headers.get('access-control-allow-origin') === ALLOWED_ORIGIN,
        res.headers.get('access-control-allow-origin') || 'missing'
      );

      const badCors = await req('/api/health', { origin: DISALLOWED_ORIGIN });
      check(
        'CORS untrusted origin omitted',
        badCors.res.headers.get('access-control-allow-origin') === null
      );

      const preflight = await req('/api/ai/ask', { method: 'OPTIONS', origin: ALLOWED_ORIGIN });
      check('OPTIONS CORS preflight allowed', preflight.res.status === 204);

      const badPreflight = await req('/api/ai/ask', { method: 'OPTIONS', origin: DISALLOWED_ORIGIN });
      check('OPTIONS CORS preflight rejected', badPreflight.res.status === 403);
    }

    // 2. Auth config & unauthenticated me
    {
      const cfg = await req('/api/auth/config');
      check('GET /api/auth/config', cfg.res.status === 200 && cfg.json.googleOAuthConfigured === false);
      const me = await req('/api/auth/me');
      check('GET /api/auth/me (unauth)', me.res.status === 200 && me.json.authenticated === false);
    }

    // 3. Register, login, change-password, logout, password-reset
    const emailA = `stage2.test.${Date.now()}@example.com`;
    let tokenA = '';
    {
      const reg = await req('/api/auth/register', {
        method: 'POST',
        body: { email: emailA, name: 'Stage2 Tester', password: 'NoorUserPass#2026' },
      });
      check('POST /api/auth/register', reg.res.status === 201 && Boolean(reg.json?.token));
      tokenA = reg.json.token;

      const meAuth = await req('/api/auth/me', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      check('GET /api/auth/me (Bearer)', meAuth.res.status === 200 && meAuth.json?.user?.email === emailA);

      const chg = await req('/api/auth/change-password', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { currentPassword: 'NoorUserPass#2026', newPassword: 'NoorNewPass#2026' },
      });
      check('POST /api/auth/change-password', chg.res.status === 200 && chg.json?.ok === true);

      const out = await req('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      check('POST /api/auth/logout', out.res.status === 200 && out.json?.ok === true);

      const revokedMe = await req('/api/auth/me', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      check('Revoked logout token rejected by /api/auth/me', revokedMe.res.status === 200 && revokedMe.json?.authenticated === false);

      const revokedData = await req('/api/account/data', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      check('Revoked logout token returns 401 on /api/account/data', revokedData.res.status === 401);

      const loginNew = await req('/api/auth/login', {
        method: 'POST',
        body: { email: emailA, password: 'NoorNewPass#2026' },
      });
      check('POST /api/auth/login (PBKDF2)', loginNew.res.status === 200 && Boolean(loginNew.json?.token));
      tokenA = loginNew.json.token;

      // Multi-device session revocation on password change + expired session check
      const dev1 = await req('/api/auth/login', {
        method: 'POST',
        body: { email: emailA, password: 'NoorNewPass#2026' },
      });
      const dev2 = await req('/api/auth/login', {
        method: 'POST',
        body: { email: emailA, password: 'NoorNewPass#2026' },
      });
      const tokenDev1 = dev1.json?.token;
      const tokenDev2 = dev2.json?.token;
      check('Two concurrent sessions created cleanly', Boolean(tokenDev1 && tokenDev2 && tokenDev1 !== tokenDev2));

      const chgDev1 = await req('/api/auth/change-password', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenDev1}` },
        body: { currentPassword: 'NoorNewPass#2026', newPassword: 'NoorStage3Pass#2026' },
      });
      check('Device 1 password change succeeds', chgDev1.res.status === 200 && chgDev1.json?.ok === true);

      const dev1StillAlive = await req('/api/auth/me', {
        headers: { Authorization: `Bearer ${tokenDev1}` },
      });
      check('Password change keeps current session active', dev1StillAlive.json?.authenticated === true);

      const dev2Revoked = await req('/api/auth/me', {
        headers: { Authorization: `Bearer ${tokenDev2}` },
      });
      const dev2DataRevoked = await req('/api/account/data', {
        headers: { Authorization: `Bearer ${tokenDev2}` },
      });
      check(
        'Password change revokes all other sessions',
        dev2Revoked.json?.authenticated === false && dev2DataRevoked.res.status === 401
      );

      // Simulate expired session in local D1
      const expLogin = await req('/api/auth/login', {
        method: 'POST',
        body: { email: emailA, password: 'NoorStage3Pass#2026' },
      });
      const expToken = expLogin.json?.token;
      const expTokenHash = crypto.createHash('sha256').update(expToken).digest('hex');
      runWranglerD1Command(`UPDATE user_sessions SET expires_at = 1000 WHERE token_hash = '${expTokenHash}';`);
      const expMe = await req('/api/auth/me', {
        headers: { Authorization: `Bearer ${expToken}` },
      });
      const expData = await req('/api/account/data', {
        headers: { Authorization: `Bearer ${expToken}` },
      });
      check(
        'Expired session rejected on /api/auth/me and /api/account/data (401)',
        expMe.json?.authenticated === false && expData.res.status === 401
      );
      tokenA = tokenDev1;

      const reset = await req('/api/auth/password-reset/request', {
        method: 'POST',
        body: { email: emailA },
      });
      check('POST /api/auth/password-reset/request (honest 501)', reset.res.status === 501);
    }

    // 4. Legacy Node scrypt compatibility + negative password guard + transparent PBKDF2 upgrade test
    const legacyEmail = `legacy.scrypt.${Date.now()}@example.com`;
    const legacyPw = 'LegacyNodeScrypt!99';
    {
      const salt = crypto.randomBytes(16).toString('hex');
      const scryptHex = await new Promise((resolve, reject) => {
        crypto.scrypt(legacyPw, salt, 64, { N: 16384, r: 8, p: 1 }, (err, buf) => {
          if (err) reject(err);
          else resolve(buf.toString('hex'));
        });
      });
      const legacyId = `usr-legacy-${Date.now()}`;
      const nowIso = new Date().toISOString();
      runWranglerD1Command(
        `INSERT INTO users (id, email, name, password_hash, password_salt, auth_provider, created_at, updated_at) VALUES ('${legacyId}', '${legacyEmail}', 'Legacy User', '${scryptHex}', '${salt}', 'email', '${nowIso}', '${nowIso}');`
      );

      // Wrong password must fail 401 AND leave legacy scrypt hash untouched!
      const badLegacyLogin = await req('/api/auth/login', {
        method: 'POST',
        body: { email: legacyEmail, password: 'WrongPassword!123' },
      });
      const dbAfterFail = runWranglerD1Command(
        `SELECT password_hash FROM users WHERE id = '${legacyId}';`
      );
      const hashAfterFail = dbAfterFail?.[0]?.results?.[0]?.password_hash || '';
      check(
        'Legacy scrypt wrong password returns 401 & never rehashes stored hash',
        badLegacyLogin.res.status === 401 && hashAfterFail === scryptHex
      );

      const t0 = performance.now();
      const loginLegacy = await req('/api/auth/login', {
        method: 'POST',
        body: { email: legacyEmail, password: legacyPw },
      });
      const legacyLoginMs = Number((performance.now() - t0).toFixed(2));
      check(
        'Legacy scrypt login succeeds on Worker',
        loginLegacy.res.status === 200 && loginLegacy.json?.user?.email === legacyEmail,
        `${legacyLoginMs}ms wall`
      );

      const dbAfterUpgrade = runWranglerD1Command(
        `SELECT password_hash FROM users WHERE id = '${legacyId}';`
      );
      const upgradedHash = dbAfterUpgrade?.[0]?.results?.[0]?.password_hash || '';
      check(
        'Legacy scrypt hash transparently upgraded to pbkdf2_sha256 in D1',
        upgradedHash.startsWith('pbkdf2_sha256$100000$'),
        upgradedHash.slice(0, 24)
      );

      const t1 = performance.now();
      const loginUpgraded = await req('/api/auth/login', {
        method: 'POST',
        body: { email: legacyEmail, password: legacyPw },
      });
      const upgradedLoginMs = Number((performance.now() - t1).toFixed(2));
      check(
        'Post-upgrade PBKDF2 login succeeds with original password',
        loginUpgraded.res.status === 200 && Boolean(loginUpgraded.json?.token),
        `${upgradedLoginMs}ms wall`
      );
    }

    // 5. Google OAuth URL (unconfigured 503) & Callback (invalid state 400 / error query 400)
    {
      const gUrl = await req('/api/auth/google/url');
      check('GET /api/auth/google/url (unconfigured 503)', gUrl.res.status === 503);

      const cbErr = await req('/auth/callback?error=access_denied');
      check('GET /auth/callback?error=access_denied', cbErr.res.status === 400 && cbErr.text.includes('cancelled'));

      const cbBad = await req('/auth/callback?code=fake&state=bad.state');
      check('GET /auth/callback invalid state', cbBad.res.status === 400);
    }

    // 6. Account Data GET/PUT & Merge
    {
      const getUnauth = await req('/api/account/data');
      check('GET /api/account/data unauth 401', getUnauth.res.status === 401);

      const getInitial = await req('/api/account/data', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      check('GET /api/account/data initial', getInitial.res.status === 200 && getInitial.json.hasCloudData === false);

      const stateInit = await req('/api/state');
      const sampleSnapshot = {
        preferences: stateInit.json.preferences,
        bookmarks: [{ id: 'bm-acc-1', type: 'ayah', title: 'Al-Fatihah 1:1', subtitle: 'Opening', createdAt: new Date().toISOString() }],
        favorites: [],
        readingProgress: stateInit.json.readingProgress,
        prayerLogs: { '2026-12-03': { dateKey: '2026-12-03', fajr: true, dhuhr: false, asr: false, maghrib: false, isha: false } },
        tasbih: stateInit.json.tasbih,
        quizAttempts: [],
        learningProgress: stateInit.json.learningProgress,
      };
      const putData = await req('/api/account/data', {
        method: 'PUT',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { snapshot: sampleSnapshot },
      });
      check('PUT /api/account/data', putData.res.status === 200 && putData.json?.snapshot?.bookmarks?.length === 1);

      const mergeData = await req('/api/account/merge', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: {
          strategy: 'latest',
          guestSnapshot: {
            ...sampleSnapshot,
            bookmarks: [{ id: 'bm-guest-2', type: 'dua', title: 'Morning Dua', subtitle: 'Guest', createdAt: new Date().toISOString() }],
          },
        },
      });
      check('POST /api/account/merge', mergeData.res.status === 200 && mergeData.json?.snapshot?.bookmarks?.length === 2);
    }

    // 7. Anonymous Guest Data Isolation (Guest A vs Guest B vs Forged vs 'default')
    {
      const stateA = await req('/api/state');
      const tokenGuestA = stateA.res.headers.get('x-noor-guest-token');
      check('Guest A issued signed token', Boolean(tokenGuestA && tokenGuestA.startsWith('g_')));

      // Guest A customizes preferences, adds bookmark, adds favorite, saves prayer log, creates conversation
      const nextPrefsA = { ...stateA.json.preferences, language: 'bn', theme: 'light' };
      const putPrefA = await req('/api/preferences', {
        method: 'PUT',
        headers: { 'X-Noor-Guest-Token': tokenGuestA },
        body: nextPrefsA,
      });
      check('PUT /api/preferences (Guest A)', putPrefA.res.status === 200 && putPrefA.json.language === 'bn');

      const postBmA = await req('/api/bookmarks', {
        method: 'POST',
        headers: { 'X-Noor-Guest-Token': tokenGuestA },
        body: { id: 'guestA-bm-1', type: 'ayah', title: 'Guest A Private Ayah', subtitle: '2:255' },
      });
      check('POST /api/bookmarks (Guest A)', postBmA.res.status === 200 && postBmA.json.some((b) => b.id === 'guestA-bm-1'));

      const postFavA = await req('/api/favorites', {
        method: 'POST',
        headers: { 'X-Noor-Guest-Token': tokenGuestA },
        body: { id: 'guestA-fav-1', type: 'dua', itemId: 'dua-1', title: 'Guest A Private Dua' },
      });
      check('POST /api/favorites (Guest A)', postFavA.res.status === 200 && postFavA.json.length === 1);

      const putPrayA = await req('/api/prayer-logs', {
        method: 'PUT',
        headers: { 'X-Noor-Guest-Token': tokenGuestA },
        body: { dateKey: '2026-12-03', fajr: true, dhuhr: true, asr: false, maghrib: false, isha: false },
      });
      check('PUT /api/prayer-logs (Guest A)', putPrayA.res.status === 200 && putPrayA.json['2026-12-03']?.dhuhr === true);

      const putReadA = await req('/api/reading-progress', {
        method: 'PUT',
        headers: { 'X-Noor-Guest-Token': tokenGuestA },
        body: { surahNumber: 67, ayahNumber: 12 },
      });
      check('PUT /api/reading-progress (Guest A)', putReadA.res.status === 200 && putReadA.json.surahNumber === 67);

      const updatedTasbih = stateA.json.tasbih.map((t, idx) => (idx === 0 ? { ...t, count: 33 } : t));
      const putTasbihA = await req('/api/tasbih', {
        method: 'PUT',
        headers: { 'X-Noor-Guest-Token': tokenGuestA },
        body: updatedTasbih,
      });
      check('PUT /api/tasbih (Guest A)', putTasbihA.res.status === 200 && putTasbihA.json[0].count === 33);

      const putLearnA = await req('/api/learning-progress', {
        method: 'PUT',
        headers: { 'X-Noor-Guest-Token': tokenGuestA },
        body: { completedTopicIds: ['topic-wudu'], topicProgress: {}, updatedAt: new Date().toISOString() },
      });
      check('PUT /api/learning-progress (Guest A)', putLearnA.res.status === 200 && putLearnA.json.completedTopicIds.includes('topic-wudu'));

      const postQuizA = await req('/api/quiz/attempts', {
        method: 'POST',
        headers: { 'X-Noor-Guest-Token': tokenGuestA },
        body: { category: 'Quran', difficulty: 'Beginner', score: 4, total: 5 },
      });
      check('POST /api/quiz/attempts (Guest A)', postQuizA.res.status === 200 && postQuizA.json.length === 1);

      const convPostA = await req('/api/ai/conversations', {
        method: 'POST',
        headers: { 'X-Noor-Guest-Token': tokenGuestA },
        body: { title: 'Guest A Secret Question' },
      });
      const convIdA = convPostA.json?.conversation?.id;
      check('POST /api/ai/conversations (Guest A)', convPostA.res.status === 200 && Boolean(convIdA));

      // Guest B (fresh visitor, no token)
      const stateB = await req('/api/state');
      const tokenGuestB = stateB.res.headers.get('x-noor-guest-token');
      check(
        'Guest isolation: Guest B receives fresh identity and sees ZERO Guest A state',
        Boolean(tokenGuestB) &&
          tokenGuestB !== tokenGuestA &&
          stateB.json.preferences.language === 'en' &&
          stateB.json.bookmarks.length === 0 &&
          stateB.json.favorites.length === 0 &&
          Object.keys(stateB.json.prayerLogs).length === 0 &&
          stateB.json.readingProgress.surahNumber === 1 &&
          !stateB.json.conversations.some((c) => c.id === convIdA)
      );

      // Guest B tries reading/deleting Guest A's conversation ID -> 403!
      const crossRead = await req(`/api/ai/conversations/${convIdA}/messages`, {
        headers: { 'X-Noor-Guest-Token': tokenGuestB },
      });
      check('Guest isolation: Cross-visitor conversation GET denied (403)', crossRead.res.status === 403);

      const crossDel = await req(`/api/ai/conversations/${convIdA}`, {
        method: 'DELETE',
        headers: { 'X-Noor-Guest-Token': tokenGuestB },
      });
      check('Guest isolation: Cross-visitor conversation DELETE denied (403)', crossDel.res.status === 403);

      // Attacker sends forged / 'default' guest token -> rejected and isolated
      const forgedState = await req('/api/state', {
        headers: { 'X-Noor-Guest-Token': 'default' },
      });
      const forgedNewToken = forgedState.res.headers.get('x-noor-guest-token');
      check(
        'Guest isolation: "default" or forged guest token rejected & replaced',
        Boolean(forgedNewToken) &&
          forgedNewToken !== 'default' &&
          forgedNewToken !== tokenGuestA &&
          forgedState.json.bookmarks.length === 0
      );

      // Guest A deletes its own bookmark/favorite/conversation
      const delBmA = await req('/api/bookmarks/guestA-bm-1', {
        method: 'DELETE',
        headers: { 'X-Noor-Guest-Token': tokenGuestA },
      });
      check('DELETE /api/bookmarks/:id (Guest A)', delBmA.res.status === 200 && delBmA.json.length === 0);

      const delFavA = await req('/api/favorites/guestA-fav-1', {
        method: 'DELETE',
        headers: { 'X-Noor-Guest-Token': tokenGuestA },
      });
      check('DELETE /api/favorites/:id (Guest A)', delFavA.res.status === 200 && delFavA.json.length === 0);

      const delConvA = await req(`/api/ai/conversations/${convIdA}`, {
        method: 'DELETE',
        headers: { 'X-Noor-Guest-Token': tokenGuestA },
      });
      check('DELETE /api/ai/conversations/:id (Guest A)', delConvA.res.status === 200);
    }

    // 8. Public Islamic Library, Prayer Times, Quran D1 Cache & Search
    {
      const duas = await req('/api/duas?q=sleep');
      check('GET /api/duas', duas.res.status === 200 && Array.isArray(duas.json.items) && duas.json.totalCount > 0);

      const hadiths = await req('/api/hadiths?collection=All');
      check('GET /api/hadiths', hadiths.res.status === 200 && Array.isArray(hadiths.json.items) && hadiths.json.totalCount > 0);

      const prayers = await req('/api/prayers', {
        method: 'POST',
        body: {
          location: { latitude: 23.8103, longitude: 90.4125, city: 'Dhaka', country: 'Bangladesh' },
          method: 'Karachi',
          madhab: 'Hanafi',
        },
      });
      check(
        'POST /api/prayers',
        prayers.res.status === 200 &&
          Array.isArray(prayers.json.prayers) &&
          prayers.json.prayers.length === 5 &&
          Boolean(prayers.json.sunrise?.formattedTime),
        `prayers=${prayers.json?.prayers?.length}, qibla=${prayers.json?.qiblaDirection}`
      );

      const surahs = await req('/api/quran/surahs');
      check('GET /api/quran/surahs', surahs.res.status === 200 && Array.isArray(surahs.json) && surahs.json.length === 114);

      const offlineCore = await req('/api/quran/offline-core');
      check('GET /api/quran/offline-core (D1 cache)', offlineCore.res.status === 200 && offlineCore.json?.surahs?.length >= 6);

      const surah1 = await req('/api/quran/surah/1');
      check('GET /api/quran/surah/1 (D1 cache)', surah1.res.status === 200 && surah1.json?.ayahs?.length === 7 && surah1.json?.hasVerifiedBengaliTranslit === true);

      const surah2 = await req('/api/quran/surah/2');
      check('GET /api/quran/surah/2 (450KB D1 cache)', surah2.res.status === 200 && surah2.json?.ayahs?.length === 286);

      const qSearch = await req('/api/quran/search?q=mercy');
      check(
        'GET /api/quran/search',
        qSearch.res.status === 200 &&
          Array.isArray(qSearch.json?.surahMatches) &&
          Array.isArray(qSearch.json?.ayahMatches),
        `surahs=${qSearch.json?.surahMatches?.length}, ayahs=${qSearch.json?.ayahMatches?.length}`
      );
    }

    // 9. AI Routes (sources, conversations, ask validation/503, history clear, quiz validation/503)
    {
      const sources = await req('/api/ai/sources');
      check('GET /api/ai/sources', sources.res.status === 200 && Array.isArray(sources.json));

      const convs = await req('/api/ai/conversations');
      check('GET /api/ai/conversations', convs.res.status === 200 && Array.isArray(convs.json));

      const msgs = await req('/api/ai/conversations/conv-default/messages');
      check('GET /api/ai/conversations/:id/messages', msgs.res.status === 200 && Array.isArray(msgs.json) && msgs.json.length >= 1);

      const askBad = await req('/api/ai/ask', { method: 'POST', body: { question: '' } });
      check('POST /api/ai/ask empty validation (400)', askBad.res.status === 400);

      const askNoKey = await req('/api/ai/ask', {
        method: 'POST',
        body: { question: 'What is the ruling on Wudu?', language: 'en' },
      });
      check(
        'POST /api/ai/ask without GEMINI_API_KEY fails gracefully (503)',
        askNoKey.res.status === 503 && Boolean(askNoKey.json?.error)
      );

      const histDel = await req('/api/ai/history?conversationId=conv-default', { method: 'DELETE' });
      check('DELETE /api/ai/history', histDel.res.status === 200 && Array.isArray(histDel.json) && histDel.json.length === 1);

      const quizBad = await req('/api/ai/quiz', {
        method: 'POST',
        body: { category: 'INVALID_CATEGORY', difficulty: 'Beginner', language: 'en' },
      });
      check('POST /api/ai/quiz invalid category (400)', quizBad.res.status === 400);

      const quizNoKey = await req('/api/ai/quiz', {
        method: 'POST',
        body: { category: 'Quran', difficulty: 'Beginner', language: 'en' },
      });
      check('POST /api/ai/quiz without GEMINI_API_KEY fails gracefully (503)', quizNoKey.res.status === 503);
    }

    // 10. Stage 3: Account-to-Account Isolation, Security Headers, Method/Content-Type/Origin Guards
    {
      const emailB = `stage3.userb.${Date.now()}@example.com`;
      const regB = await req('/api/auth/register', {
        method: 'POST',
        body: { email: emailB, name: 'User B Isolated', password: 'NoorUserBPass#2026' },
      });
      check('Account B registered cleanly', regB.res.status === 201 && Boolean(regB.json?.token));
      const tokenB = regB.json.token;

      // User B must not see User A's cloud data saved in section 6
      const dataB = await req('/api/account/data', {
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      check(
        'Account isolation: User B cannot see User A cloud snapshot',
        dataB.res.status === 200 && dataB.json?.hasCloudData === false && dataB.json?.snapshot === null
      );

      // User A creates private AI conversation -> User B must be blocked with 403
      const convUserA = await req('/api/ai/conversations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { title: 'User A Private Inquiry' },
      });
      const convIdUserA = convUserA.json?.conversation?.id;
      check('User A created private conversation', convUserA.res.status === 200 && Boolean(convIdUserA));

      const crossAccRead = await req(`/api/ai/conversations/${convIdUserA}/messages`, {
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      const crossAccDel = await req(`/api/ai/conversations/${convIdUserA}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      check(
        'Account isolation: User B denied GET/DELETE on User A conversation (403)',
        crossAccRead.res.status === 403 && crossAccDel.res.status === 403
      );

      // Security response headers
      const secRes = await req('/api/health');
      check(
        'Security headers (nosniff, X-Frame-Options: DENY, Referrer-Policy) present',
        secRes.res.headers.get('x-content-type-options') === 'nosniff' &&
          secRes.res.headers.get('x-frame-options') === 'DENY' &&
          secRes.res.headers.get('referrer-policy') === 'strict-origin-when-cross-origin'
      );

      // Untrusted Origin blocked on mutating endpoints
      const evilPost = await req('/api/auth/login', {
        method: 'POST',
        origin: DISALLOWED_ORIGIN,
        body: { email: emailA, password: 'NoorStage3Pass#2026' },
      });
      const evilPut = await req('/api/preferences', {
        method: 'PUT',
        origin: DISALLOWED_ORIGIN,
        body: { language: 'en' },
      });
      check(
        'Untrusted Origin blocked with 403 on POST/PUT mutations',
        evilPost.res.status === 403 && evilPut.res.status === 403
      );

      // Unsupported HTTP method -> 405
      const patchRes = await req('/api/health', { method: 'PATCH' });
      check('Unsupported HTTP method PATCH rejected (405)', patchRes.res.status === 405);

      // Wrong Content-Type -> 415
      const badCtLogin = await req('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        rawBody: JSON.stringify({ email: emailA, password: 'NoorStage3Pass#2026' }),
      });
      const badCtData = await req('/api/account/data', {
        method: 'PUT',
        headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'text/plain' },
        rawBody: JSON.stringify({ snapshot: {} }),
      });
      const badJsonRes = await req('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        rawBody: '{malformed-json',
      });
      check(
        'Content-Type text/plain rejected (415) & malformed JSON rejected (400)',
        badCtLogin.res.status === 415 && badCtData.res.status === 415 && badJsonRes.res.status === 400
      );
    }

    // 11. Stage 3: Google OAuth State, Allowed Origins, Redirect URI & Single-Use postMessage Verification
    {
      await stopProc(workerProc);
      console.log('\n   Starting ephemeral OAuth-configured Worker for OAuth security checks...');
      const oauthProc = spawn(
        'npx',
        [
          'wrangler',
          'dev',
          '--local',
          '--port',
          String(OAUTH_PORT),
          '--var',
          'GOOGLE_CLIENT_ID:test-google-client-id',
          '--var',
          'GOOGLE_CLIENT_SECRET:test-google-client-secret-16',
          '--var',
          'OAUTH_STATE_SECRET:test-oauth-state-secret-16',
          '--var',
          'GUEST_SIGNING_SECRET:test-guest-signing-secret-16',
        ],
        { cwd: ROOT, detached: true, stdio: ['ignore', 'pipe', 'pipe'] }
      );
      let oauthLogs = '';
      oauthProc.stdout.on('data', (d) => {
        oauthLogs += d.toString();
      });
      oauthProc.stderr.on('data', (d) => {
        oauthLogs += d.toString();
      });

      try {
        await waitForServer(`${OAUTH_URL}/api/health`, oauthProc, () => oauthLogs);

        const badOriginOAuth = await req('/api/auth/google/url', {
          baseUrl: OAUTH_URL,
          origin: DISALLOWED_ORIGIN,
        });
        check(
          'OAuth URL request from untrusted Origin rejected (403)',
          badOriginOAuth.res.status === 403
        );

        const goodOAuth = await req('/api/auth/google/url', {
          baseUrl: OAUTH_URL,
          origin: ALLOWED_ORIGIN,
        });
        const authUrl = goodOAuth.json?.url ? new URL(goodOAuth.json.url) : null;
        const issuedState = authUrl?.searchParams.get('state') || '';
        const issuedRedirectUri = authUrl?.searchParams.get('redirect_uri') || '';
        check(
          'OAuth URL returns allowlisted redirect_uri and callbackOrigin',
          goodOAuth.res.status === 200 &&
            goodOAuth.json?.callbackOrigin === BASE_URL &&
            issuedRedirectUri === `${BASE_URL}/auth/callback` &&
            issuedState.includes('.'),
          `status=${goodOAuth.res.status} callbackOrigin=${goodOAuth.json?.callbackOrigin} redirect=${issuedRedirectUri}`
        );

        // Callback on denied OAuth uses exact verified frontend origin in postMessage (never *) and consumes state
        const cbDenied = await req(
          `/auth/callback?error=access_denied&state=${encodeURIComponent(issuedState)}`,
          { baseUrl: OAUTH_URL, origin: '' }
        );
        check(
          'OAuth callback posts only to exact verified frontend origin (no wildcard *)',
          cbDenied.res.status === 400 &&
            cbDenied.text.includes(`var origin = "${ALLOWED_ORIGIN}"`) &&
            !cbDenied.text.includes("'*'") &&
            !cbDenied.text.includes('\"*\"')
        );

        // Replaying the consumed single-use state fails
        const cbReplay = await req(
          `/auth/callback?code=fake-code&state=${encodeURIComponent(issuedState)}`,
          { baseUrl: OAUTH_URL, origin: '' }
        );
        check(
          'OAuth state cannot be replayed after single use (400)',
          cbReplay.res.status === 400 && cbReplay.text.includes('Invalid or expired sign-in state')
        );

        // Tampered state sends origin = null on error callback (never posts to untrusted opener)
        const cbTampered = await req(
          `/auth/callback?error=access_denied&state=tampered.${encodeURIComponent(issuedState)}`,
          { baseUrl: OAUTH_URL, origin: '' }
        );
        check(
          'Tampered OAuth state suppresses postMessage origin (origin = null)',
          cbTampered.res.status === 400 && cbTampered.text.includes('var origin = null')
        );
      } finally {
        await stopProc(oauthProc);
      }
    }

    console.log(`\nPassed ${routeResults.filter((r) => r.status === 'PASS').length}/${routeResults.length} assertions.`);
    for (const r of routeResults) {
      console.log(`  [${r.status}] ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
    }
  } finally {
    await stopProc(workerProc);
  }

  // Clean local D1 test state & restore exact Stage 1 snapshot parity
  console.log('\n3) Restoring clean Stage 1 parity in local D1 after integration tests...');
  runWranglerD1Command(
    'DELETE FROM user_sessions; DELETE FROM user_data; DELETE FROM users; DELETE FROM guest_data; DELETE FROM rate_limits; DELETE FROM oauth_states; DELETE FROM chat_messages; DELETE FROM chat_conversations;'
  );
  runWranglerD1File('data/migration_snapshot/seed_from_snapshot.sql');

  const postOrigDb = sha256File('data/noor.db');
  const postOrigWal = sha256File('data/noor.db-wal');
  assert.equal(preOrigDb.sha256, postOrigDb.sha256, 'Original noor.db SHA-256 changed!');
  assert.equal(preOrigWal?.sha256, postOrigWal?.sha256, 'Original noor.db-wal SHA-256 changed!');
  console.log('   Original SQLite data/noor.db SHA-256 verified unchanged:', postOrigDb.sha256);
}

main().catch((err) => {
  console.error('\n[Local Worker Test FAILED]:', err);
  process.exit(1);
});
