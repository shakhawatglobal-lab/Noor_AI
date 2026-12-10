import React, { useId } from 'react';
import type { PrayerEnvironmentPeriod } from '../../utils/prayerEnvironment';

interface PremiumPrayerIconOrbProps {
  period: PrayerEnvironmentPeriod;
  highlighted?: boolean;
  sizeClass?: string;
}

/**
 * Six glossy 3D circular prayer icons sculpted to match the nature-integrated
 * Noor Premium 3D aesthetic (Fajr dome, Sunrise horizon sun, Dhuhr midday sun,
 * Asr warm sun over soft clouds, Maghrib crimson sunset, Isha crescent moon).
 */
export function PremiumPrayerIconOrb({
  period,
  highlighted = false,
  sizeClass = 'h-11 w-11 sm:h-12 sm:w-12',
}: PremiumPrayerIconOrbProps) {
  const uid = useId().replace(/:/g, '');

  const bgGradient =
    period === 'fajr'
      ? 'from-[#38E8D6] via-[#06B6D4] to-[#0284C7]'
      : period === 'sunrise'
        ? 'from-[#FFFFFF] via-[#F0F9FF] to-[#E0F2FE]'
        : period === 'dhuhr'
          ? 'from-[#FFFFFF] via-[#FFFBEB] to-[#E0F2FE]'
          : period === 'asr'
            ? 'from-[#F8FCFF] via-[#E0F2FE] to-[#BAE6FD]'
            : period === 'maghrib'
              ? 'from-[#F5F7FF] via-[#E0E7FF] to-[#DDD6FE]'
              : 'from-[#6366F1] via-[#4338CA] to-[#1E1B4B]';

  const outerRing = highlighted
    ? 'ring-2 ring-white/95 shadow-[0_8px_20px_-4px_rgba(34,211,238,0.85),inset_0_2px_4px_rgba(255,255,255,0.9)]'
    : 'ring-[1.5px] ring-white/90 dark:ring-sky-300/35 shadow-[0_8px_18px_-6px_rgba(12,74,138,0.34),inset_0_2px_4px_rgba(255,255,255,0.95)]';

  return (
    <span
      className={`relative inline-flex ${sizeClass} items-center justify-center rounded-full bg-gradient-to-b ${bgGradient} ${outerRing} overflow-hidden shrink-0 transition-transform duration-200`}
    >
      {/* Top glossy glass specular highlight */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-1.5 top-0.5 h-[42%] rounded-full bg-gradient-to-b from-white/70 via-white/25 to-transparent"
      />

      {period === 'fajr' && (
        <svg viewBox="0 0 40 40" className="relative z-10 h-8 w-8 sm:h-9 sm:w-9" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id={`fajr-dome-${uid}`} x1="20" y1="8" x2="20" y2="33" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#CFFAFE" />
            </linearGradient>
          </defs>
          {/* Left & right slender minarets */}
          <rect x="8.5" y="15" width="2.4" height="15" rx="1.1" fill={`url(#fajr-dome-${uid})`} />
          <path d="M9.7 11.5L11.2 15H8.2L9.7 11.5Z" fill="#FFFFFF" />
          <rect x="29.1" y="15" width="2.4" height="15" rx="1.1" fill={`url(#fajr-dome-${uid})`} />
          <path d="M30.3 11.5L31.8 15H28.8L30.3 11.5Z" fill="#FFFFFF" />
          {/* Finial spire & crescent */}
          <path d="M20 7.2V10.6" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="20" cy="6.6" r="1.2" fill="#FEF08A" />
          {/* Grand central onion dome */}
          <path
            d="M20 10.5C15.5 13 13 16.8 13 21.5H27C27 16.8 24.5 13 20 10.5Z"
            fill={`url(#fajr-dome-${uid})`}
          />
          {/* Mosque facade & glowing arch doorway */}
          <rect x="11.5" y="21.5" width="17" height="9" rx="1.8" fill={`url(#fajr-dome-${uid})`} />
          <path
            d="M17.5 30.5V25.8C17.5 24.2 20 22.8 20 22.8C20 22.8 22.5 24.2 22.5 25.8V30.5H17.5Z"
            fill="#0284C7"
          />
        </svg>
      )}

      {period === 'sunrise' && (
        <svg viewBox="0 0 40 40" className="relative z-10 h-8 w-8 sm:h-9 sm:w-9" fill="none" aria-hidden="true">
          <defs>
            <radialGradient id={`sunrise-sun-${uid}`} cx="50%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="60%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#F59E0B" />
            </radialGradient>
          </defs>
          {/* Radiant golden beams */}
          <path
            d="M20 6V9.2M10.8 9.8L13 12M29.2 9.8L27 12M6.8 18.5H10M30 18.5H33.2M14 7.5L15.2 10.2M26 7.5L24.8 10.2"
            stroke="#F59E0B"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          {/* Rising Sun */}
          <circle cx="20" cy="19.5" r="7.2" fill={`url(#sunrise-sun-${uid})`} />
          {/* Soft horizon shimmer lines */}
          <path d="M8 26.2H32" stroke="#38BDF8" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M12.5 29.8H27.5" stroke="#7DD3FC" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      )}

      {period === 'dhuhr' && (
        <svg viewBox="0 0 40 40" className="relative z-10 h-8 w-8 sm:h-9 sm:w-9" fill="none" aria-hidden="true">
          <defs>
            <radialGradient id={`dhuhr-sun-${uid}`} cx="42%" cy="38%" r="60%">
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="55%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#F59E0B" />
            </radialGradient>
          </defs>
          {/* Warm outer aura */}
          <circle cx="20" cy="20" r="10.5" fill="#FDE047" fillOpacity="0.28" />
          {/* Full crisp midday sun rays */}
          <path
            d="M20 6V9.2M20 30.8V34M6 20H9.2M30.8 20H34M10.1 10.1L12.4 12.4M27.6 27.6L29.9 29.9M29.9 10.1L27.6 12.4M12.4 27.6L10.1 29.9"
            stroke="#F59E0B"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="20" cy="20" r="7.5" fill={`url(#dhuhr-sun-${uid})`} />
        </svg>
      )}

      {period === 'asr' && (
        <svg viewBox="0 0 40 40" className="relative z-10 h-8 w-8 sm:h-9 sm:w-9" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id={`asr-sun-${uid}`} x1="20" y1="9" x2="20" y2="25" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDE047" />
              <stop offset="55%" stopColor="#FB923C" />
              <stop offset="100%" stopColor="#EA580C" />
            </linearGradient>
          </defs>
          {/* Rays */}
          <path
            d="M20 6.8V9.5M11.6 10.2L13.5 12.1M28.4 10.2L26.5 12.1M8.2 18.2H11M29 18.2H31.8"
            stroke="#F59E0B"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Lowering afternoon sun */}
          <path d="M12.8 22.5A7.2 7.2 0 1 1 27.2 22.5Z" fill={`url(#asr-sun-${uid})`} />
          {/* Soft layered horizontal clouds / sea */}
          <path d="M7.5 23.6H32.5" stroke="#0284C7" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M10.5 27.2H29.5" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M14.5 30.6H25.5" stroke="#7DD3FC" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      )}

      {period === 'maghrib' && (
        <svg viewBox="0 0 40 40" className="relative z-10 h-8 w-8 sm:h-9 sm:w-9" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id={`maghrib-sun-${uid}`} x1="20" y1="10" x2="20" y2="24" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FBBF24" />
              <stop offset="52%" stopColor="#FB7185" />
              <stop offset="100%" stopColor="#E11D48" />
            </linearGradient>
          </defs>
          {/* Sunset rays */}
          <path
            d="M20 7.2V9.8M11.5 10.6L13.4 12.5M28.5 10.6L26.6 12.5M8 18.5H10.8M29.2 18.5H32"
            stroke="#F97316"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Deep crimson-orange setting sun */}
          <path d="M12.2 22.8A7.8 7.8 0 0 1 27.8 22.8Z" fill={`url(#maghrib-sun-${uid})`} />
          {/* Deep purple-blue twilight water waves */}
          <path d="M7 24H33" stroke="#312E81" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M10.5 27.6H29.5" stroke="#6366F1" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M14.5 31H25.5" stroke="#A855F7" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      )}

      {period === 'isha' && (
        <svg viewBox="0 0 40 40" className="relative z-10 h-8 w-8 sm:h-9 sm:w-9" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id={`isha-moon-${uid}`} x1="12" y1="9" x2="29" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#C7D2FE" />
            </linearGradient>
          </defs>
          {/* Luminous crescent moon */}
          <path
            d="M23.5 10.2C17.9 10.6 13.5 15.2 13.5 20.9C13.5 26.8 18.3 31.5 24.2 31.5C26.4 31.5 28.4 30.8 30.1 29.7C28 29.9 25.9 29.3 24.2 28C20.5 25.4 19.6 20.3 22.1 16.5C23.3 14.7 25 13.4 27 12.7C26 11.4 24.8 10.5 23.5 10.2Z"
            fill={`url(#isha-moon-${uid})`}
          />
          {/* Twinkling starlight */}
          <path
            d="M27.2 14L27.9 15.8L29.7 16.5L27.9 17.2L27.2 19L26.5 17.2L24.7 16.5L26.5 15.8L27.2 14Z"
            fill="#FDE047"
          />
          <circle cx="13.5" cy="12" r="1.1" fill="#E0E7FF" />
        </svg>
      )}
    </span>
  );
}
