import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Home,
  Layers,
  Megaphone,
  Moon,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  User,
  WifiOff,
  X,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { getTranslations } from '../../i18n/translations';
import { usePWAInstall } from '../../services/pwa';
import type { MainTab } from '../../types/noor';
import { countEnabledThemes, resolveBrandMediaUrl } from '../../utils/appConfig';
import { resolvePublicAsset } from '../../utils/assetUrl';
import { UserAvatar } from '../profile/UserAvatar';
import { AdhanPlayerBar } from './AdhanPlayerBar';
import { IslamicCalligraphyBackdrop } from './IslamicCalligraphyBackdrop';

const TAB_ACCENTS: Record<
  MainTab,
  {
    activeGradient: string;
    activeText: string;
    topBar: string;
  }
> = {
  home: {
    activeGradient: 'from-sky-500 to-blue-600',
    activeText: 'text-sky-600 dark:text-sky-300',
    topBar: 'from-sky-400 to-blue-500',
  },
  quran: {
    activeGradient: 'from-emerald-500 to-teal-600',
    activeText: 'text-emerald-600 dark:text-emerald-300',
    topBar: 'from-emerald-400 to-teal-500',
  },
  assistant: {
    activeGradient: 'from-violet-500 to-indigo-600',
    activeText: 'text-violet-600 dark:text-violet-300',
    topBar: 'from-violet-400 to-indigo-500',
  },
  tools: {
    activeGradient: 'from-cyan-500 to-teal-600',
    activeText: 'text-cyan-600 dark:text-cyan-300',
    topBar: 'from-cyan-400 to-teal-500',
  },
  profile: {
    activeGradient: 'from-amber-400 to-orange-500',
    activeText: 'text-amber-600 dark:text-amber-300',
    topBar: 'from-amber-400 to-orange-500',
  },
  settings: {
    activeGradient: 'from-sky-500 to-indigo-600',
    activeText: 'text-sky-600 dark:text-sky-300',
    topBar: 'from-sky-400 to-indigo-500',
  },
};

