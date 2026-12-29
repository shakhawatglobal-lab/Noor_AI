import type {
  AppBannerCtaRoute,
  AppConfigOverrideKey,
  AppConfigToolKey,
  AppFeatureKey,
  AppLanguage,
  AppRamadanConfig,
  AppRuntimeConfig,
  AppTasbihMode,
  AppThemeId,
  MainTab,
  SettingsDeepLinkSection,
  ThemeMode,
  ToolId,
} from '../types/noor';
import { getEffectiveApiBase } from '../services/apiBase';
import { resolvePublicAsset } from './assetUrl';

export const DEFAULT_BRAND_LOGO_ASSET = 'qalb-logo.jpg';

export const DEFAULT_ADHAN_ID = 'adhan-cc0-classic';

export const SUPPORTED_ADHAN_IDS = [
  'adhan-makkah-haram',
  'adhan-madinah-nabawi',
  'adhan-egyptian-harak',
  'adhan-masjid-jummah',
  'adhan-cc0-classic',
  'adhan-levant-maqam',
  'adhan-ccbysa-andrewler',
  'adhan-ccbysa-aaqib',
] as const;

export type SupportedAdhanId = (typeof SUPPORTED_ADHAN_IDS)[number];

const SUPPORTED_ADHAN_ID_SET = new Set<string>(SUPPORTED_ADHAN_IDS);

export function isValidAdhanId(raw: unknown): raw is SupportedAdhanId {
  return typeof raw === 'string' && SUPPORTED_ADHAN_ID_SET.has(raw);
}

export function validateDefaultAdhanIdInput(
  raw: unknown
): { valid: true; value: SupportedAdhanId } | { valid: false; error: string } {
  if (typeof raw !== 'string') {
    return {
      valid: false,
      error: 'Invalid defaultAdhanId: must be a supported Adhan ID string.',
    };
  }
  const trimmed = raw.trim();
  if (!SUPPORTED_ADHAN_ID_SET.has(trimmed)) {
    return {
      valid: false,
      error: `Unsupported defaultAdhanId "${trimmed}". Allowed values: ${SUPPORTED_ADHAN_IDS.join(', ')}.`,
    };
  }
  return { valid: true, value: trimmed as SupportedAdhanId };
}

export function resolveEffectiveDefaultAdhanId(
  config?: { defaultAdhanId?: string } | null
): SupportedAdhanId {
  return isValidAdhanId(config?.defaultAdhanId)
    ? config.defaultAdhanId
    : DEFAULT_ADHAN_ID;
}

export const APP_FEATURE_KEYS: AppFeatureKey[] = [
  'quran',
  'printed-quran',
  'assistant',
  'tools',
  'learning',
  'quiz',
  'adhan',
  'offline-sync',
];

export const APP_TOOL_KEYS: AppConfigToolKey[] = [
  'prayer-times',
  'qibla',
  'nearby-mosques',
  'dua',
  'hadith',
  'tasbih',
  'quiz',
  'zakat',
  'calendar',
  'ramadan',
];

const ALLOWED_TABS = new Set<MainTab>([
  'home',
  'quran',
  'assistant',
  'tools',
  'profile',
  'settings',
]);

const ALLOWED_TOOLS = new Set<ToolId>([
  'overview',
  'prayer-times',
  'qibla',
  'nearby-mosques',
  'dua',
  'hadith',
  'tasbih',
  'quiz',
  'zakat',
  'calendar',
  'ramadan',
]);

const ALLOWED_SETTINGS_SECTIONS = new Set<SettingsDeepLinkSection>([
  'appearance',
  'language',
  'location',
  'hijri',
  'audio',
  'notifications',
  'quran',
  'quran-style',
  'quran-translation',
  'quran-pronunciation',
  'learning',
  'account',
  'storage',
  'whats-new',
  'about',
  'privacy',
  'terms',
  'help',
]);

