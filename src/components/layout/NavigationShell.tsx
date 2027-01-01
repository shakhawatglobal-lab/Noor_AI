import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Home,
  Megaphone,
  Play,
  RefreshCw,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { getTranslations } from '../../i18n/translations';
import { usePWAInstall } from '../../services/pwa';
import type { MainTab } from '../../types/noor';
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
    activeTool,
    setActiveTab,
    openTool,
    openNobleQuran,
    openSettingsSection,
    preferences,
    profileDisplayName,
    hasCustomProfileName,
    profileAvatarUrl,
    appConfig,
    isFeatureEnabled,
    isToolEnabled,
    adminPanelOpen,
    isOperationsBannerVisible,
    dismissOperationsBanner,
  } = useNoor();
  const t = getTranslations(preferences.language);
  const { swNeedsRefresh, applySwUpdate } = usePWAInstall();
  const isPremium3D = preferences.appTheme === 'premium-3d';
  const isHomeTab = activeTab === 'home';
  const isAssistantTab = activeTab === 'assistant';
  const isReelsView = activeTab === 'tools' && activeTool === 'reels';
  const isFullScreenView = isAssistantTab || isReelsView;
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [isAuthScreenOpen, setIsAuthScreenOpen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.body.dataset.qalbAuthScreen === '1' : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onAuthScreen = (e: Event) => {
      const detail = (e as CustomEvent<{ active?: boolean }>).detail;
      setIsAuthScreenOpen(Boolean(detail?.active));
    };
    window.addEventListener('qalb:auth-screen', onAuthScreen);
    return () => window.removeEventListener('qalb:auth-screen', onAuthScreen);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !isAssistantTab) {
      setKeyboardOpen(false);
      return;
    }
    const vv = window.visualViewport;
    if (!vv) return;
    const baselineHeight = { current: window.innerHeight };
    const handleViewportChange = () => {
      if (window.innerWidth >= 1024) {
        setKeyboardOpen(false);
        return;
      }
      const maxH = Math.max(baselineHeight.current, window.innerHeight);
      baselineHeight.current = maxH;
      const isOpen = maxH - vv.height > 140;
      setKeyboardOpen(isOpen);
      document.documentElement.dataset.qalbKeyboardOpen = isOpen ? '1' : '0';
    };
    const handleFocusIn = (e: FocusEvent) => {
      if (window.innerWidth >= 1024) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT')) {
        handleViewportChange();
      }
    };
    const handleFocusOut = () => {
      window.setTimeout(handleViewportChange, 120);
    };
    vv.addEventListener('resize', handleViewportChange);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('focusin', handleFocusIn);
    window.addEventListener('focusout', handleFocusOut);
    handleViewportChange();
    return () => {
      vv.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('focusin', handleFocusIn);
      window.removeEventListener('focusout', handleFocusOut);
      delete document.documentElement.dataset.qalbKeyboardOpen;
      setKeyboardOpen(false);
    };
  }, [isAssistantTab]);

  const ops = appConfig.operations;
  const showOpsBanner =
    isOperationsBannerVisible &&
    ops.bannerEnabled &&
    Boolean(ops.bannerTitle.trim() || ops.bannerMessage.trim());

  const reelsLabel =
    preferences.language === 'bn'
      ? 'রিলস'
      : preferences.language === 'ar'
        ? 'الريلز'
        : 'Reels';

  const allNavItems: Array<{
    id: MainTab | 'reels';
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'home', label: t.nav.home, icon: Home },
    { id: 'quran', label: t.nav.quran, icon: BookOpen },
    { id: 'reels', label: reelsLabel, icon: Play },
    { id: 'tools', label: t.nav.tools, icon: Compass },
    { id: 'profile', label: t.nav.profile, icon: User },
  ];

  const navItems = allNavItems.filter((item) => {
    if (item.id === 'quran') return isFeatureEnabled('quran');
    if (item.id === 'reels') return isFeatureEnabled('tools') && isToolEnabled('reels');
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

  const showFloatingAssistant =
    isFeatureEnabled('assistant') &&
    !isReelsView &&
    !isAssistantTab &&
    !adminPanelOpen &&
    !isAuthScreenOpen &&
    !keyboardOpen;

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

  const handleNavClick = (id: MainTab | 'reels') => {
    if (id === 'reels') {
      openTool('reels');
    } else if (id === 'tools') {
      openTool('overview');
    } else if (id === 'quran') {
      openNobleQuran();
    } else {
      setActiveTab(id);
    }
  };

  return (
    <div
      className={`relative flex flex-col overflow-x-clip transition-colors duration-200 ${
        isReelsView
          ? 'h-[100dvh] overflow-hidden bg-[#030811] text-white'
          : `noor-canvas text-[#0C1E38] dark:text-[#F0F7FF] ${
              isAssistantTab ? 'h-[100dvh] overflow-y-hidden' : 'min-h-[100dvh]'
            }`
      }`}
    >
      {!isReelsView && <IslamicCalligraphyBackdrop />}

      {/* Minimal Desktop Navigation Strip (tab switching only — global controls live inside Home Hero) */}
      <header
        className={
          isReelsView
            ? 'hidden'
            : isPremium3D
              ? 'hidden lg:block sticky top-0 z-40 px-safe noor-p3d-header'
              : 'hidden lg:block sticky top-0 z-40 px-safe bg-[#FDFBF7]/90 dark:bg-[#071614]/90 backdrop-blur-md border-b border-[#E7E0CE]/80 dark:border-[#183732]/80'
        }
      >
        <nav
          className="mx-auto max-w-7xl px-6 h-12 flex items-center justify-center gap-7"
          aria-label="Main navigation"
        >
          {navItems.map((item) => {
            const isActive =
              item.id === 'reels'
                ? isReelsView
                : item.id === 'tools'
                  ? activeTab === 'tools' && !isReelsView
                  : activeTab === item.id;
            const accent =
              item.id === 'reels'
                ? {
                    activeGradient: 'from-emerald-500 to-teal-600',
                    activeText: 'text-emerald-600 dark:text-emerald-300',
                    topBar: 'from-emerald-400 to-teal-500',
                  }
                : TAB_ACCENTS[item.id];
            return (
              <button
                key={item.id}
                type="button"
                data-walkthrough-id={item.id === 'home' ? 'nav-home-link' : undefined}
                onClick={() => handleNavClick(item.id)}
                className={`relative py-1.5 text-[13.5px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? isPremium3D
                      ? 'text-[#0284C7] dark:text-cyan-300 font-semibold'
                      : `${accent.activeText} font-semibold`
                    : 'text-[#4F6E6A] dark:text-[#9BBAB3] hover:text-[#0B4F4A] dark:hover:text-[#EAF5F2] font-medium'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    className={`absolute inset-x-0 -bottom-[9px] h-[2px] rounded-full bg-gradient-to-r ${
                      isPremium3D ? 'from-sky-400 to-teal-500' : accent.topBar
                    }`}
                  />
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Contextual PWA Update Banner */}
      {!isReelsView && swNeedsRefresh && (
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
      {!isReelsView && showOpsBanner && (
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
          isReelsView
            ? 'relative z-10 flex-1 min-h-0 w-full flex flex-col overflow-hidden'
            : isAssistantTab
              ? 'relative z-10 flex-1 min-h-0 w-full flex flex-col px-safe overflow-hidden'
              : isPremium3D && isHomeTab
                ? 'relative z-10 flex-1 w-full px-safe'
                : 'relative z-10 flex-1 w-full mx-auto max-w-7xl px-safe'
        }
      >
        <div
          className={
            isFullScreenView
              ? 'flex-1 min-h-0 w-full flex flex-col'
              : isPremium3D && isHomeTab
                ? 'pb-[calc(8.75rem+env(safe-area-inset-bottom,0px))] lg:pb-12'
                : 'px-4 sm:px-6 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] pb-[calc(8.75rem+env(safe-area-inset-bottom,0px))] lg:py-7'
          }
        >
          {children}
        </div>
      </main>

      {/* Premium Floating AI Scholar Assistant Button */}
      {showFloatingAssistant && (
        <button
          type="button"
          onClick={() => setActiveTab('assistant')}
          aria-label="Open AI Scholar"
          title="Open AI Scholar"
          data-testid="floating-ai-assistant-btn"
          className="fixed z-40 bottom-[calc(6.5rem+env(safe-area-inset-bottom,0px))] lg:bottom-[max(1.5rem,env(safe-area-inset-bottom,0px))] ltr:right-[max(1rem,env(safe-area-inset-right,0px))] rtl:left-[max(1rem,env(safe-area-inset-left,0px))] lg:ltr:right-6 lg:rtl:left-6 h-14 w-14 sm:h-[58px] sm:w-[58px] rounded-full bg-gradient-to-br from-emerald-500 via-teal-600 to-[#0B4F4A] text-white shadow-[0_14px_30px_-8px_rgba(4,47,46,0.72),0_4px_14px_-2px_rgba(16,185,129,0.34),inset_0_1.5px_1px_rgba(255,255,255,0.3)] ring-1 ring-emerald-200/30 flex items-center justify-center cursor-pointer transition-transform duration-150 hover:scale-105 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 touch-manipulation select-none"
        >
          <Sparkles className="h-6 w-6 stroke-[1.9]" />
        </button>
      )}

      {/* QALB Signature Floating Glass Dock (Mobile) */}
      <nav
        aria-label="Mobile bottom navigation"
        className={
          isReelsView || (keyboardOpen && isAssistantTab)
            ? 'hidden'
            : 'lg:hidden fixed inset-x-0 z-40 bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] pl-[max(0.875rem,env(safe-area-inset-left,0px))] pr-[max(0.875rem,env(safe-area-inset-right,0px))] flex justify-center pointer-events-none'
        }
      >
        <div
          data-testid="signature-glass-dock"
          className="pointer-events-auto relative w-full max-w-[440px] rounded-[32px] bg-[#071614]/84 backdrop-blur-xl border border-emerald-200/18 shadow-[0_20px_44px_-12px_rgba(2,12,11,0.72),0_6px_16px_-6px_rgba(6,78,59,0.34),inset_0_1px_0_rgba(209,250,229,0.22),inset_0_-1px_0_rgba(4,47,46,0.45)] overflow-visible"
        >
          {/* Subtle top specular glass reflection */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-emerald-200/40 to-transparent rounded-full"
          />

          <div
            className={`grid ${mobileGridColsClass} h-[66px] items-center px-2 overflow-visible`}
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.id === 'reels'
                  ? isReelsView
                  : item.id === 'tools'
                    ? activeTab === 'tools' && !isReelsView
                    : activeTab === item.id;

              // Elevated Center Reels Button
              if (item.id === 'reels') {
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick('reels')}
                    aria-label={item.label}
                    aria-current={isActive ? 'page' : undefined}
                    data-testid="bottom-nav-reels-btn"
                    className="relative h-full min-h-[56px] flex flex-col items-center justify-end pb-[10px] cursor-pointer group focus-visible:outline-none touch-manipulation"
                  >
                    <span
                      className={`absolute left-1/2 -translate-x-1/2 -top-[18px] h-[52px] w-[52px] rounded-full bg-gradient-to-br from-emerald-400 via-teal-500 to-[#0B5D56] text-white flex items-center justify-center ring-[3.5px] ring-[#071614]/95 transition-all duration-150 group-active:scale-90 group-hover:scale-105 ${
                        isActive
                          ? 'shadow-[0_12px_28px_-4px_rgba(16,185,129,0.6),0_4px_12px_-2px_rgba(2,12,11,0.7),inset_0_1.5px_1px_rgba(255,255,255,0.48)] scale-[1.04]'
                          : 'shadow-[0_10px_24px_-5px_rgba(16,185,129,0.42),0_4px_10px_-2px_rgba(2,12,11,0.68),inset_0_1.5px_1px_rgba(255,255,255,0.4)]'
                      }`}
                    >
                      {/* Delicate top inner gloss */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-2.5 top-1 h-2.5 rounded-full bg-gradient-to-b from-white/30 to-transparent"
                      />
                      <Play className="relative h-[21px] w-[21px] fill-white ltr:ml-0.5 rtl:mr-0.5 drop-shadow-[0_1px_2px_rgba(4,47,46,0.4)]" />
                    </span>
                    <span
                      className={`text-[10.5px] leading-none tracking-tight whitespace-nowrap transition-colors duration-200 ${
                        isActive
                          ? 'font-bold text-emerald-300'
                          : 'font-semibold text-emerald-100/90 group-hover:text-white'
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
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-2xl transition-all duration-200 cursor-pointer touch-manipulation active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                    isActive
                      ? 'text-emerald-200'
                      : 'text-[#C8D8D4]/75 hover:text-[#F0FAF7]'
                  }`}
                >
                  <span
                    className={`flex h-8 w-10 items-center justify-center rounded-full transition-all duration-200 ${
                      isActive
                        ? 'bg-emerald-400/18 text-emerald-300 shadow-[inset_0_1px_0_rgba(167,243,208,0.22)]'
                        : 'bg-transparent'
                    }`}
                  >
                    {item.id === 'profile' && profileAvatarUrl ? (
                      <UserAvatar
                        size="xs"
                        src={profileAvatarUrl}
                        name={profileDisplayName}
                        showInitials={hasCustomProfileName}
                        className={isActive ? 'ring-1.5 ring-emerald-300/80' : 'ring-1 ring-white/55'}
                      />
                    ) : (
                      <Icon
                        className={`h-[18px] w-[18px] transition-transform duration-200 ${
                          isActive ? 'stroke-[2.2] scale-105' : 'stroke-[1.75]'
                        }`}
                      />
                    )}
                  </span>
                  <span
                    className={`text-[10.5px] leading-none tracking-tight whitespace-nowrap ${
                      isActive ? 'font-semibold text-emerald-200' : 'font-medium text-[#C8D8D4]/80'
                    }`}
                  >
                    {item.label}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`h-[2px] rounded-full bg-emerald-400 transition-all duration-200 ${
                      isActive ? 'w-4 opacity-100 mt-0.5' : 'w-0 opacity-0 mt-0.5'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </nav>
    </div>
  );
}
