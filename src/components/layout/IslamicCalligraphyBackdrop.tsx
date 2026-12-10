import React from 'react';
import { useNoor } from '../../context/NoorContext';

/**
 * Full-viewport ambient Islamic calligraphy & geometric mandala backdrop
 * rendered behind all application screens without obstructing foreground readability.
 */
export function IslamicCalligraphyBackdrop() {
  const { preferences } = useNoor();
  const isPremium3D = preferences.appTheme === 'premium-3d';

  return (
    <div
      aria-hidden="true"
      dir="ltr"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {isPremium3D && (
        <>
          <div className="absolute -top-28 left-[12%] h-[360px] w-[360px] rounded-full bg-sky-400/20 dark:bg-cyan-400/16 blur-3xl" />
          <div className="absolute top-[28%] -right-24 h-[340px] w-[340px] rounded-full bg-emerald-400/14 dark:bg-emerald-500/12 blur-3xl" />
          <div className="absolute -bottom-24 left-[22%] h-[380px] w-[380px] rounded-full bg-indigo-400/14 dark:bg-violet-500/15 blur-3xl" />
        </>
      )}

      {/* Fine full-screen tiled geometric star & arabesque weave */}
      <div className="absolute inset-0 islamic-calligraphy-lattice" />

      {/* Top-Right Sacred Rosette & "Light upon Light" Calligraphy */}
      <div className="absolute -top-20 -right-16 w-[380px] h-[380px] sm:w-[500px] sm:h-[500px] flex items-center justify-center opacity-[0.055] dark:opacity-[0.08] text-sky-700 dark:text-sky-300">
        <svg viewBox="0 0 400 400" className="w-full h-full" fill="none">
          <circle cx="200" cy="200" r="188" stroke="currentColor" strokeWidth="0.9" strokeDasharray="4 6" />
          <circle cx="200" cy="200" r="162" stroke="currentColor" strokeWidth="1.2" />
          <circle cx="200" cy="200" r="126" stroke="currentColor" strokeWidth="0.8" />
          {Array.from({ length: 12 }).map((_, idx) => (
            <g key={idx} transform={`rotate(${idx * 30} 200 200)`}>
              <path
                d="M200 22 C214 68 232 98 200 132 C168 98 186 68 200 22 Z"
                stroke="currentColor"
                strokeWidth="0.9"
              />
              <path
                d="M200 140 L214 176 L200 194 L186 176 Z"
                stroke="currentColor"
                strokeWidth="0.7"
              />
            </g>
          ))}
          <rect
            x="104"
            y="104"
            width="192"
            height="192"
            stroke="currentColor"
            strokeWidth="0.85"
          />
          <rect
            x="104"
            y="104"
            width="192"
            height="192"
            transform="rotate(45 200 200)"
            stroke="currentColor"
            strokeWidth="0.85"
          />
        </svg>
        <span
          dir="rtl"
          className="absolute font-arabic text-3xl sm:text-4xl font-bold tracking-wide text-sky-800 dark:text-sky-200 -rotate-6"
        >
          نُورٌ عَلَىٰ نُورٍ
        </span>
      </div>

      {/* Upper-Left Ornamental Arch & Bismillah Calligraphy Watermark */}
      <div className="hidden sm:flex absolute top-20 -left-10 w-[340px] h-[240px] items-center justify-center opacity-[0.04] dark:opacity-[0.06] text-emerald-700 dark:text-emerald-300">
        <svg viewBox="0 0 360 240" className="w-full h-full" fill="none">
          <path
            d="M30 225 V120 C30 62 98 22 180 14 C262 22 330 62 330 120 V225"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <path
            d="M48 225 V126 C48 76 108 40 180 32 C252 40 312 76 312 126 V225"
            stroke="currentColor"
            strokeWidth="0.8"
            strokeDasharray="3 5"
          />
          <path
            d="M84 185 Q180 155 276 185"
            stroke="currentColor"
            strokeWidth="0.9"
          />
        </svg>
        <span
          dir="rtl"
          className="absolute font-arabic text-2xl sm:text-3xl font-bold text-center px-6"
        >
          بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
        </span>
      </div>

      {/* Center Subtle Horizontal Calligraphic Scroll Ribbon */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[92vw] max-w-[960px] flex flex-col items-center justify-center opacity-[0.028] dark:opacity-[0.045] text-indigo-800 dark:text-sky-200">
        <svg viewBox="0 0 800 180" className="w-full h-auto" fill="none">
          <path
            d="M20 90 C140 20 260 160 400 90 C540 20 660 160 780 90"
            stroke="currentColor"
            strokeWidth="1"
          />
          <path
            d="M40 90 C160 150 280 30 400 90 C520 150 640 30 760 90"
            stroke="currentColor"
            strokeWidth="0.7"
            strokeDasharray="4 6"
          />
        </svg>
        <p
          dir="rtl"
          className="absolute font-arabic text-4xl sm:text-6xl font-bold tracking-wider text-center whitespace-nowrap"
        >
          لَا إِلَٰهَ إِلَّا ٱللَّهُ مُحَمَّدٌ رَسُولُ ٱللَّهِ
        </p>
      </div>

      {/* Bottom-Left Calligraphic Tasbih Filigree */}
      <div className="absolute -bottom-16 -left-16 w-[320px] h-[320px] sm:w-[420px] sm:h-[420px] flex items-center justify-center opacity-[0.045] dark:opacity-[0.07] text-teal-700 dark:text-emerald-300">
        <svg viewBox="0 0 360 360" className="w-full h-full" fill="none">
          <circle cx="180" cy="180" r="158" stroke="currentColor" strokeWidth="1" />
          <circle cx="180" cy="180" r="118" stroke="currentColor" strokeWidth="0.8" strokeDasharray="3 5" />
          {Array.from({ length: 8 }).map((_, idx) => (
            <rect
              key={idx}
              x="92"
              y="92"
              width="176"
              height="176"
              transform={`rotate(${idx * 22.5} 180 180)`}
              stroke="currentColor"
              strokeWidth="0.6"
            />
          ))}
        </svg>
        <span
          dir="rtl"
          className="absolute font-arabic text-2xl sm:text-3xl font-bold rotate-6"
        >
          سُبْحَانَ ٱللَّهِ وَبِحَمْدِهِ
        </span>
      </div>

      {/* Bottom-Right Dhikr & Islamic Star Medallion */}
      <div className="hidden md:flex absolute -bottom-14 right-6 w-[300px] h-[220px] items-center justify-center opacity-[0.045] dark:opacity-[0.065] text-blue-700 dark:text-sky-300">
        <svg viewBox="0 0 300 220" className="w-full h-full" fill="none">
          <path
            d="M25 180 Q150 25 275 180"
            stroke="currentColor"
            strokeWidth="1.1"
          />
          <path
            d="M55 180 Q150 60 245 180"
            stroke="currentColor"
            strokeWidth="0.75"
            strokeDasharray="3 4"
          />
        </svg>
        <span
          dir="rtl"
          className="absolute font-arabic text-2xl font-bold mt-8"
        >
          ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَالَمِينَ
        </span>
      </div>
    </div>
  );
}