export function createDefaultAppRuntimeConfig(): AppRuntimeConfig {
  return {
    version: 1,
    overrideRevision: 1,
    updatedAt: '2026-01-01T00:00:00.000Z',
    branding: {
      appName: 'QALB',
      tagline: 'Your Complete Islamic Companion',
      arabicMark: 'قلب · بسم الله',
      logoUrl: DEFAULT_BRAND_LOGO_ASSET,
      attributionText: 'Developed by SHAKHAWAT HOSSAIN',
    },
    themes: {
      defaultTheme: 'classic',
      defaultColorMode: 'light',
      defaultLanguage: 'en',
      enabledThemes: {
        classic: true,
        'premium-3d': true,
      },
      forcedKeys: [],
    },
    features: {
      quran: true,
      'printed-quran': true,
      assistant: true,
      tools: true,
      learning: true,
      quiz: true,
      adhan: true,
      'offline-sync': true,
    },
    tools: {
      'prayer-times': true,
      qibla: true,
      'nearby-mosques': true,
      dua: true,
      hadith: true,
      tasbih: true,
      quiz: true,
      zakat: true,
      calendar: true,
      ramadan: true,
    },
    tasbih: {
      enabledModes: {
        classic: true,
        '3d': true,
      },
      defaultMode: 'classic',
      targetPresets: [33, 99, 100, 1000],
      allowCustomDhikr: true,
    },
    operations: {
      bannerEnabled: false,
      bannerTone: 'info',
      bannerTitle: '',
      bannerMessage: '',
      bannerCtaLabel: '',
      bannerCtaRoute: { kind: 'none' },
      bannerId: 'banner-1',
    },
    defaultAdhanId: DEFAULT_ADHAN_ID,
    ramadan: {
      isConfirmed: false,
      lengthDays: 30,
      defaultImsakMinutesBeforeFajr: 10,
    },
  };
}

export const DEFAULT_APP_RUNTIME_CONFIG: AppRuntimeConfig = createDefaultAppRuntimeConfig();

function cleanText(raw: unknown, fallback: string, maxLen: number): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  return cleaned.length > 0 ? cleaned.slice(0, maxLen) : fallback;
}

function cleanOptionalText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

export function isSafeBrandLogoValue(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return false;
  if (trimmed === DEFAULT_BRAND_LOGO_ASSET) return true;
  if (trimmed.startsWith('/api/config/logo')) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return !/[<>"'`\s]/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && !trimmed.toLowerCase().endsWith('.svg');
  } catch {
    return false;
  }
}

export function normalizeBrandLogoValue(raw: unknown): string {
  if (isSafeBrandLogoValue(raw)) {
    return raw.trim();
  }
  return DEFAULT_BRAND_LOGO_ASSET;
}

export function resolveBrandMediaUrl(logoUrl?: string): string {
  const safe = normalizeBrandLogoValue(logoUrl);
  if (safe.startsWith('/api/')) {
    const apiBase = getEffectiveApiBase();
    return apiBase ? `${apiBase}${safe}` : safe;
  }
  if (safe.startsWith('https://')) {
    return safe;
  }
  return resolvePublicAsset(safe);
}

function normalizeBannerRoute(raw: unknown): AppBannerCtaRoute {
  if (!raw || typeof raw !== 'object') return { kind: 'none' };
  const route = raw as Partial<AppBannerCtaRoute>;
  if (route.kind === 'tab' && route.tab && ALLOWED_TABS.has(route.tab)) {
    return { kind: 'tab', tab: route.tab };
  }
  if (route.kind === 'tool' && route.tool && ALLOWED_TOOLS.has(route.tool)) {
    return { kind: 'tool', tool: route.tool };
  }
  if (
    route.kind === 'settings' &&
    route.settingsSection &&
    ALLOWED_SETTINGS_SECTIONS.has(route.settingsSection)
  ) {
    return { kind: 'settings', settingsSection: route.settingsSection };
  }
  return { kind: 'none' };
}

