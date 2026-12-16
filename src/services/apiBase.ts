const metaEnv =
  typeof import.meta !== 'undefined'
    ? (import.meta as ImportMeta & { env?: { VITE_API_BASE_URL?: unknown } }).env
    : undefined;

const RAW_ENV_API_BASE =
  typeof metaEnv?.VITE_API_BASE_URL === 'string'
    ? metaEnv.VITE_API_BASE_URL.trim().replace(/\/+$/, '')
    : '';

export function isSameOriginHostedRuntime(): boolean {
  const win = (
    globalThis as { window?: { location?: { hostname?: string; port?: string } } }
  ).window;
  if (!win?.location) return false;
  const host = (win.location.hostname || '').toLowerCase();

  // Google AI Studio Preview Cloud Run origins serve both the frontend and Express /api/* backend on the same origin.
  if (/^ais-(?:dev|pre)-[a-z0-9-]+\.[a-z0-9-]+\.run\.app$/.test(host)) {
    return true;
  }

  // Local Express + Vite dev server runs on port 3000.
  if ((host === 'localhost' || host === '127.0.0.1') && win.location.port === '3000') {
    return true;
  }

  return false;
}

export function getEffectiveApiBase(): string {
  if (isSameOriginHostedRuntime()) {
    return '';
  }
  return RAW_ENV_API_BASE;
}
