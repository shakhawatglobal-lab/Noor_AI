import React from 'react';
import {
  BookOpen,
  Compass,
  Home,
  Moon,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  User,
  WifiOff,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { getTranslations } from '../../i18n/translations';
import { usePWAInstall } from '../../services/pwa';
import type { MainTab } from '../../types/noor';
import { resolvePublicAsset } from '../../utils/assetUrl';
import { AdhanPlayerBar } from './AdhanPlayerBar';
import { IslamicCalligraphyBackdrop } from './IslamicCalligraphyBackdrop';

export function NavigationShell({ children }: { children: React.ReactNode }) {
  const {
    activeTab,
    setActiveTab,
    openTool,
    preferences,
    toggleTheme,
    isOnline,
    authUser,
  } = useNoor();
  const t = getTranslations(preferences.language);
  const { swNeedsRefresh, applySwUpdate } = usePWAInstall();

  const navItems: Array<{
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

  const handleNavClick = (id: MainTab) => {
    if (id === 'tools') {
      openTool('overview');
    } else {
      setActiveTab(id);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col noor-canvas text-[#071A1E] dark:text-[#E6F7F8] transition-colors duration-200">
      <IslamicCalligraphyBackdrop />
      {/* Desktop Top Navigation — Strict 3-Zone Header */}
      <header className="hidden lg:block sticky top-0 z-40 bg-[#F4FAF8]/88 dark:bg-[#040B0E]/88 backdrop-blur-xl border-b border-cyan-900/10 dark:border-cyan-400/15">
        <div className="mx-auto max-w-7xl px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark + futuristic geometric emblem */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer group"
          >
            <img
              src={resolvePublicAsset('icon.svg')}
              alt=""
              className="h-8 w-8 rounded-xl shadow-[0_0_16px_-4px_rgba(34,211,238,0.55)] transition-transform group-hover:scale-105"
            />
            <span className="font-display text-xl font-bold tracking-tight text-teal-800 dark:text-cyan-300">
              {t.appName}
            </span>
          </button>

          {/* Zone 2: 5 concise single-line text links */}
          <nav className="flex items-center gap-7" aria-label="Main navigation">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-teal-700 dark:text-cyan-300 font-semibold'
                      : 'text-[#436468] dark:text-[#8FB4B8] hover:text-[#071A1E] dark:hover:text-cyan-100'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute inset-x-0 -bottom-[17px] h-[2.5px] rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.75)]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary action + subtle status dot */}
          <div className="flex items-center gap-3 shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                isOnline
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-amber-700 dark:text-amber-300'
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
              {authUser && <span className="text-[#436468] dark:text-cyan-300/60">· {authUser.name.split(' ')[0]}</span>}
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                preferences.theme === 'dark' ? t.profile.lightMode : t.profile.darkMode
              }
              className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-cyan-800/15 dark:border-cyan-400/25 bg-white/90 dark:bg-[#08161C] px-3 py-1.5 text-xs font-medium text-[#071A1E] dark:text-cyan-100 hover:border-cyan-500/50 transition-colors cursor-pointer"
            >
              {preferences.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-300" />
              ) : (
                <Moon className="h-4 w-4 text-teal-700" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              aria-label={t.nav.openSettings}
              title={t.nav.openSettings}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'settings'
                  ? 'border-cyan-500 bg-cyan-500/15 text-teal-800 dark:border-cyan-400 dark:text-cyan-200'
                  : 'border-cyan-800/15 dark:border-cyan-400/25 bg-white/90 dark:bg-[#08161C] text-[#071A1E] dark:text-cyan-100 hover:border-cyan-500/50'
              }`}
            >
              <Settings className="h-4 w-4 text-teal-700 dark:text-cyan-300" />
              <span className="hidden xl:inline">{t.nav.settings}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Compact Top App Bar (54px) */}
      <header className="lg:hidden sticky top-0 z-40 h-[54px] bg-[#F4FAF8]/90 dark:bg-[#040B0E]/90 backdrop-blur-xl border-b border-cyan-900/10 dark:border-cyan-400/15 px-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <img src={resolvePublicAsset('icon.svg')} alt="" className="h-7 w-7 rounded-lg" />
          <span className="font-display text-lg font-bold tracking-tight text-teal-800 dark:text-cyan-300">
            {t.appName}
          </span>
        </button>

        <div className="flex items-center gap-1.5 min-w-0 px-2">
          {!isOnline && (
            <WifiOff className="h-3.5 w-3.5 text-amber-500 shrink-0" aria-label={t.status.offline} />
          )}
          <span className="text-sm font-semibold text-[#071A1E] dark:text-cyan-50 truncate">
            {activeTab === 'settings'
              ? t.nav.settings
              : (navItems.find((i) => i.id === activeTab)?.label ?? t.nav.home)}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              preferences.theme === 'dark' ? t.profile.lightMode : t.profile.darkMode
            }
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-cyan-800/10 dark:border-cyan-400/20 text-teal-700 dark:text-cyan-300 hover:bg-cyan-500/10 transition-colors cursor-pointer"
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
            className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
              activeTab === 'settings'
                ? 'border-cyan-500 bg-cyan-500/15 text-teal-800 dark:border-cyan-400 dark:text-cyan-200'
                : 'border-cyan-800/10 dark:border-cyan-400/20 text-teal-700 dark:text-cyan-300 hover:bg-cyan-500/10'
            }`}
          >
            <Settings className="h-[18px] w-[18px]" />
          </button>
        </div>
      </header>

      {/* Contextual Offline & PWA Update Banners (clean single line, non-intrusive) */}
      {(!isOnline || swNeedsRefresh) && (
        <div className="relative z-10 border-b border-cyan-500/15 bg-cyan-950/5 dark:bg-[#071B22]/90">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            {!isOnline ? (
              <span className="inline-flex items-center gap-2 font-medium text-amber-700 dark:text-amber-300">
                <WifiOff className="h-3.5 w-3.5 shrink-0" />
                {t.status.offlineLocalActive}
              </span>
            ) : (
              <span />
            )}
            {swNeedsRefresh && (
              <button
                type="button"
                onClick={() => void applySwUpdate()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/15 px-2.5 py-1 font-semibold text-teal-700 dark:text-cyan-300 hover:bg-cyan-500/25 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                {t.status.updateReady} · {t.status.reloadNow}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Global Adhan Now-Playing & Stop/Volume Controls */}
      <div className="relative z-10">
        <AdhanPlayerBar />
      </div>

      {/* Main Content Canvas */}
      <main className="relative z-10 flex-1 w-full mx-auto max-w-7xl px-4 sm:px-6 pt-5 pb-24 lg:py-8">
        {children}
      </main>

      {/* Mobile Bottom Tab Bar in Natural Thumb Zone */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/94 dark:bg-[#051116]/94 backdrop-blur-xl border-t border-cyan-900/10 dark:border-cyan-400/20 pb-safe shadow-[0_-8px_30px_-15px_rgba(0,0,0,0.45)]"
      >
        <div className="grid grid-cols-5 h-16 items-center max-w-lg mx-auto px-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-all cursor-pointer ${
                  isActive
                    ? 'text-teal-700 dark:text-cyan-300'
                    : 'text-[#527478] dark:text-[#7FA4A8] hover:text-[#071A1E] dark:hover:text-cyan-100'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0.5 h-0.5 w-7 rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.8)]" />
                )}
                <Icon className={`h-[20px] w-[20px] ${isActive ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
                <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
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