export function normalizeAppRuntimeConfig(raw: unknown): AppRuntimeConfig {
  const def = createDefaultAppRuntimeConfig();
  if (!raw || typeof raw !== 'object') {
    return def;
  }
  const src = raw as Partial<AppRuntimeConfig>;

  const enabledClassic =
    typeof src.themes?.enabledThemes?.classic === 'boolean'
      ? src.themes.enabledThemes.classic
      : def.themes.enabledThemes.classic;
  const enabledPremium =
    typeof src.themes?.enabledThemes?.['premium-3d'] === 'boolean'
      ? src.themes.enabledThemes['premium-3d']
      : def.themes.enabledThemes['premium-3d'];

  const safeEnabledThemes: Record<AppThemeId, boolean> =
    !enabledClassic && !enabledPremium
      ? { classic: true, 'premium-3d': false }
      : { classic: enabledClassic, 'premium-3d': enabledPremium };

  let defaultTheme: AppThemeId =
    src.themes?.defaultTheme === 'premium-3d' ? 'premium-3d' : 'classic';
  if (!safeEnabledThemes[defaultTheme]) {
    defaultTheme = safeEnabledThemes.classic ? 'classic' : 'premium-3d';
  }

  const defaultColorMode: ThemeMode =
    src.themes?.defaultColorMode === 'dark' ? 'dark' : 'light';
  const defaultLanguage: AppLanguage =
    src.themes?.defaultLanguage === 'bn' || src.themes?.defaultLanguage === 'ar'
      ? src.themes.defaultLanguage
      : 'en';

  const allowedForced = new Set<AppConfigOverrideKey>(['appTheme', 'theme', 'language']);
  const forcedKeys = Array.isArray(src.themes?.forcedKeys)
    ? Array.from(
        new Set(
          src.themes.forcedKeys.filter((k): k is AppConfigOverrideKey =>
            allowedForced.has(k as AppConfigOverrideKey)
          )
        )
      )
    : [];

  const features = { ...def.features };
  for (const key of APP_FEATURE_KEYS) {
    if (typeof src.features?.[key] === 'boolean') {
      features[key] = src.features[key];
    }
  }

  const tools = { ...def.tools };
  for (const key of APP_TOOL_KEYS) {
    if (typeof src.tools?.[key] === 'boolean') {
      tools[key] = src.tools[key];
    }
  }
  // Keep quiz and prayer-times consistent with feature switches where appropriate
  if (!features.quiz) {
    tools.quiz = false;
  }

  const tasbihClassic =
    typeof src.tasbih?.enabledModes?.classic === 'boolean'
      ? src.tasbih.enabledModes.classic
      : def.tasbih.enabledModes.classic;
  const tasbih3d =
    typeof src.tasbih?.enabledModes?.['3d'] === 'boolean'
      ? src.tasbih.enabledModes['3d']
      : def.tasbih.enabledModes['3d'];
  const safeTasbihModes: Record<AppTasbihMode, boolean> =
    !tasbihClassic && !tasbih3d ? { classic: true, '3d': false } : { classic: tasbihClassic, '3d': tasbih3d };

  let defaultTasbihMode: AppTasbihMode =
    src.tasbih?.defaultMode === '3d' ? '3d' : 'classic';
  if (!safeTasbihModes[defaultTasbihMode]) {
    defaultTasbihMode = safeTasbihModes.classic ? 'classic' : '3d';
  }

  const rawPresets = Array.isArray(src.tasbih?.targetPresets)
    ? src.tasbih.targetPresets
        .map((n) => Math.floor(Number(n)))
        .filter((n) => Number.isFinite(n) && n >= 1 && n <= 10000)
    : def.tasbih.targetPresets;
  const targetPresets = Array.from(new Set(rawPresets)).sort((a, b) => a - b).slice(0, 8);

  const bannerTone =
    src.operations?.bannerTone === 'emerald' || src.operations?.bannerTone === 'amber'
      ? src.operations.bannerTone
      : 'info';

  return {
    version: typeof src.version === 'number' && src.version > 0 ? Math.floor(src.version) : 1,
    overrideRevision:
      typeof src.overrideRevision === 'number' && src.overrideRevision > 0
        ? Math.floor(src.overrideRevision)
        : 1,
    updatedAt:
      typeof src.updatedAt === 'string' && src.updatedAt ? src.updatedAt : def.updatedAt,
    updatedBy: typeof src.updatedBy === 'string' ? src.updatedBy.slice(0, 120) : undefined,
    branding: {
      appName: cleanText(src.branding?.appName, def.branding.appName, 40),
      tagline: cleanText(src.branding?.tagline, def.branding.tagline, 90),
      arabicMark: cleanText(src.branding?.arabicMark, def.branding.arabicMark, 48),
      logoUrl: normalizeBrandLogoValue(src.branding?.logoUrl),
      attributionText: cleanOptionalText(
        src.branding?.attributionText ?? def.branding.attributionText,
        80
      ),
    },
    themes: {
      defaultTheme,
      defaultColorMode,
      defaultLanguage,
      enabledThemes: safeEnabledThemes,
      forcedKeys,
    },
    features,
    tools,
    tasbih: {
      enabledModes: safeTasbihModes,
      defaultMode: defaultTasbihMode,
      targetPresets: targetPresets.length > 0 ? targetPresets : [...def.tasbih.targetPresets],
      allowCustomDhikr:
        typeof src.tasbih?.allowCustomDhikr === 'boolean'
          ? src.tasbih.allowCustomDhikr
          : def.tasbih.allowCustomDhikr,
    },
    operations: {
      bannerEnabled: Boolean(src.operations?.bannerEnabled),
      bannerTone,
      bannerTitle: cleanOptionalText(src.operations?.bannerTitle, 80),
      bannerMessage: cleanOptionalText(src.operations?.bannerMessage, 240),
      bannerCtaLabel: cleanOptionalText(src.operations?.bannerCtaLabel, 40),
      bannerCtaRoute: normalizeBannerRoute(src.operations?.bannerCtaRoute),
      bannerId: cleanText(src.operations?.bannerId, 'banner-1', 64),
    },
    defaultAdhanId: resolveEffectiveDefaultAdhanId(src),
    ramadan: normalizeRamadanConfig(src.ramadan),
    ...(src.contentVersions && typeof src.contentVersions === 'object'
      ? {
          contentVersions: {
            quranRevision:
              typeof src.contentVersions.quranRevision === 'number' &&
              Number.isFinite(src.contentVersions.quranRevision) &&
              src.contentVersions.quranRevision >= 1
                ? Math.floor(src.contentVersions.quranRevision)
                : 1,
            quranSurahRevisions: normalizeSurahRevisionMapLocal(
              src.contentVersions.quranSurahRevisions
            ),
            pronunciationVersion: cleanText(
              src.contentVersions.pronunciationVersion,
              'bundled-1.0.0',
              48
            ),
            pronunciationRevision:
              typeof src.contentVersions.pronunciationRevision === 'number' &&
              Number.isFinite(src.contentVersions.pronunciationRevision) &&
              src.contentVersions.pronunciationRevision >= 1
                ? Math.floor(src.contentVersions.pronunciationRevision)
                : 1,
            pronunciationHasRemote: Boolean(src.contentVersions.pronunciationHasRemote),
            ...(typeof src.contentVersions.pronunciationSha256 === 'string' &&
            /^[a-f0-9]{64}$/i.test(src.contentVersions.pronunciationSha256.trim())
              ? { pronunciationSha256: src.contentVersions.pronunciationSha256.trim().toLowerCase() }
              : {}),
          },
        }
      : {}),
  };
}

