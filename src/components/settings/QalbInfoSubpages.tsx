import React from 'react';
import {
  BookOpen,
  Cloud,
  FileText,
  HelpCircle,
  Info,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { CURRENT_APP_VERSION } from '../../data/appUpdates';
import { resolveBrandMediaUrl } from '../../utils/appConfig';
import { resolvePublicAsset } from '../../utils/assetUrl';
import { navigateToInstallCenter } from '../../utils/installRoute';
import { SurfaceCard } from '../ui/CommonUI';

export type QalbInfoPageKind = 'about' | 'privacy' | 'terms' | 'help';

export function QalbInfoSubpage({
  kind,
  onOpenWhatsNew,
  onResetDisplayDefaults,
  resetStatusNote,
}: {
  kind: QalbInfoPageKind;
  onOpenWhatsNew?: () => void;
  onResetDisplayDefaults?: () => void;
  resetStatusNote?: string | null;
}) {
  const { preferences, setActiveTab, openSettingsSection, authUser, isOnline, appConfig } =
    useNoor();
  const lang = preferences.language ?? 'en';
  const brandLogoSrc = resolveBrandMediaUrl(appConfig.branding.logoUrl);
  const brandName = appConfig.branding.appName || 'QALB';

  if (kind === 'about') {
    return (
      <SurfaceCard accent="sky" className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="h-16 w-16 rounded-2xl overflow-hidden border border-[#D99B2B]/45 bg-[#FDFBF7] p-1 shadow-sm shrink-0">
            <img
              src={brandLogoSrc}
              alt={brandName}
              referrerPolicy="no-referrer"
              onError={(e) => {
                if (e.currentTarget.dataset.fallbackApplied) return;
                e.currentTarget.dataset.fallbackApplied = '1';
                e.currentTarget.src = resolvePublicAsset('qalb-logo.jpg');
              }}
              className="h-full w-full object-cover rounded-[12px]"
            />
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-xl font-bold text-[#092B67] dark:text-[#F0F7FF]">
              {brandName} (قلب)
            </h3>
            <p className="text-sm font-medium text-[#0B6878] dark:text-cyan-300">
              {lang === 'bn'
                ? 'ঈমানের সাথে হৃদয়ের সংযোগ · সম্পূর্ণ ইসলামিক সঙ্গী'
                : lang === 'ar'
                  ? 'اربط قلبك بالإيمان · رفيقك الإسلامي المتكامل'
                  : `${appConfig.branding.tagline || 'Connect Your Heart to Faith'} · Your Complete Islamic Companion`}
            </p>
            <p className="text-xs text-[#5C7896] dark:text-[#8FB0D4] mt-0.5 tabular-nums">
              Version v{CURRENT_APP_VERSION} · Offline-First PWA
            </p>
          </div>
        </div>

        <div className="text-xs sm:text-sm leading-relaxed text-[#425E7D] dark:text-[#B4CCE6] space-y-3 border-t border-sky-200/60 dark:border-sky-400/15 pt-4">
          <p>
            <strong>Digital Texts &amp; Astronomical Prayers:</strong> Prayer timetables calculate directly on your device using the local Adhan calculation engine. Quran reading layers pair Uthmani Arabic script with Muhiuddin Khan Bengali translation and Saheeh International English translation.
          </p>
          <p>
            <strong>Authentic Learning &amp; Daily Worship:</strong> Includes Qibla compass calibration, verified Duas, categorized Hadiths, Digital Tasbih counters, Zakat calculator, Hijri &amp; Moon calendar, and an AI Islamic Scholar assistant anchored to verified citations.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-2">
          {onOpenWhatsNew && (
            <button
              type="button"
              onClick={onOpenWhatsNew}
              className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-[#092B67] via-[#0B6878] to-[#0D9488] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              <span>What&apos;s New in v{CURRENT_APP_VERSION}</span>
            </button>
          )}
          <button
            type="button"
            onClick={navigateToInstallCenter}
            className="min-h-[42px] px-4 rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] text-[#0C1E38] dark:text-[#F0F7FF] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Share2 className="h-4 w-4 text-[#0D9488]" />
            <span>Install &amp; Share QALB</span>
          </button>
        </div>
      </SurfaceCard>
    );
  }

  if (kind === 'privacy') {
    return (
      <SurfaceCard accent="royal" className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-[#092B67] to-[#0B6878] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
              Privacy Policy &amp; Local-First Protection
            </h3>
            <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
              Zero ad networks, zero behavioral trackers, local device storage first
            </p>
          </div>
        </div>

        <div className="space-y-3 text-xs sm:text-sm leading-relaxed text-[#425E7D] dark:text-[#B4CCE6] border-t border-sky-200/60 dark:border-sky-400/15 pt-4">
          <p>
            <strong>1. Local Storage &amp; Offline Sanctuary:</strong> Your bookmarks, favorites, Salah prayer logs, Tasbih counters, and reading progress are stored directly on your device in IndexedDB so everything works even without internet.
          </p>
          <p>
            <strong>2. Location &amp; Compass Permissions:</strong> GPS coordinates are used strictly to compute accurate local prayer times, Qibla bearing, and city labels. QALB never sells location history or runs third-party ad trackers.
          </p>
          <p>
            <strong>3. Optional Cloud Account Sync:</strong> Creating an email or Google account is completely optional. Only when you sign in does QALB synchronize your saved preferences and progress to your personal account ({authUser ? `active: ${authUser.email}` : 'currently in Guest Mode'}).
          </p>
          <p>
            <strong>4. Notifications &amp; Audio:</strong> Push notification subscriptions store only the encrypted Web Push endpoint and selected prayer reminder schedule for your device.
          </p>
        </div>

        {resetStatusNote && (
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
            {resetStatusNote}
          </div>
        )}

        {onResetDisplayDefaults && (
          <div className="pt-2 border-t border-sky-200/60 dark:border-sky-400/15 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#5C7896] dark:text-[#8FB0D4]">
              Resetting display defaults leaves your bookmarks, prayer logs, and downloaded PDFs untouched.
            </p>
            <button
              type="button"
              onClick={onResetDisplayDefaults}
              className="min-h-[40px] px-3.5 rounded-xl border border-sky-300/60 dark:border-sky-400/25 text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] inline-flex items-center gap-1.5 hover:border-sky-400 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Display Defaults</span>
            </button>
          </div>
        )}
      </SurfaceCard>
    );
  }

  if (kind === 'terms') {
    return (
      <SurfaceCard accent="emerald" className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shrink-0">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
              Terms, Verified Sources &amp; Attribution
            </h3>
            <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
              Scholarly sources, licensing integrity, and responsible usage guidelines
            </p>
          </div>
        </div>

        <div className="space-y-3 text-xs sm:text-sm leading-relaxed text-[#425E7D] dark:text-[#B4CCE6] border-t border-sky-200/60 dark:border-sky-400/15 pt-4">
          <p>
            <strong>Quran &amp; Translation Integrity:</strong> Digital Ayah text uses verified Uthmani Arabic, Muhiuddin Khan Bengali translation, and Saheeh International English translation. Quranic verses and Hadiths are never altered dynamically.
          </p>
          <p>
            <strong>Printed Quran Library Licensing:</strong> Direct downloads link strictly to open-licensed or authorized free distributions (King Fahd Complex Mushaf Madinah, Maktaba Yasin CC BY-NC-ND 3.0 15-Line Tajweedi Mushaf, Internet Archive open editions). Commercial print editions without an authorized free PDF include a safe option to import your own personal local PDF copy.
          </p>
          <p>
            <strong>Islamic AI Scholar Disclaimer:</strong> AI responses are designed for educational reference with verified Quran and Hadith citations. For formal religious verdicts (Fatawa) or complex personal rulings, please consult a qualified local scholar.
          </p>
          <p>
            <strong>Prayer Times Advisory:</strong> Astronomical prayer times and Hijri calendar calculations depend on your configured location, calculation method, Asr madhab, and local moon-sighting offset.
          </p>
        </div>
      </SurfaceCard>
    );
  }

  return (
    <SurfaceCard accent="turquoise" className="p-5 sm:p-6 space-y-4">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-[#0B6878] to-[#0D9488] text-white flex items-center justify-center shrink-0">
          <HelpCircle className="h-5 w-5" />
        </div>
        <div>
          <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
            Help, Offline Guide &amp; Support
          </h3>
          <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
            Troubleshooting prayer alerts, offline Quran downloads, and PWA installation
          </p>
        </div>
      </div>

      <div className="space-y-3 text-xs sm:text-sm leading-relaxed text-[#425E7D] dark:text-[#B4CCE6] border-t border-sky-200/60 dark:border-sky-400/15 pt-4">
        <p className="flex items-start gap-2">
          <Cloud className="h-4 w-4 text-sky-600 dark:text-cyan-300 shrink-0 mt-0.5" />
          <span>
            <strong>Web Notifications &amp; Adhan Playback:</strong> Full browser Adhan playback requires the QALB tab or installed PWA window to remain open or permitted by your OS. On iPhone/iPad (iOS 16.4+), add QALB to your Home Screen via Safari Share before enabling Web Push alerts.
          </span>
        </p>
        <p className="flex items-start gap-2">
          <BookOpen className="h-4 w-4 text-emerald-600 dark:text-emerald-300 shrink-0 mt-0.5" />
          <span>
            <strong>Offline Access ({isOnline ? 'Currently Online' : 'Currently Offline'}):</strong> Core Surahs, prayer times, Qibla compass, Duas, Hadiths, and Tasbih continue working offline after your first visit. Download additional Printed Quran PDFs or Adhan audio tracks from Settings → Storage &amp; Offline Data.
          </span>
        </p>
        <p className="flex items-start gap-2">
          <Info className="h-4 w-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
          <span>
            <strong>Prayer Time Differences:</strong> If prayer times differ from your local masjid, open Settings → Location &amp; Calculation Method to verify your city, calculation authority, and Standard vs. Hanafi Asr shadow method.
          </span>
        </p>
      </div>

      <div className="flex flex-wrap gap-2.5 pt-2">
        <button
          type="button"
          onClick={() => openSettingsSection('notifications')}
          className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-[#092B67] to-[#0B6878] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <span>Check Push Notification Status</span>
        </button>
        <button
          type="button"
          onClick={navigateToInstallCenter}
          className="min-h-[42px] px-4 rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] text-[#0C1E38] dark:text-[#F0F7FF] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <Share2 className="h-4 w-4 text-[#0D9488]" />
          <span>Install &amp; Setup Guide</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('assistant')}
          className="min-h-[42px] px-4 rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] text-[#0C1E38] dark:text-[#F0F7FF] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <Sparkles className="h-4 w-4 text-amber-500" />
          <span>Ask AI Scholar</span>
        </button>
      </div>
    </SurfaceCard>
  );
}