export function NavigationShell({ children }: { children: React.ReactNode }) {
  const {
    activeTab,
    setActiveTab,
    openTool,
    openNobleQuran,
    openSettingsSection,
    preferences,
    toggleTheme,
    toggleAppTheme,
    isOnline,
    authUser,
    adhanPlayerState,
    unreadAnnouncementsCount,
    profileDisplayName,
    hasCustomProfileName,
    profileAvatarUrl,
    appConfig,
    isFeatureEnabled,
    isOperationsBannerVisible,
    dismissOperationsBanner,
  } = useNoor();
  const t = getTranslations(preferences.language);
  const { swNeedsRefresh, applySwUpdate } = usePWAInstall();
  const isPremium3D = preferences.appTheme === 'premium-3d';
  const isHomeTab = activeTab === 'home';
  const isAssistantTab = activeTab === 'assistant';
  const canSwitchAppTheme = countEnabledThemes(appConfig) >= 2;
  const brandName = appConfig.branding.appName || t.appName;
  const brandLogoSrc = resolveBrandMediaUrl(appConfig.branding.logoUrl);
  const ops = appConfig.operations;
  const showOpsBanner =
    isOperationsBannerVisible &&
    ops.bannerEnabled &&
    Boolean(ops.bannerTitle.trim() || ops.bannerMessage.trim());
  const hasTopBanners =
    swNeedsRefresh || adhanPlayerState.status !== 'idle' || showOpsBanner;
  const isAtmosphericHome = isPremium3D && isHomeTab && !hasTopBanners;

  const allNavItems: Array<{
    id: MainTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'home', label: t.nav.home, icon: Home },
    { id: 'quran', label: t.nav.quran, icon: BookOpen },
    { id: 'assistant', label: t.nav.assistant, icon: Sparkles },
    { id: 'tools', label: t.nav.tools, icon: Compass },
    { id: 'profile', label: t.nav.profile, icon: User },
  ];

  const navItems = allNavItems.filter((item) => {
    if (item.id === 'quran') return isFeatureEnabled('quran');
    if (item.id === 'assistant') return isFeatureEnabled('assistant');
    if (item.id === 'tools') return isFeatureEnabled('tools');
    return true;
  });

  const mobileGridColsClass =
    navItems.length <= 2
      ? 'grid-cols-2'
      : navItems.length === 3
        ? 'grid-cols-3'
        : navItems.length === 4
          ? 'grid-cols-4'
          : 'grid-cols-5';

  const handleBannerCta = () => {
    const route = ops.bannerCtaRoute;
    if (!route || route.kind === 'none') return;
    if (route.kind === 'settings' && route.settingsSection) {
      openSettingsSection(route.settingsSection);
      return;
    }
    if (route.kind === 'tool' && route.tool) {
      openTool(route.tool);
      return;
    }
    if (route.kind === 'tab' && route.tab) {
      if (route.tab === 'quran') {
        openNobleQuran();
      } else if (route.tab === 'tools') {
        openTool('overview');
      } else {
        setActiveTab(route.tab);
      }
    }
  };

  const handleNavClick = (id: MainTab) => {
    if (id === 'tools') {
      openTool('overview');
    } else if (id === 'quran') {
      openNobleQuran();
    } else {
      setActiveTab(id);
    }
  };

  return (
    <div
      className={`relative flex flex-col overflow-x-clip noor-canvas text-[#0C1E38] dark:text-[#F0F7FF] transition-colors duration-200 ${
        isAssistantTab ? 'h-[100dvh] overflow-y-hidden' : 'min-h-[100dvh]'
      }`}
    >
      <IslamicCalligraphyBackdrop />

      {/* Desktop Top Navigation */}
      <header
        className={
          isAtmosphericHome
            ? 'hidden lg:block fixed top-0 left-0 right-0 z-40 pt-safe px-safe noor-p3d-header-sky'
            : isPremium3D
              ? 'hidden lg:block sticky top-0 z-40 pt-safe px-safe noor-p3d-header'
              : 'hidden lg:block sticky top-0 z-40 pt-safe px-safe bg-white/85 dark:bg-[#09152B]/88 backdrop-blur-xl border-b border-sky-200/70 dark:border-sky-400/15 shadow-[0_6px_24px_-16px_rgba(2,132,199,0.22)]'
        }
      >
        <div className="mx-auto max-w-7xl px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark + emblem */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer group"
          >
            <span
              className={
                isPremium3D
                  ? 'h-9 w-9 rounded-xl bg-[#FDFBF7] p-0.5 shadow-[0_8px_22px_-4px_rgba(217,155,43,0.45),inset_0_1px_0_rgba(255,255,255,0.8)] border border-[#D99B2B]/50 transition-transform group-hover:scale-105 flex items-center justify-center overflow-hidden'
                  : 'h-9 w-9 rounded-xl bg-[#FDFBF7] p-0.5 shadow-[0_4px_14px_-4px_rgba(9,43,103,0.28)] border border-[#D99B2B]/40 transition-transform group-hover:scale-105 flex items-center justify-center overflow-hidden'
              }
            >
              <img
                src={brandLogoSrc}
                alt={brandName}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  if (e.currentTarget.dataset.fallbackApplied) return;
                  e.currentTarget.dataset.fallbackApplied = '1';
                  e.currentTarget.src = resolvePublicAsset('qalb-logo.jpg');
                }}
                className="h-full w-full object-cover rounded-[9px]"
              />
            </span>
            <span
              className={
                isPremium3D
                  ? 'font-display text-xl font-bold tracking-[0.04em] bg-gradient-to-r from-[#092B67] via-[#0B6878] to-[#D99B2B] dark:from-[#FDFBF7] dark:via-[#FDE68A] dark:to-teal-300 bg-clip-text text-transparent'
                  : 'font-display text-xl font-bold tracking-[0.04em] bg-gradient-to-r from-[#092B67] via-[#0D9488] to-[#B7791F] dark:from-[#FDFBF7] dark:via-teal-300 dark:to-[#FDE68A] bg-clip-text text-transparent'
              }
            >
              {brandName}
            </span>
          </button>

          {/* Zone 2: 5 concise single-line text links */}
          <nav
            className={
              isPremium3D
                ? 'flex items-center gap-2 rounded-2xl bg-white/55 dark:bg-[#0D2148]/65 border border-white/75 dark:border-sky-400/20 px-2 py-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]'
                : 'flex items-center gap-7'
            }
            aria-label="Main navigation"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              const accent = TAB_ACCENTS[item.id];
              if (isPremium3D) {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-walkthrough-id={item.id === 'home' ? 'nav-home-link' : undefined}
                    onClick={() => handleNavClick(item.id)}
                    className={`relative inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                      isActive
                        ? 'bg-gradient-to-r from-sky-500 via-blue-600 to-cyan-500 text-white shadow-[0_8px_18px_-6px_rgba(14,165,233,0.65),inset_0_1px_0_rgba(255,255,255,0.45)]'
                        : 'text-[#365678] dark:text-[#A4C3E4] hover:text-[#0C1E38] dark:hover:text-white hover:bg-white/70 dark:hover:bg-sky-400/12'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              }
              return (
                <button
                  key={item.id}
                  type="button"
                  data-walkthrough-id={item.id === 'home' ? 'nav-home-link' : undefined}
                  onClick={() => handleNavClick(item.id)}
                  className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? `${accent.activeText} font-semibold`
                      : 'text-[#496584] dark:text-[#98B4D4] hover:text-[#0C1E38] dark:hover:text-sky-100'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      className={`absolute inset-x-0 -bottom-[17px] h-[3px] rounded-full bg-gradient-to-r ${accent.topBar} shadow-[0_0_12px_rgba(56,189,248,0.65)]`}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Online status + Quick App Theme Switch + Light/Dark + Settings */}
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                isOnline
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}
              title={isOnline ? t.status.online : t.status.offline}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isOnline
                    ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.9)]'
                    : 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]'
                }`}
              />
              <span>{isOnline ? t.status.online : t.status.offline}</span>
            </span>

            {(profileAvatarUrl || hasCustomProfileName || authUser) && (
              <button
                type="button"
                data-testid="desktop-header-profile-chip"
                onClick={() => setActiveTab('profile')}
                title={profileDisplayName}
                className={
                  isPremium3D
                    ? 'inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/85 dark:border-sky-400/30 bg-white/85 dark:bg-[#10264F]/90 pl-1.5 pr-3 py-1 text-xs font-semibold text-[#0C1E38] dark:text-sky-100 shadow-[0_6px_16px_-6px_rgba(14,116,184,0.32)] hover:border-sky-400 transition-all cursor-pointer'
                    : 'inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-sky-200 dark:border-sky-400/25 bg-white dark:bg-[#0E1E3A] pl-1.5 pr-3 py-1 text-xs font-semibold text-[#0C1E38] dark:text-sky-100 hover:border-sky-400 transition-colors cursor-pointer'
                }
              >
                <UserAvatar
                  size="sm"
                  src={profileAvatarUrl}
                  name={profileDisplayName}
                  showInitials={hasCustomProfileName}
                />
                <span className="max-w-[92px] truncate">
                  {profileDisplayName.split(' ')[0]}
                </span>
              </button>
            )}

            {canSwitchAppTheme && (
              <button
                type="button"
                onClick={toggleAppTheme}
                aria-label={
                  isPremium3D
                    ? 'Switch to Classic QALB theme'
                    : 'Switch to QALB Premium 3D theme'
                }
                title={
                  isPremium3D
                    ? 'Active: QALB Premium 3D · Click for Classic QALB'
                    : 'Active: Classic QALB · Click for QALB Premium 3D'
                }
                data-testid="header-app-theme-toggle"
                className={
                  isPremium3D
                    ? 'inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border border-white/80 dark:border-cyan-400/35 bg-gradient-to-r from-cyan-400/25 via-sky-400/20 to-emerald-400/25 px-3 py-1.5 text-xs font-bold text-[#0D3868] dark:text-cyan-200 shadow-[0_6px_16px_-6px_rgba(14,165,233,0.42),inset_0_1px_0_rgba(255,255,255,0.85)] hover:brightness-105 transition-all cursor-pointer'
                    : 'inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-sky-200 dark:border-sky-400/25 bg-white dark:bg-[#0E1E3A] px-2.5 py-1.5 text-xs font-medium text-[#0C1E38] dark:text-sky-100 hover:border-sky-400 transition-colors cursor-pointer'
                }
              >
                <Layers className="h-3.5 w-3.5 text-sky-600 dark:text-cyan-300" />
                <span className="hidden xl:inline">
                  {isPremium3D ? '3D Glass' : 'Classic'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                preferences.theme === 'dark' ? t.profile.lightMode : t.profile.darkMode
              }
              className={
                isPremium3D
                  ? 'inline-flex h-[38px] w-[38px] items-center justify-center rounded-full border border-white/85 dark:border-sky-400/30 bg-white/85 dark:bg-[#10264F]/90 text-[#0C1E38] dark:text-sky-100 shadow-[0_6px_16px_-6px_rgba(14,116,184,0.35),inset_0_1px_0_rgba(255,255,255,0.95)] hover:border-sky-400 transition-all cursor-pointer'
                  : 'inline-flex min-h-[38px] items-center justify-center rounded-xl border border-sky-200 dark:border-sky-400/25 bg-white dark:bg-[#0E1E3A] px-3 py-1.5 text-xs font-medium text-[#0C1E38] dark:text-sky-100 hover:border-sky-400 transition-colors cursor-pointer'
              }
            >
              {preferences.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-300" />
              ) : (
                <Moon className="h-4 w-4 text-sky-600" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              aria-label={t.nav.openSettings}
              title={t.nav.openSettings}
              className={
                isPremium3D
                  ? `relative inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      activeTab === 'settings'
                        ? 'border-transparent bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-[0_8px_18px_-6px_rgba(14,165,233,0.65)]'
                        : 'border-white/85 dark:border-sky-400/30 bg-white/85 dark:bg-[#10264F]/90 text-[#0C1E38] dark:text-sky-100 shadow-[0_6px_16px_-6px_rgba(14,116,184,0.35),inset_0_1px_0_rgba(255,255,255,0.95)] hover:border-sky-400'
                    }`
                  : `relative inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      activeTab === 'settings'
                        ? 'border-transparent bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-md shadow-sky-500/30'
                        : 'border-sky-200 dark:border-sky-400/25 bg-white dark:bg-[#0E1E3A] text-[#0C1E38] dark:text-sky-100 hover:border-sky-400'
                    }`
              }
            >
              <Settings
                className={`h-4 w-4 ${
                  activeTab === 'settings' ? 'text-white' : 'text-sky-600 dark:text-sky-300'
                }`}
              />
              <span className="hidden xl:inline">{t.nav.settings}</span>
              {unreadAnnouncementsCount > 0 && (
                <span
                  aria-label={`${unreadAnnouncementsCount} unread updates`}
                  className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-500 px-1 text-[9px] font-bold text-white tabular-nums"
                >
                  {unreadAnnouncementsCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Compact Top App Bar */}
      <header
        className={
          isAtmosphericHome
            ? 'lg:hidden fixed top-0 left-0 right-0 z-40 pt-safe px-safe noor-p3d-header-sky'
            : isPremium3D
              ? 'lg:hidden sticky top-0 z-40 pt-safe px-safe noor-p3d-header'
              : 'lg:hidden sticky top-0 z-40 pt-safe px-safe bg-white/88 dark:bg-[#09152B]/90 backdrop-blur-xl border-b border-sky-200/70 dark:border-sky-400/15'
        }
      >
        <div className="h-[54px] px-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span
              className={
                isPremium3D
                  ? 'h-8 w-8 rounded-xl bg-[#FDFBF7] p-0.5 shadow-[0_6px_16px_-4px_rgba(217,155,43,0.45),inset_0_1px_0_rgba(255,255,255,0.75)] border border-[#D99B2B]/50 flex items-center justify-center overflow-hidden'
                  : 'h-8 w-8 rounded-lg bg-[#FDFBF7] p-0.5 shadow-sm border border-[#D99B2B]/40 flex items-center justify-center overflow-hidden'
              }
            >
              <img
                src={brandLogoSrc}
                alt={brandName}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  if (e.currentTarget.dataset.fallbackApplied) return;
                  e.currentTarget.dataset.fallbackApplied = '1';
                  e.currentTarget.src = resolvePublicAsset('qalb-logo.jpg');
                }}
                className="h-full w-full object-cover rounded-[7px]"
              />
            </span>
            <span
              className={
                isPremium3D
                  ? 'font-display text-lg font-bold tracking-[0.04em] bg-gradient-to-r from-[#092B67] via-[#0B6878] to-[#D99B2B] dark:from-[#FDFBF7] dark:via-[#FDE68A] dark:to-teal-300 bg-clip-text text-transparent'
                  : 'font-display text-lg font-bold tracking-[0.04em] bg-gradient-to-r from-[#092B67] via-[#0D9488] to-[#B7791F] dark:from-[#FDFBF7] dark:via-teal-300 dark:to-[#FDE68A] bg-clip-text text-transparent'
              }
            >
              {brandName}
            </span>
          </button>

          <div className="flex items-center gap-1.5 min-w-0 px-1">
            {!isOnline && (
              <WifiOff
                className="h-3.5 w-3.5 text-amber-500 shrink-0"
                aria-label={t.status.offline}
              />
            )}
            <span className="text-sm font-semibold text-[#0C1E38] dark:text-sky-50 truncate">
              {activeTab === 'settings'
                ? t.nav.settings
                : (navItems.find((i) => i.id === activeTab)?.label ?? t.nav.home)}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {canSwitchAppTheme && (
              <button
                type="button"
                onClick={toggleAppTheme}
                aria-label={
                  isPremium3D
                    ? 'Switch to Classic QALB theme'
                    : 'Switch to QALB Premium 3D theme'
                }
                title={
                  isPremium3D
                    ? 'Active: QALB Premium 3D · Tap for Classic QALB'
                    : 'Active: Classic QALB · Tap for QALB Premium 3D'
                }
                data-testid="mobile-app-theme-toggle"
                className={
                  isPremium3D
                    ? 'h-[38px] w-[38px] flex items-center justify-center rounded-full border border-white/85 dark:border-cyan-400/35 bg-gradient-to-br from-cyan-400/25 to-emerald-400/25 text-sky-700 dark:text-cyan-200 shadow-[0_6px_14px_-6px_rgba(14,165,233,0.45),inset_0_1px_0_rgba(255,255,255,0.9)] transition-all cursor-pointer'
                    : 'min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/70 dark:bg-[#0E1E3A] text-sky-600 dark:text-sky-300 hover:bg-sky-100/70 dark:hover:bg-sky-500/15 transition-colors cursor-pointer'
                }
              >
                <Layers className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                preferences.theme === 'dark' ? t.profile.lightMode : t.profile.darkMode
              }
              className={
                isPremium3D
                  ? 'h-[38px] w-[38px] flex items-center justify-center rounded-full border border-white/85 dark:border-sky-400/30 bg-white/85 dark:bg-[#10264F]/90 text-sky-600 dark:text-sky-300 shadow-[0_6px_14px_-6px_rgba(14,116,184,0.35),inset_0_1px_0_rgba(255,255,255,0.95)] transition-all cursor-pointer'
                  : 'min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/70 dark:bg-[#0E1E3A] text-sky-600 dark:text-sky-300 hover:bg-sky-100/70 dark:hover:bg-sky-500/15 transition-colors cursor-pointer'
              }
            >
              {preferences.theme === 'dark' ? (
                <Sun className="h-[18px] w-[18px] text-amber-300" />
              ) : (
                <Moon className="h-[18px] w-[18px]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              aria-label={t.nav.openSettings}
              title={t.nav.openSettings}
              className={
                isPremium3D
                  ? `relative h-[38px] w-[38px] flex items-center justify-center rounded-full border transition-all cursor-pointer ${
                      activeTab === 'settings'
                        ? 'border-transparent bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-[0_6px_16px_-4px_rgba(14,165,233,0.65)]'
                        : 'border-white/85 dark:border-sky-400/30 bg-white/85 dark:bg-[#10264F]/90 text-sky-600 dark:text-sky-300 shadow-[0_6px_14px_-6px_rgba(14,116,184,0.35),inset_0_1px_0_rgba(255,255,255,0.95)]'
                    }`
                  : `relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border transition-all cursor-pointer ${
                      activeTab === 'settings'
                        ? 'border-transparent bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-md'
                        : 'border-sky-200/80 dark:border-sky-400/20 bg-sky-50/70 dark:bg-[#0E1E3A] text-sky-600 dark:text-sky-300 hover:bg-sky-100/70 dark:hover:bg-sky-500/15'
                    }`
              }
            >
              <Settings className="h-[18px] w-[18px]" />
              {unreadAnnouncementsCount > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-emerald-500 text-[9px] font-bold text-white flex items-center justify-center tabular-nums shadow">
                  {unreadAnnouncementsCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Contextual PWA Update Banner */}
      {swNeedsRefresh && (
        <div className="relative z-10 px-safe border-b border-sky-200/70 dark:border-sky-500/15 bg-sky-50/90 dark:bg-[#0B1B36]/92">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-2 flex flex-wrap items-center justify-end gap-2 text-xs">
            <button
              type="button"
              onClick={() => void applySwUpdate()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/15 px-2.5 py-1 font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-500/25 cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" />
              {t.status.updateReady} · {t.status.reloadNow}
            </button>
          </div>
        </div>
      )}

      {/* Global Adhan Now-Playing & Stop/Volume Controls */}
      <div className="relative z-10">
        <AdhanPlayerBar />
      </div>

      {/* Operations / Admin Broadcast Banner (Dismissible) */}
      {showOpsBanner && (
        <div
          role="region"
          aria-label="App announcement"
          className={`relative z-10 px-safe border-b ${
            ops.bannerTone === 'emerald'
              ? 'border-emerald-300/60 dark:border-emerald-400/25 bg-emerald-50/95 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100'
              : ops.bannerTone === 'amber'
                ? 'border-amber-300/65 dark:border-amber-400/25 bg-amber-50/95 dark:bg-amber-950/55 text-amber-950 dark:text-amber-100'
                : 'border-sky-300/60 dark:border-sky-400/25 bg-sky-50/95 dark:bg-[#0C2144]/92 text-[#0C1E38] dark:text-sky-100'
          }`}
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
              <Megaphone className="h-4 w-4 shrink-0 mt-0.5 sm:mt-0 opacity-85" />
              <div className="min-w-0">
                {ops.bannerTitle && (
                  <span className="font-bold mr-1.5">{ops.bannerTitle}</span>
                )}
                {ops.bannerMessage && (
                  <span className="opacity-90">{ops.bannerMessage}</span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {ops.bannerCtaRoute.kind !== 'none' && ops.bannerCtaLabel.trim() && (
                <button
                  type="button"
                  onClick={handleBannerCta}
                  className="min-h-[30px] inline-flex items-center gap-1 rounded-lg bg-[#092B67] dark:bg-sky-400 px-2.5 py-1 text-[11px] font-bold text-white dark:text-[#041023] hover:brightness-110 cursor-pointer whitespace-nowrap"
                >
                  <span>{ops.bannerCtaLabel}</span>
                  <ArrowRight className="h-3 w-3 rtl:rotate-180" />
                </button>
              )}
              <button
                type="button"
                onClick={dismissOperationsBanner}
                aria-label="Dismiss announcement"
                className="h-7 w-7 rounded-lg inline-flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Canvas */}
      <main
        className={
          isAssistantTab
            ? 'relative z-10 flex-1 min-h-0 w-full flex flex-col px-safe overflow-hidden'
            : isPremium3D && isHomeTab
              ? 'relative z-10 flex-1 w-full px-safe'
              : 'relative z-10 flex-1 w-full mx-auto max-w-7xl px-safe'
        }
      >
        <div
          className={
            isAssistantTab
              ? 'flex-1 min-h-0 w-full flex flex-col'
              : isPremium3D && isHomeTab
                ? 'pb-[calc(6.25rem+env(safe-area-inset-bottom,0px))] lg:pb-10'
                : 'px-4 sm:px-6 pt-5 pb-[calc(6.25rem+env(safe-area-inset-bottom,0px))] lg:py-8'
          }
        >
          {children}
        </div>
      </main>

      {/* Mobile Bottom Quick Navigation */}
      <nav
        aria-label="Mobile bottom navigation"
        className={
          isPremium3D
            ? 'lg:hidden fixed bottom-0 left-0 right-0 z-40 noor-p3d-bottom-nav rounded-t-[24px] pb-safe px-safe'
            : 'lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#09162D]/95 backdrop-blur-xl border-t border-sky-200/80 dark:border-sky-400/20 pb-safe px-safe shadow-[0_-10px_32px_-14px_rgba(2,132,199,0.28)]'
        }
      >
        <div className={`grid ${mobileGridColsClass} h-[68px] items-center max-w-lg mx-auto px-1.5`}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const accent = TAB_ACCENTS[item.id];
            if (isPremium3D) {
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-2xl transition-all cursor-pointer ${
                    isActive
                      ? 'text-[#0284C7] dark:text-cyan-300'
                      : 'text-[#4F6E8E] dark:text-[#86A4C4] hover:text-[#0C1E38] dark:hover:text-sky-100'
                  }`}
                >
                  <span
                    className={`flex h-8 w-12 items-center justify-center rounded-xl transition-all ${
                      isActive
                        ? 'bg-gradient-to-b from-[#38BDF8] via-[#0EA5E9] to-[#0284C7] text-white shadow-[0_8px_18px_-4px_rgba(14,165,233,0.7),inset_0_1.5px_0_rgba(255,255,255,0.55)] border border-sky-300/60 scale-105'
                        : 'bg-transparent'
                    }`}
                  >
                    {item.id === 'profile' && profileAvatarUrl ? (
                      <UserAvatar
                        size="xs"
                        src={profileAvatarUrl}
                        name={profileDisplayName}
                        showInitials={hasCustomProfileName}
                        className="ring-1 ring-white/80"
                      />
                    ) : (
                      <Icon className={`h-[18px] w-[18px] ${isActive ? 'stroke-[2.25]' : 'stroke-[1.85]'}`} />
                    )}
                  </span>
                  <span
                    className={`text-[11px] leading-none tracking-tight whitespace-nowrap ${
                      isActive ? 'font-bold' : 'font-medium'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            }
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-2xl transition-all cursor-pointer ${
                  isActive
                    ? accent.activeText
                    : 'text-[#5C7896] dark:text-[#86A4C4] hover:text-[#0C1E38] dark:hover:text-sky-100'
                }`}
              >
                {isActive && (
                  <span
                    className={`absolute top-0.5 h-[3px] w-8 rounded-full bg-gradient-to-r ${accent.topBar}`}
                  />
                )}
                <span
                  className={`flex h-8 w-10 items-center justify-center rounded-xl transition-all ${
                    isActive
                      ? `bg-gradient-to-br ${accent.activeGradient} text-white shadow-md`
                      : 'bg-transparent'
                  }`}
                >
                  {item.id === 'profile' && profileAvatarUrl ? (
                    <UserAvatar
                      size="xs"
                      src={profileAvatarUrl}
                      name={profileDisplayName}
                      showInitials={hasCustomProfileName}
                      className="ring-1 ring-white/80"
                    />
                  ) : (
                    <Icon className={`h-[18px] w-[18px] ${isActive ? 'stroke-[2.25]' : 'stroke-[1.85]'}`} />
                  )}
                </span>
                <span
                  className={`text-[11px] leading-none tracking-tight whitespace-nowrap ${
                    isActive ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
