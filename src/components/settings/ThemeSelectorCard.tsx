import React from 'react';
import { Check, Layers, Sparkles } from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import type { AppThemeId } from '../../types/noor';
import { APP_THEMES, normalizeAppTheme } from '../../utils/appTheme';
import { resolvePublicAsset } from '../../utils/assetUrl';

export function ThemeSelectorCard() {
  const { preferences, setAppTheme, appConfig } = useNoor();
  const lang = preferences.language ?? 'en';
  const activeThemeId: AppThemeId = normalizeAppTheme(preferences.appTheme);
  const enabledThemes = APP_THEMES.filter(
    (def) => appConfig.themes.enabledThemes[def.id] !== false
  );
  const visibleThemes = enabledThemes.length > 0 ? enabledThemes : APP_THEMES;

  const heading =
    lang === 'bn'
      ? 'অ্যাপ থিম নির্বাচন (Appearance & Themes)'
      : lang === 'ar'
        ? 'ثيمات التطبيق البصرية'
        : 'App Visual Theme';
  const subtitle =
    lang === 'bn'
      ? 'যেকোনো সময় ক্লাসিক কলব (QALB) বা নতুন কলব প্রিমিয়াম 3D থিমের মধ্যে পরিবর্তন করুন। লাইট ও ডার্ক মোড উভয় থিমেই আলাদাভাবে কাজ করে।'
      : lang === 'ar'
        ? 'بدّل في أي وقت بين قلب الكلاسيكي وثيم قلب بريميوم 3D مع بقاء الوضع الفاتح والداكن منفصلين.'
        : 'Switch seamlessly between Classic QALB and QALB Premium 3D across all screens. Light and Dark color modes remain preserved independently.';

  return (
    <div className="space-y-3 pt-1" data-walkthrough-id="theme-selector">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF] flex items-center gap-2">
            <Layers className="h-4 w-4 text-sky-600 dark:text-cyan-300" />
            <span>{heading}</span>
          </p>
          <p className="text-xs text-[#496584] dark:text-[#98B4D4] mt-0.5">{subtitle}</p>
        </div>
      </div>

      <div
        className={`grid grid-cols-1 ${visibleThemes.length > 1 ? 'md:grid-cols-2' : ''} gap-3.5`}
        role="radiogroup"
        aria-label="App theme selection"
      >
        {visibleThemes.map((themeDef) => {
          const isSelected = activeThemeId === themeDef.id;
          const isPremium = themeDef.id === 'premium-3d';

          return (
            <button
              key={themeDef.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              data-testid={`theme-option-${themeDef.id}`}
              onClick={() => void setAppTheme(themeDef.id)}
              className={`group text-start rounded-2xl border p-3.5 sm:p-4 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                isSelected
                  ? 'border-sky-500 dark:border-cyan-400 bg-sky-500/8 dark:bg-cyan-500/12 ring-2 ring-sky-400/45 shadow-[0_14px_30px_-14px_rgba(14,165,233,0.45)]'
                  : 'border-sky-300/50 dark:border-sky-400/20 bg-white/75 dark:bg-[#09152B]/85 hover:border-sky-400/75 hover:-translate-y-0.5'
              }`}
            >
              {/* Live Visual Preview Thumbnail */}
              {isPremium ? (
                <div className="relative h-32 w-full rounded-xl overflow-hidden border border-cyan-300/50 bg-gradient-to-b from-[#2375CF] via-[#53AEF3] to-[#EAF4FD] p-2.5 flex flex-col justify-between shadow-inner">
                  {/* Mini mosque sky backdrop */}
                  <img
                    src={resolvePublicAsset('assets/themes/noor-premium-mosque.webp')}
                    alt=""
                    className="pointer-events-none absolute inset-x-0 top-4 h-20 w-full object-cover object-bottom opacity-95"
                  />
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#092047]/80 text-white px-2 py-0.5 text-[10px] font-bold">
                      Next Salah · 03:28:15
                    </span>
                    <span className="h-5 w-5 rounded-full bg-white/25 border border-white/60 text-white flex items-center justify-center text-[9px] font-bold">
                      3D
                    </span>
                  </div>

                  {/* Mini Frosted 6-Prayer Dock + Banners */}
                  <div className="relative z-10 space-y-1.5">
                    <div className="rounded-lg bg-white/85 backdrop-blur-md px-1.5 py-1 grid grid-cols-6 gap-1 border border-white">
                      {['F', 'S', 'D', 'A', 'M', 'I'].map((slot, idx) => (
                        <span
                          key={slot}
                          className={`h-4 rounded flex items-center justify-center text-[8px] font-bold ${
                            idx === 0
                              ? 'bg-gradient-to-b from-cyan-400 to-blue-600 text-white shadow-sm'
                              : 'bg-sky-100/80 text-sky-900'
                          }`}
                        >
                          {slot}
                        </span>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <div className="h-4 rounded-md bg-gradient-to-r from-emerald-500 to-teal-700 opacity-95" />
                      <div className="h-4 rounded-md bg-gradient-to-r from-blue-600 to-cyan-500 opacity-95" />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="relative h-32 w-full rounded-xl overflow-hidden border border-sky-200/80 dark:border-sky-400/20 bg-gradient-to-b from-[#BCECFB] via-[#E8F7FC] to-[#F3F8FD] dark:from-[#0A1F42] dark:via-[#0D2B57] dark:to-[#081328] p-2.5 flex flex-col justify-between shadow-inner">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#0C1E38]/85 text-white px-2 py-0.5 text-[10px] font-bold">
                      Classic Sanctuary
                    </span>
                    <span className="h-5 w-5 rounded-full bg-white/85 dark:bg-sky-500/20 border border-sky-200 text-sky-600 dark:text-sky-300 flex items-center justify-center text-[9px] font-bold">
                      ★
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="rounded-lg bg-white/95 dark:bg-[#0E1E3A] border border-sky-200/80 dark:border-sky-400/20 px-1.5 py-1 grid grid-cols-6 gap-1">
                      {['F', 'S', 'D', 'A', 'M', 'I'].map((slot, idx) => (
                        <span
                          key={slot}
                          className={`h-4 rounded flex items-center justify-center text-[8px] font-bold ${
                            idx === 0
                              ? 'bg-[#0F2347] dark:bg-sky-500 text-white'
                              : 'bg-sky-50 dark:bg-sky-900/40 text-sky-900 dark:text-sky-100'
                          }`}
                        >
                          {slot}
                        </span>
                      ))}
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      <span className="h-4 rounded-full bg-emerald-500/90" />
                      <span className="h-4 rounded-full bg-sky-500/90" />
                      <span className="h-4 rounded-full bg-amber-400/90" />
                      <span className="h-4 rounded-full bg-violet-500/90" />
                    </div>
                  </div>
                </div>
              )}

              {/* Title, Badge, Description & Action State */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-display text-base font-bold text-[#0C1E38] dark:text-[#F0F7FF] truncate">
                      {themeDef.name[lang]}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                        isPremium
                          ? 'bg-gradient-to-r from-cyan-500/20 to-emerald-500/20 text-sky-800 dark:text-cyan-200 border border-cyan-400/35'
                          : 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-400/25'
                      }`}
                    >
                      {themeDef.badge[lang]}
                    </span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold shrink-0 ${
                      isSelected
                        ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white shadow-sm'
                        : 'bg-sky-100/80 dark:bg-sky-900/40 text-[#496584] dark:text-[#98B4D4]'
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <Check className="h-3 w-3 stroke-[3]" />
                        <span>{lang === 'bn' ? 'সক্রিয়' : lang === 'ar' ? 'مفعّل' : 'Active'}</span>
                      </>
                    ) : (
                      <>
                        {isPremium && <Sparkles className="h-3 w-3 text-sky-500" />}
                        <span>{lang === 'bn' ? 'প্রয়োগ করুন' : lang === 'ar' ? 'تفعيل' : 'Apply'}</span>
                      </>
                    )}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4]">
                  {themeDef.description[lang]}
                </p>

                <div className="flex items-center gap-1.5 pt-0.5">
                  {themeDef.accentSwatch.map((hex) => (
                    <span
                      key={hex}
                      className="h-3 w-6 rounded-full border border-white/60 dark:border-white/15 shadow-sm"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <span className="text-[11px] text-[#5C7896] dark:text-[#86A4C4] ml-1 truncate">
                    {themeDef.tagline[lang]}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
