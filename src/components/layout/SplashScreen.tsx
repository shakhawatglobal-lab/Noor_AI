import React, { useEffect, useState } from 'react';
import { useNoor } from '../../context/NoorContext';
import { getTranslations } from '../../i18n/translations';
import { resolvePublicAsset } from '../../utils/assetUrl';
import { IslamicCalligraphyBackdrop } from './IslamicCalligraphyBackdrop';

interface SplashScreenProps {
  onFinish: () => void;
}

export function SplashScreen({ onFinish }: SplashScreenProps) {
  const { preferences } = useNoor();
  const t = getTranslations(preferences.language);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, 2500);

    const doneTimer = window.setTimeout(() => {
      onFinish();
    }, 2950);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onFinish]);

  const handleDismiss = () => {
    setFadingOut(true);
    window.setTimeout(onFinish, 260);
  };

  return (
    <div
      role="dialog"
      aria-label={`${t.appName} Welcome`}
      onClick={handleDismiss}
      className={`fixed inset-0 z-50 flex flex-col justify-between overflow-hidden pt-[max(1.75rem,env(safe-area-inset-top,0px))] pb-[max(1.75rem,env(safe-area-inset-bottom,0px))] pl-[max(1.25rem,env(safe-area-inset-left,0px))] pr-[max(1.25rem,env(safe-area-inset-right,0px))] sm:py-10 noor-canvas transition-opacity duration-500 cursor-pointer ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Full Islamic calligraphy & geometric background */}
      <IslamicCalligraphyBackdrop />

      {/* Top Zone: App Logo + App Name */}
      <header className="relative z-10 flex flex-col items-center text-center pt-2 sm:pt-4">
        <div className="relative flex items-center justify-center">
          <div className="absolute -inset-3 rounded-3xl bg-gradient-to-tr from-sky-400/35 via-emerald-400/25 to-violet-500/30 blur-xl animate-noor-aura" />
          <div className="relative flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-2xl border border-sky-300/60 dark:border-sky-400/35 bg-gradient-to-br from-sky-500 via-teal-500 to-indigo-600 shadow-[0_12px_32px_-8px_rgba(2,132,199,0.55)]">
            <img
              src={resolvePublicAsset('icon.svg')}
              alt={t.appName}
              className="h-12 w-12 sm:h-14 sm:w-14"
            />
          </div>
        </div>

        <h1 className="mt-4 font-display text-3xl sm:text-4xl font-bold tracking-tight bg-gradient-to-r from-sky-600 via-teal-600 to-indigo-600 dark:from-sky-300 dark:via-emerald-300 dark:to-amber-200 bg-clip-text text-transparent">
          {t.appName}
        </h1>
        <p
          dir="rtl"
          className="mt-1 font-arabic text-xl sm:text-2xl text-sky-800/85 dark:text-sky-200/90"
        >
          نور AI · بِسْمِ ٱللَّهِ
        </p>
      </header>

      {/* Middle Zone: Serene Islamic Mosque Sanctuary & Animated Worshipper Praying */}
      <main className="relative z-10 flex flex-1 items-center justify-center my-4">
        <div className="relative w-full max-w-[340px] sm:max-w-[400px] aspect-square flex items-center justify-center">
          {/* Glowing Celestial Aura Behind Arch */}
          <div className="absolute inset-8 rounded-full bg-gradient-to-b from-cyan-400/20 via-emerald-500/15 to-transparent blur-2xl animate-noor-aura" />

          {/* Animated Islamic Sanctuary Scene SVG */}
          <svg
            viewBox="0 0 360 360"
            className="relative w-full h-full drop-shadow-[0_0_28px_rgba(34,211,238,0.22)]"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="splashArchGrad" x1="180" y1="24" x2="180" y2="318" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.85" />
                <stop offset="55%" stopColor="#10B981" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#0D9488" stopOpacity="0.1" />
              </linearGradient>
              <linearGradient id="splashMatGrad" x1="90" y1="292" x2="270" y2="332" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#0D9488" stopOpacity="0.5" />
                <stop offset="50%" stopColor="#06B6D4" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#0D9488" stopOpacity="0.5" />
              </linearGradient>
              <radialGradient id="splashGlowCore" cx="50%" cy="48%" r="50%">
                <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.28" />
                <stop offset="65%" stopColor="#10B981" stopOpacity="0.09" />
                <stop offset="100%" stopColor="#071022" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Sanctuary Halo */}
            <circle cx="180" cy="175" r="142" fill="url(#splashGlowCore)" />

            {/* Outer Mosque Skyline Minarets (Left & Right) */}
            <g className="text-teal-700/35 dark:text-cyan-400/30" stroke="currentColor" strokeWidth="1.2">
              <path d="M52 292 V132 L60 112 L68 132 V292" />
              <circle cx="60" cy="104" r="3" fill="currentColor" />
              <path d="M292 292 V132 L300 112 L308 132 V292" />
              <circle cx="300" cy="104" r="3" fill="currentColor" />
            </g>

            {/* Main Pointed Islamic Mihrab / Sanctuary Arch */}
            <path
              d="M84 302 V158 C84 96 132 52 180 34 C228 52 276 96 276 158 V302"
              stroke="url(#splashArchGrad)"
              strokeWidth="2.2"
            />
            <path
              d="M100 302 V164 C100 110 140 72 180 56 C220 72 260 110 260 164 V302"
              stroke="url(#splashArchGrad)"
              strokeWidth="1.1"
              strokeDasharray="4 6"
            />

            {/* Floating Crescent & Lantern Accent Inside Arch Apex */}
            <g className="animate-noor-float text-amber-400 dark:text-cyan-300">
              <line x1="180" y1="58" x2="180" y2="86" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
              <path
                d="M188 94 A13 13 0 1 1 174 114 A10 10 0 1 0 188 94 Z"
                fill="currentColor"
                opacity="0.9"
              />
              {/* Hanging Mosque Lantern (Fanous) Glow */}
              <circle cx="180" cy="105" r="22" fill="currentColor" opacity="0.14" />
            </g>

            {/* Twinkling Sanctuary Stars */}
            <g fill="#22D3EE" opacity="0.7">
              <circle cx="128" cy="112" r="2" className="animate-noor-light-1" />
              <circle cx="232" cy="118" r="2.2" className="animate-noor-light-2" />
              <circle cx="152" cy="150" r="1.8" className="animate-noor-light-3" />
              <circle cx="212" cy="148" r="1.8" className="animate-noor-light-1" />
              <circle cx="180" cy="172" r="2.2" className="animate-noor-light-2" />
            </g>

            {/* Prayer Mat (Sajjadah) Perspective Base */}
            <path
              d="M96 306 L124 276 H236 L264 306 Z"
              fill="url(#splashMatGrad)"
              stroke="#22D3EE"
              strokeWidth="1.3"
              strokeOpacity="0.65"
            />
            <path
              d="M114 301 L134 281 H226 L246 301 Z"
              stroke="#ECFDF5"
              strokeWidth="0.9"
              strokeOpacity="0.5"
            />

            {/* Animated Person Praying (Kneeling / Raising Hands in Dua & Sujud Humility on Prayer Mat) */}
            <g className="animate-noor-pray text-teal-900 dark:text-cyan-100">
              {/* Soft halo behind worshipper */}
              <ellipse cx="180" cy="238" rx="46" ry="52" fill="#22D3EE" opacity="0.1" />

              {/* Worshipper silhouette kneeling cleanly facing Qibla/Mihrab in prayer/dua */}
              {/* Head + Kufi/Cap silhouette */}
              <circle cx="180" cy="186" r="13.5" fill="currentColor" />
              <path
                d="M167.5 182 C169.5 172 190.5 172 192.5 182 Z"
                fill="#10B981"
                opacity="0.85"
              />

              {/* Torso & Robe (Thobe/Kurta) gracefully seated in Tashahhud / Dua posture */}
              <path
                d="M158 260 C158 228 164 205 180 203 C196 205 202 228 202 260 L216 284 C218 289 213 293 206 293 H154 C147 293 142 289 144 284 Z"
                fill="currentColor"
              />

              {/* Raised Hands in Supplication (Dua) with luminous cyan outline */}
              <path
                d="M160 232 C148 226 144 214 150 202 C154 196 161 198 163 206 L166 222"
                stroke="#22D3EE"
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="currentColor"
              />
              <path
                d="M200 232 C212 226 216 214 210 202 C206 196 199 198 197 206 L194 222"
                stroke="#22D3EE"
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="currentColor"
              />

              {/* Subtle Luminous Heart / Dhikr Radiance */}
              <circle cx="180" cy="222" r="5" fill="#22D3EE" opacity="0.75" />
            </g>

            {/* Decorative Geometric Border Ring */}
            <circle
              cx="180"
              cy="180"
              r="164"
              stroke="url(#splashArchGrad)"
              strokeWidth="0.9"
              strokeDasharray="2 7"
            />
          </svg>
        </div>
      </main>

      {/* Bottom Zone: Animated Progress Bar + App Owner Credit */}
      <footer className="relative z-10 flex flex-col items-center text-center gap-3 pb-2">
        <div className="w-44 sm:w-56 h-1.5 rounded-full bg-sky-950/15 dark:bg-sky-500/15 overflow-hidden">
          <div className="h-full w-full rounded-full bg-gradient-to-r from-sky-500 via-teal-400 to-indigo-500 animate-noor-progress shadow-[0_0_12px_rgba(56,189,248,0.8)]" />
        </div>

        <div className="space-y-0.5">
          <p className="text-[11px] uppercase tracking-[0.2em] text-slate-600 dark:text-sky-200/75">
            Created &amp; Owned by
          </p>
          <p className="text-sm sm:text-base font-semibold tracking-wide text-sky-700 dark:text-sky-300">
            Powered- Shakhawat Hossain
          </p>
        </div>

        <span className="text-[11px] text-slate-500 dark:text-sky-200/60">
          Tap anywhere to continue
        </span>
      </footer>
    </div>
  );
}