function normalizeSurahRevisionMapLocal(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    if (!/^\d{1,3}$/.test(k)) continue;
    const surahNum = Number(k);
    if (surahNum < 1 || surahNum > 114) continue;
    const rev = Math.floor(Number(v));
    if (Number.isFinite(rev) && rev >= 1) {
      out[String(surahNum)] = rev;
    }
  }
  return out;
}

export function isFeatureEnabledInConfig(
  config: AppRuntimeConfig,
  feature: AppFeatureKey
): boolean {
  if (feature === 'printed-quran' && !config.features.quran) {
    return false;
  }
  return config.features[feature] !== false;
}

export function isToolEnabledInConfig(
  config: AppRuntimeConfig,
  tool: ToolId
): boolean {
  if (tool === 'overview') return config.features.tools !== false;
  if (!config.features.tools) return false;
  if (tool === 'quiz' && !config.features.quiz) return false;
  return config.tools[tool] !== false;
}

export function resolveEffectiveAppTheme(
  requested: AppThemeId | undefined,
  config: AppRuntimeConfig
): AppThemeId {
  const candidate = requested ?? config.themes.defaultTheme;
  if (config.themes.enabledThemes[candidate]) {
    return candidate;
  }
  return config.themes.enabledThemes[config.themes.defaultTheme]
    ? config.themes.defaultTheme
    : config.themes.enabledThemes.classic
      ? 'classic'
      : 'premium-3d';
}

