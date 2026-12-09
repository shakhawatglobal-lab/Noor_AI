export const CANONICAL_APP_URL = 'https://shakhawatglobal-lab.github.io/Noor_AI/';
export const CANONICAL_INSTALL_URL = 'https://shakhawatglobal-lab.github.io/Noor_AI/install/';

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

export function getShareableInstallUrl(): string {
  if (typeof window === 'undefined') return CANONICAL_INSTALL_URL;
  // Use canonical GitHub Pages URL for QR & sharing whenever running on GitHub Pages,
  // and honor the exact required shareable URL as default across environments.
  if (window.location.hostname.endsWith('github.io')) {
    return `${window.location.origin}${getInstallRoutePath()}`;
  }
  return CANONICAL_INSTALL_URL;
}
