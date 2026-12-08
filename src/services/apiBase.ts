const RAW_ENV_API_BASE =
  typeof import.meta !== 'undefined' &&
  typeof import.meta.env?.VITE_API_BASE_URL === 'string'
    ? import.meta.env.VITE_API_BASE_URL.trim().replace(/\/+$/, '')
    : '';

export function isSameOriginHostedRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const host = (window.location.hostname || '').toLowerCase();

  // Google AI Studio Preview Cloud Run origins serve both the frontend and Express /api/* backend on the same origin.
  if (/^ais-(?:dev|pre)-[a-z0-9-]+\.[a-z0-9-]+\.run\.app$/.test(host)) {
    return true;
  }

  // Local Express + Vite dev server runs on port 3000.
  if ((host === 'localhost' || host === '127.0.0.1') && window.location.port === '3000') {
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