export function countEnabledThemes(config: AppRuntimeConfig): number {
  return (config.themes.enabledThemes.classic ? 1 : 0) +
    (config.themes.enabledThemes['premium-3d'] ? 1 : 0);
}

export const CONFIG_REV_STORAGE_KEY = 'qalb_applied_config_rev';
export const CONFIG_DEFAULT_THEME_STORAGE_KEY = 'qalb_applied_default_theme';
export const USER_THEME_OVERRIDE_REV_STORAGE_KEY = 'qalb_user_theme_override_rev';

export interface ConfigSyncState {
  lastAppliedRev: number;
  lastAppliedDefaultTheme: AppThemeId | null;
  userThemeOverrideRev: number;
}

export interface ConfigPreferencesPatchResult {
  patch: Partial<{
    appTheme: AppThemeId;
    theme: ThemeMode;
    language: AppLanguage;
  }>;
  nextLastAppliedRev: number;
  nextLastAppliedDefaultTheme: AppThemeId;
  clearUserThemeOverride: boolean;
  didAdvanceRevision: boolean;
}

/**
 * Determines which preference updates should be applied from the saved server AppRuntimeConfig.
 * Ensures a newly published Default Theme applies to both Guest Mode and signed-in users
 * (even when forcedKeys does not explicitly include 'appTheme'), while still allowing a user
 * to pick a personal theme inside Settings for the current config revision until the admin
 * publishes a newer revision or changes the Default Theme.
 */
export function resolveConfigPreferencesPatch(
  config: AppRuntimeConfig,
  currentPrefs: {
    appTheme?: AppThemeId;
    theme?: ThemeMode;
    language?: AppLanguage;
  },
  syncState: ConfigSyncState,
  options?: { forceApplyDefaultTheme?: boolean }
): ConfigPreferencesPatchResult {
  const patch: ConfigPreferencesPatchResult['patch'] = {};
  const didAdvanceRevision = config.overrideRevision > syncState.lastAppliedRev;
  const serverDefaultTheme = resolveEffectiveAppTheme(config.themes.defaultTheme, config);
  const forcedAppTheme =
    didAdvanceRevision && config.themes.forcedKeys.includes('appTheme');
  const defaultThemeChangedOrUnapplied =
    syncState.lastAppliedDefaultTheme !== serverDefaultTheme;
  const userOverrodeCurrentRev =
    syncState.userThemeOverrideRev > 0 &&
    syncState.userThemeOverrideRev >= config.overrideRevision;

  let clearUserThemeOverride = false;

  if (options?.forceApplyDefaultTheme || forcedAppTheme) {
    patch.appTheme = serverDefaultTheme;
    clearUserThemeOverride = true;
  } else if (defaultThemeChangedOrUnapplied && !userOverrodeCurrentRev) {
    patch.appTheme = serverDefaultTheme;
    if (syncState.userThemeOverrideRev > 0 && config.overrideRevision > syncState.userThemeOverrideRev) {
      clearUserThemeOverride = true;
    }
  }

  if (didAdvanceRevision) {
    if (config.themes.forcedKeys.includes('theme')) {
      patch.theme = config.themes.defaultColorMode;
    }
    if (config.themes.forcedKeys.includes('language')) {
      patch.language = config.themes.defaultLanguage;
    }
  }

  // Always enforce that the active theme is enabled in server config
  const effectiveCandidate = patch.appTheme ?? currentPrefs.appTheme;
  const validAppTheme = resolveEffectiveAppTheme(effectiveCandidate, config);
  if (validAppTheme !== currentPrefs.appTheme) {
    patch.appTheme = validAppTheme;
  }

  return {
    patch,
    nextLastAppliedRev: Math.max(syncState.lastAppliedRev, config.overrideRevision),
    nextLastAppliedDefaultTheme: serverDefaultTheme,
    clearUserThemeOverride,
    didAdvanceRevision,
  };
}

