import React from 'react';
import {
  BookOpen,
  Compass,
  Home,
  Moon,
  Sparkles,
  Sun,
  User,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import type { MainTab } from '../../types/noor';
import { AdhanPlayerBar } from './AdhanPlayerBar';

const NAV_ITEMS: Array<{
  id: MainTab;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Home', mobileLabel: 'Home', icon: Home },
  { id: 'quran', label: 'Quran', mobileLabel: 'Quran', icon: BookOpen },
  { id: 'assistant', label: 'AI Assistant', mobileLabel: 'Noor AI', icon: Sparkles },
  { id: 'tools', label: 'Islamic Tools', mobileLabel: 'Tools', icon: Compass },
  { id: 'profile', label: 'Profile', mobileLabel: 'Profile', icon: User },
];

export function NavigationShell({ children }: { children: React.ReactNode }) {
  const { activeTab, setActiveTab, openTool, preferences, toggleTheme } = useNoor();

  const handleNavClick = (id: MainTab) => {
    if (id === 'tools') {
      openTool('overview');
    } else {
      setActiveTab(id);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F3] dark:bg-[#08120E] text-[#111E19] dark:text-[#ECF3EF] transition-colors duration-200">
      {/* Desktop Top Navigation — Strict 3-Zone Contract */}
      <header className="hidden lg:block sticky top-0 z-40 bg-[#FAF8F3]/90 dark:bg-[#08120E]/90 backdrop-blur-md border-b border-[#E4E8E3] dark:border-[#1B3128]">
        <div className="mx-auto max-w-7xl px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="font-display text-xl font-bold tracking-tight text-[#0D4A38] dark:text-emerald-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Noor AI
          </button>

          {/* Zone 2: 5 concise single-line text links */}
          <nav className="flex items-center gap-7" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[#0D4A38] dark:text-emerald-300'
                      : 'text-[#4F635B] dark:text-[#9CB3A8] hover:text-[#0D261E] dark:hover:text-[#ECF3EF]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-[#0D4A38] dark:bg-emerald-400" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={preferences.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-white dark:bg-[#0F2019] px-4 py-2 text-xs font-medium text-[#0D261E] dark:text-[#ECF3EF] hover:bg-[#F1F5F2] dark:hover:bg-[#173026] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {preferences.theme === 'dark' ? (
                <>
                  <Sun className="h-4 w-4 text-amber-400" />
                  <span>Light Mode</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-[#0D4A38]" />
                  <span>Dark Mode</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Compact Top App Bar (52px) */}
      <header className="lg:hidden sticky top-0 z-40 h-[52px] bg-[#FAF8F3]/92 dark:bg-[#08120E]/92 backdrop-blur-md border-b border-[#E4E8E3] dark:border-[#1B3128] px-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="font-display text-lg font-bold tracking-tight text-[#0D4A38] dark:text-emerald-300 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Noor AI
        </button>

        <span className="text-sm font-semibold text-[#0D261E] dark:text-[#ECF3EF] truncate px-2">
          {NAV_ITEMS.find((i) => i.id === activeTab)?.label ?? 'Home'}
        </span>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={preferences.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#0D4A38] dark:text-emerald-300 hover:bg-[#EEF3EF] dark:hover:bg-[#173026] transition-colors cursor-pointer"
        >
          {preferences.theme === 'dark' ? (
            <Sun className="h-5 w-5 text-amber-400" />
          ) : (
            <Moon className="h-5 w-5" />
          )}
        </button>
      </header>

      {/* Global Adhan Now-Playing & Stop/Volume Controls */}
      <AdhanPlayerBar />

      {/* Main Content Canvas */}
      <main className="flex-1 w-full mx-auto max-w-7xl px-4 sm:px-6 pt-5 pb-24 lg:py-8">
        {children}
      </main>

      {/* Mobile Bottom Tab Bar (64px) in Natural Thumb Zone */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0B1914]/95 backdrop-blur-md border-t border-[#E4E8E3] dark:border-[#1B3128] pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center max-w-lg mx-auto px-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#0D4A38] dark:text-emerald-300'
                    : 'text-[#5F736B] dark:text-[#869E93] hover:text-[#0D261E] dark:hover:text-[#ECF3EF]'
                }`}
              >
                <Icon className={`h-[21px] w-[21px] ${isActive ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
                <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
