/**
 * Resolves a file from Vite's `public/` directory against the configured
 * `import.meta.env.BASE_URL` so static assets work seamlessly at both root (`/`)
 * and GitHub Pages repository subpaths (`/<repo>/`).
 */
export function resolvePublicAsset(assetPath: string): string {
  const metaEnv =
    typeof import.meta !== 'undefined'
      ? (import.meta as ImportMeta & { env?: { BASE_URL?: unknown } }).env
      : undefined;
  const rawBase = typeof metaEnv?.BASE_URL === 'string' ? metaEnv.BASE_URL : '/';
  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const cleanPath = assetPath.replace(/^\/+/, '');
  return `${normalizedBase}${cleanPath}`;
}