/**
 * Returns a non-destructive patch for AdhanSettings.defaultTrackId when the user
 * has NOT explicitly selected a personal default Adhan.
 * - defaultTrackIdIsCustom === true -> always preserve user's choice.
 * - defaultTrackIdIsCustom === false -> follow remote defaultAdhanId updates.
 * - defaultTrackIdIsCustom === undefined (legacy saved state) -> preserve if user
 *   had already switched away from stock DEFAULT_ADHAN_ID; otherwise follow remote default.
 */
export function resolveRemoteDefaultAdhanPatch(
  config: { defaultAdhanId?: string } | null | undefined,
  currentAdhanSettings?: {
    defaultTrackId?: string;
    defaultTrackIdIsCustom?: boolean;
  } | null
): { defaultTrackId: SupportedAdhanId; defaultTrackIdIsCustom: false } | null {
  const remoteDefaultId = resolveEffectiveDefaultAdhanId(config);
  const isCustom = currentAdhanSettings?.defaultTrackIdIsCustom;
  const currentTrackId = currentAdhanSettings?.defaultTrackId;

  if (isCustom === true) {
    return null;
  }
  if (
    isCustom === undefined &&
    typeof currentTrackId === 'string' &&
    currentTrackId.length > 0 &&
    currentTrackId !== DEFAULT_ADHAN_ID
  ) {
    return null;
  }
  if (currentTrackId === remoteDefaultId && isCustom === false) {
    return null;
  }
  return {
    defaultTrackId: remoteDefaultId,
    defaultTrackIdIsCustom: false,
  };
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoCalendarDate(raw: string): boolean {
  if (!ISO_DATE_RE.test(raw)) return false;
  const [y, m, d] = raw.split('-').map(Number);
  if (!y || y < 2020 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function normalizeRamadanConfig(raw: unknown): AppRamadanConfig {
  const def: AppRamadanConfig = {
    isConfirmed: false,
    lengthDays: 30,
    defaultImsakMinutesBeforeFajr: 10,
  };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return def;
  const src = raw as Partial<AppRamadanConfig>;
  const officialStartDate =
    typeof src.officialStartDate === 'string' &&
    isValidIsoCalendarDate(src.officialStartDate.trim())
      ? src.officialStartDate.trim()
      : undefined;
  const lengthDays: 29 | 30 = src.lengthDays === 29 ? 29 : 30;
  const rawImsak = Math.floor(Number(src.defaultImsakMinutesBeforeFajr));
  const defaultImsakMinutesBeforeFajr = Number.isFinite(rawImsak)
    ? Math.max(0, Math.min(30, rawImsak))
    : 10;
  const note =
    typeof src.note === 'string'
      ? src.note.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 180)
      : '';

  return {
    ...(officialStartDate ? { officialStartDate } : {}),
    isConfirmed: Boolean(officialStartDate && src.isConfirmed),
    lengthDays,
    ...(note ? { note } : {}),
    defaultImsakMinutesBeforeFajr,
  };
}

export function validateRamadanConfigInput(
  raw: unknown
): { valid: true; value: AppRamadanConfig } | { valid: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Invalid ramadan config: must be an object.' };
  }
  const src = raw as Record<string, unknown>;
  if (src.officialStartDate !== undefined && src.officialStartDate !== null && src.officialStartDate !== '') {
    if (typeof src.officialStartDate !== 'string' || !isValidIsoCalendarDate(src.officialStartDate.trim())) {
      return {
        valid: false,
        error: 'Invalid ramadan.officialStartDate: expected valid YYYY-MM-DD date.',
      };
    }
  }
  if (src.lengthDays !== undefined && src.lengthDays !== 29 && src.lengthDays !== 30) {
    return {
      valid: false,
      error: 'Invalid ramadan.lengthDays: must be 29 or 30.',
    };
  }
  if (src.defaultImsakMinutesBeforeFajr !== undefined) {
    const mins = Number(src.defaultImsakMinutesBeforeFajr);
    if (!Number.isFinite(mins) || mins < 0 || mins > 30) {
      return {
        valid: false,
        error: 'Invalid ramadan.defaultImsakMinutesBeforeFajr: must be between 0 and 30.',
      };
    }
  }
  return { valid: true, value: normalizeRamadanConfig(raw) };
}

