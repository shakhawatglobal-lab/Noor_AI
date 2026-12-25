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
      subtitle: 'Uthmani text',
      checked: preferences.quranShowArabic,
    },
    {
      key: 'quranShowBengali',
      label: 'বাংলা অনুবাদ',
      subtitle: 'Muhiuddin Khan',
      checked: preferences.quranShowBengali,
    },
    {
      key: 'quranShowEnglish',
      label: 'English Translation',
      subtitle: 'Saheeh International',
      checked: preferences.quranShowEnglish,
    },
    {
      key: 'quranShowBengaliTranslit',
      label: t.quran.bengaliPronunciation,
      subtitle: 'Bengali pronunciation',
      checked: preferences.quranShowBengaliTranslit,
    },
    {
      key: 'quranShowEnglishTranslit',
      label: t.quran.englishTranslit,
      subtitle: 'Latin transliteration',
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
      <div className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl bg-[#FCF9F1] dark:bg-[#102026] border border-[#0F5C56]/15 dark:border-[#6CBDB4]/20 max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl shadow-[#06211F]/25">
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-[#0F5C56]/20 dark:bg-[#D4B572]/30 mx-auto" />
        </div>

        {/* Header */}
        <div className="px-5 py-4 border-b border-[#0F5C56]/10 dark:border-[#6CBDB4]/14 flex items-center justify-between gap-3">
          <h2
            id="quran-settings-title"
            className="font-display text-lg font-bold text-[#0E2220] dark:text-[#F2EDE2]"
          >
            {t.quran.settingsBtn}
          </h2>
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
            <h3 className="text-xs font-semibold text-[#0F5C56] dark:text-[#82C9BF]">
              Text &amp; Pronunciation Layers
            </h3>
            <div className="divide-y divide-[#0F5C56]/10 dark:divide-[#6CBDB4]/12 rounded-2xl border border-[#0F5C56]/12 dark:border-[#6CBDB4]/18 bg-white/85 dark:bg-[#0C191E]">
              {layerSwitches.map((item) => (
                <div
                  key={item.key}
                  className="px-4 py-3.5 min-h-[56px] flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0E2220] dark:text-[#F2EDE2]">
                      {item.label}
                    </p>
                    <p className="text-xs text-[#4D6865] dark:text-[#98B2AE]">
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
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5C56] dark:focus-visible:ring-[#D4B572] ${
                      item.checked
                        ? 'bg-[#0F5C56] dark:bg-[#2A8A80]'
                        : 'bg-[#CBD4D2] dark:bg-[#1E333B]'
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
            <h3 className="text-xs font-semibold text-[#0F5C56] dark:text-[#82C9BF]">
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
            <h3 className="text-xs font-semibold text-[#0F5C56] dark:text-[#82C9BF]">
              Layout &amp; Theme
            </h3>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium text-[#0E2220] dark:text-[#F2EDE2]">
                Reading Density
              </p>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0F5C56]/6 dark:bg-[#0B171B] shrink-0">
                {(['comfortable', 'compact'] as QuranLayoutMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => void updatePreferences({ quranLayout: mode })}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold capitalize cursor-pointer transition-colors ${
                      preferences.quranLayout === mode
                        ? 'bg-[#0F5C56] dark:bg-[#1E6B64] text-[#FCF9F1] shadow-sm'
                        : 'text-[#3F5C59] dark:text-[#9CB5B1]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-[#0E2220] dark:text-[#F2EDE2]">
                Color Mode
              </p>
              <button
                type="button"
                onClick={toggleTheme}
                className="min-h-[44px] px-3.5 rounded-xl border border-[#0F5C56]/16 dark:border-[#6CBDB4]/22 inline-flex items-center gap-2 text-xs font-semibold text-[#0E2220] dark:text-[#F2EDE2] hover:border-[#0F5C56]/40 dark:hover:border-[#D4B572]/40 cursor-pointer"
              >
                {preferences.theme === 'dark' ? (
                  <>
                    <Sun className="h-4 w-4 text-[#D4B572]" />
                    <span>Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-4 w-4 text-[#0F5C56]" />
                    <span>Dark</span>
                  </>
                )}
              </button>
            </div>
          </section>
        </div>

        {/* Sticky Footer Actions */}
        <div className="px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom,0px))] border-t border-[#0F5C56]/10 dark:border-[#6CBDB4]/14 bg-[#F5F0E4] dark:bg-[#0C191E] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="min-h-[44px] px-3.5 rounded-xl border border-[#0F5C56]/15 dark:border-[#6CBDB4]/22 text-xs font-medium text-[#3D5956] dark:text-[#A5BCB8] hover:text-[#0E2220] dark:hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Defaults</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 rounded-xl bg-[#0F5C56] hover:bg-[#0B4A45] dark:bg-[#1E6B64] dark:hover:bg-[#247D75] text-[#FCF9F1] text-sm font-semibold cursor-pointer transition-colors"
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
      <span className="text-sm text-[#243E3C] dark:text-[#C5D6D2]">{label}</span>
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0F5C56]/6 dark:bg-[#0B171B]">
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className={`min-h-[34px] min-w-[38px] px-2.5 rounded-lg text-xs font-semibold uppercase cursor-pointer transition-colors ${
              value === opt
                ? 'bg-[#0F5C56] dark:bg-[#1E6B64] text-[#FCF9F1] shadow-sm'
                : 'text-[#3F5C59] dark:text-[#9CB5B1]'
            }`}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}
