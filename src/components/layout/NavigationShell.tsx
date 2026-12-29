import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Home,
  Megaphone,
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
    isOperationsBannerVisible,
    dismissOperationsBanner,
  } = useNoor();
  const t = getTranslations(preferences.language);
  const { swNeedsRefresh, applySwUpdate } = usePWAInstall();
  const isPremium3D = preferences.appTheme === 'premium-3d';
  const isHomeTab = activeTab === 'home';
  const isAssistantTab = activeTab === 'assistant';
  const [keyboardOpen, setKeyboardOpen] = useState(false);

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

      {/* Minimal Desktop Navigation Strip (tab switching only — global controls live inside Home Hero) */}
      <header
        className={
          isPremium3D
            ? 'hidden lg:block sticky top-0 z-40 px-safe noor-p3d-header'
            : 'hidden lg:block sticky top-0 z-40 px-safe bg-[#FDFBF7]/90 dark:bg-[#071614]/90 backdrop-blur-md border-b border-[#E7E0CE]/80 dark:border-[#183732]/80'
        }
      >
        <nav
          className="mx-auto max-w-7xl px-6 h-12 flex items-center justify-center gap-7"
          aria-label="Main navigation"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            const accent = TAB_ACCENTS[item.id];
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
                : 'px-4 sm:px-6 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] pb-[calc(6.25rem+env(safe-area-inset-bottom,0px))] lg:py-7'
          }
        >
          {children}
        </div>
      </main>

      {/* Mobile Bottom Quick Navigation (hidden while soft keyboard is open in AI Scholar) */}
      <nav
        aria-label="Mobile bottom navigation"
        className={
          keyboardOpen && isAssistantTab
            ? 'hidden'
            : isPremium3D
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
