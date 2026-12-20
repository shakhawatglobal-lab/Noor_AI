const LEGACY_GITHUB_PAGES_SITE = 'https://shakhawatglobal-lab.github.io/Noor_AI';

function normalizeConfiguredSiteUrl(raw?: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    const pathClean = parsed.pathname.replace(/\/+$/, '');
    return `${parsed.origin}${pathClean}`;
  } catch {
    return null;
  }
}

const metaEnv =
  typeof import.meta !== 'undefined'
    ? (import.meta as ImportMeta & { env?: { VITE_PUBLIC_SITE_URL?: unknown } }).env
    : undefined;

const CONFIGURED_SITE_BASE =
  normalizeConfiguredSiteUrl(metaEnv?.VITE_PUBLIC_SITE_URL) ?? LEGACY_GITHUB_PAGES_SITE;

export const CANONICAL_APP_URL = `${CONFIGURED_SITE_BASE}/`;
export const CANONICAL_INSTALL_URL = `${CONFIGURED_SITE_BASE}/install/`;

export const ROUTE_CHANGE_EVENT = 'noor:route-change';

export function getAppBasePath(): string {
  const raw = typeof import.meta !== 'undefined' ? import.meta.env.BASE_URL || '/' : '/';
  const withLeading = raw.startsWith('/') ? raw : `/${raw}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

export function getInstallRoutePath(): string {
  return `${getAppBasePath()}install/`;
}

export function getAppHomePath(): string {
  return getAppBasePath();
}

export function isInstallRouteActive(): boolean {
  if (typeof window === 'undefined') return false;

  const { pathname, search, hash } = window.location;
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const baseNoTrail = getAppBasePath().replace(/\/+$/, '');

  if (
    cleanPath === '/install' ||
    cleanPath === `${baseNoTrail}/install` ||
    cleanPath.endsWith('/install') ||
    cleanPath.endsWith('/install/index.html')
  ) {
    return true;
  }

  const params = new URLSearchParams(search);
  const viewParam = params.get('view') || params.get('page') || params.get('route');
  if (viewParam === 'install') return true;

  const cleanHash = hash.replace(/^#/, '').replace(/\/+$/, '');
  if (cleanHash === 'install' || cleanHash === '/install') return true;

  return false;
}

export function navigateToInstallCenter(): void {
  if (typeof window === 'undefined') return;
  const target = getInstallRoutePath();
  if (!isInstallRouteActive()) {
    window.history.pushState({ view: 'install' }, '', target);
    window.dispatchEvent(new CustomEvent(ROUTE_CHANGE_EVENT));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

export function navigateToMainApp(options?: { tab?: string }): void {
  if (typeof window === 'undefined') return;
  const base = getAppHomePath();
  const suffix = options?.tab ? `?tab=${encodeURIComponent(options.tab)}` : '';
  window.history.pushState({ view: 'app' }, '', `${base}${suffix}`);
  window.dispatchEvent(new CustomEvent(ROUTE_CHANGE_EVENT, { detail: options }));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function isLocalOrPreviewHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (lower === 'localhost' || lower === '127.0.0.1' || lower === '0.0.0.0') return true;
  if (/^ais-(?:dev|pre)-[a-z0-9-]+\.[a-z0-9-]+\.run\.app$/.test(lower)) return true;
  return false;
}

export function getShareableInstallUrl(): string {
  if (typeof window === 'undefined') return CANONICAL_INSTALL_URL;
  const { origin, hostname, protocol } = window.location;
  // Use the live active HTTPS origin on GitHub Pages, Cloudflare Pages, and custom domains.
  // Fall back to the configured canonical URL only on local dev or AI Studio preview iframes.
  if (protocol === 'https:' && hostname && !isLocalOrPreviewHostname(hostname)) {
    return `${origin}${getInstallRoutePath()}`;
  }
  return CANONICAL_INSTALL_URL;
}

export function getDisplayInstallHost(url?: string): string {
  const target = url || getShareableInstallUrl();
  try {
    return new URL(target).host;
  } catch {
    return new URL(CANONICAL_INSTALL_URL).host;
  }
}

export function getDisplayInstallUrl(url?: string): string {
  const target = url || getShareableInstallUrl();
  try {
    const parsed = new URL(target);
    return `${parsed.host}${parsed.pathname}`;
  } catch {
    const fallback = new URL(CANONICAL_INSTALL_URL);
    return `${fallback.host}${fallback.pathname}`;
  }
}
