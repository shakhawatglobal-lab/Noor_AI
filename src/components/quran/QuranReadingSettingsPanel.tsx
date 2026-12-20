import React from 'react';
import { Moon, RotateCcw, Sun, X } from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { getTranslations } from '../../i18n/translations';
import type { FontScale, QuranLayoutMode } from '../../types/noor';
import { ArabicStyleSelector } from '../settings/ArabicStyleSelector';

interface QuranReadingSettingsPanelProps {
  open: boolean;
  onClose: () => void;
}

export function QuranReadingSettingsPanel({
  open,
  onClose,
}: QuranReadingSettingsPanelProps) {
  const { preferences, updatePreferences, toggleTheme } = useNoor();
  const t = getTranslations(preferences.language);

  if (!open) return null;

  const layerSwitches: Array<{
    key:
      | 'quranShowArabic'
      | 'quranShowBengali'
      | 'quranShowEnglish'
      | 'quranShowBengaliTranslit'
      | 'quranShowEnglishTranslit';
    label: string;
    subtitle: string;
    checked: boolean;
  }> = [
    {
      key: 'quranShowArabic',
      label: 'Arabic · العربية',
      subtitle: 'Authoritative Uthmani Arabic Quran text',
      checked: preferences.quranShowArabic,
    },
    {
      key: 'quranShowBengali',
      label: 'বাংলা অনুবাদ',
      subtitle: 'Bengali Quran translation (Muhiuddin Khan)',
      checked: preferences.quranShowBengali,
    },
    {
      key: 'quranShowEnglish',
      label: 'English Translation',
      subtitle: 'Saheeh International English meaning',
      checked: preferences.quranShowEnglish,
    },
    {
      key: 'quranShowBengaliTranslit',
      label: t.quran.bengaliPronunciation,
      subtitle:
        'Enabled by default for new readers · verified corpus (toggle off anytime)',
      checked: preferences.quranShowBengaliTranslit,
    },
    {
      key: 'quranShowEnglishTranslit',
      label: t.quran.englishTranslit,
      subtitle: 'Latin pronunciation guide (AlQuran.cloud en.transliteration)',
      checked: preferences.quranShowEnglishTranslit,
    },
  ];

  const handleResetDefaults = () => {
    void updatePreferences({
      quranShowArabic: true,
      quranShowBengali: true,
      quranShowEnglish: false,
      quranShowBengaliTranslit: true,
      quranShowEnglishTranslit: false,
      quranArabicSize: 'lg',
      quranBengaliSize: 'md',
      quranEnglishSize: 'md',
      quranTranslitSize: 'md',
      quranLayout: 'comfortable',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 pt-safe px-safe bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quran-settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl bg-[#FCFBF7] dark:bg-[#0A1724] border border-emerald-900/12 dark:border-emerald-400/20 max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl shadow-emerald-950/25">
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-emerald-900/20 dark:bg-emerald-300/25 mx-auto" />
        </div>

        {/* Header */}
        <div className="px-5 py-4 border-b border-emerald-900/10 dark:border-emerald-400/15 flex items-center justify-between gap-3">
          <div>
            <h2
              id="quran-settings-title"
              className="font-display text-lg font-bold text-[#0C2022] dark:text-[#F0F7F5]"
            >
              {t.quran.settingsBtn}
            </h2>
            <p className="text-xs text-[#4A6365] dark:text-[#98B7B4]">
              Display layers, script style, font sizes, and reading theme
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reading settings"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#4A6365] dark:text-[#98B7B4] hover:bg-emerald-600/10 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* 1. Independent Text Layer Switches */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Text &amp; Pronunciation Layers
            </h3>
            <div className="divide-y divide-emerald-900/10 dark:divide-emerald-400/12 rounded-2xl border border-emerald-900/12 dark:border-emerald-400/20 bg-white/85 dark:bg-[#08131E]">
              {layerSwitches.map((item) => (
                <div
                  key={item.key}
                  className="px-4 py-3.5 min-h-[56px] flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0C2022] dark:text-[#F0F7F5]">
                      {item.label}
                    </p>
                    <p className="text-xs text-[#4A6365] dark:text-[#98B7B4]">
                      {item.subtitle}
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={item.checked}
                    aria-label={`Toggle ${item.label}`}
                    onClick={() =>
                      void updatePreferences({ [item.key]: !item.checked })
                    }
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                      item.checked
                        ? 'bg-emerald-600 shadow-sm shadow-emerald-900/20'
                        : 'bg-slate-300 dark:bg-[#193042]'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                        item.checked
                          ? 'ltr:translate-x-6 rtl:-translate-x-6'
                          : 'ltr:translate-x-1 rtl:-translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* 2. Typography Style & Size Controls */}
          <section className="space-y-3.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
              Arabic Script &amp; Typography Sizes
            </h3>

            <ArabicStyleSelector />

            <SizeSelector
              label="Arabic Font Size"
              options={['sm', 'md', 'lg', 'xl']}
              value={preferences.quranArabicSize}
              onChange={(v) =>
                void updatePreferences({ quranArabicSize: v as FontScale })
              }
            />

            <SizeSelector
              label="বাংলা অনুবাদ Font Size"
              options={['sm', 'md', 'lg']}
              value={preferences.quranBengaliSize}
              onChange={(v) =>
                void updatePreferences({
                  quranBengaliSize: v as 'sm' | 'md' | 'lg',
                })
              }
            />

            <SizeSelector
              label="English Translation Size"
              options={['sm', 'md', 'lg']}
              value={preferences.quranEnglishSize}
              onChange={(v) =>
                void updatePreferences({
                  quranEnglishSize: v as 'sm' | 'md' | 'lg',
                })
              }
            />

            <SizeSelector
              label="Pronunciation Guide Size"
              options={['sm', 'md', 'lg']}
              value={preferences.quranTranslitSize}
              onChange={(v) =>
                void updatePreferences({
                  quranTranslitSize: v as 'sm' | 'md' | 'lg',
                })
              }
            />
          </section>

          {/* 3. Reading Layout & Theme Preferences */}
          <section className="space-y-3.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
              Layout &amp; Theme
            </h3>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[#0C2022] dark:text-[#F0F7F5]">
                  Reading Density
                </p>
                <p className="text-xs text-[#4A6365] dark:text-[#98B7B4]">
                  Spacing between Ayahs and translation layers
                </p>
              </div>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-emerald-950/6 dark:bg-[#07111C] shrink-0">
                {(['comfortable', 'compact'] as QuranLayoutMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => void updatePreferences({ quranLayout: mode })}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold capitalize cursor-pointer transition-colors ${
                      preferences.quranLayout === mode
                        ? 'bg-emerald-700 text-white shadow-sm'
                        : 'text-[#4A6365] dark:text-[#98B7B4]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[#0C2022] dark:text-[#F0F7F5]">
                  Appearance Theme
                </p>
                <p className="text-xs text-[#4A6365] dark:text-[#98B7B4]">
                  Settings persist across both light and midnight dark modes
                </p>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="min-h-[44px] px-3.5 rounded-xl border border-emerald-900/15 dark:border-emerald-400/25 inline-flex items-center gap-2 text-xs font-semibold text-[#0C2022] dark:text-[#F0F7F5] hover:border-emerald-600/45 cursor-pointer"
              >
                {preferences.theme === 'dark' ? (
                  <>
                    <Sun className="h-4 w-4 text-amber-400" />
                    <span>Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-4 w-4 text-emerald-700" />
                    <span>Dark</span>
                  </>
                )}
              </button>
            </div>
          </section>
        </div>

        {/* Sticky Footer Actions */}
        <div className="px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom,0px))] border-t border-emerald-900/10 dark:border-emerald-400/15 bg-[#F5F2EA] dark:bg-[#08131D] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="min-h-[44px] px-3.5 rounded-xl border border-emerald-900/15 dark:border-emerald-400/25 text-xs font-medium text-[#4A6365] dark:text-[#98B7B4] hover:text-[#0C2022] dark:hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Defaults</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold shadow-sm cursor-pointer transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

function SizeSelector({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="text-sm text-[#2C4748] dark:text-[#B9D2CE]">{label}</span>
      <div className="flex items-center gap-1 p-1 rounded-xl bg-emerald-950/6 dark:bg-[#07111C]">
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className={`min-h-[34px] min-w-[38px] px-2.5 rounded-lg text-xs font-semibold uppercase cursor-pointer transition-colors ${
              value === opt
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'text-[#4A6365] dark:text-[#98B7B4]'
            }`}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}
