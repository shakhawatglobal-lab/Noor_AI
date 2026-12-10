import React, { useId } from 'react';

interface PrayerCircularRingProps {
  progressPercent: number;
  remainingPercent: number;
  nextPrayerName: string;
  heroTone?: 'light' | 'dark';
  variant?: 'classic' | 'premium-sky';
}

export function PrayerCircularRing({
  progressPercent,
  remainingPercent,
  nextPrayerName,
  heroTone,
  variant = 'classic',
}: PrayerCircularRingProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `noor-ring-grad-${uid}`;
  const glowId = `noor-ring-glow-${uid}`;

  const clamped = Math.max(0, Math.min(100, progressPercent));
  const size = 104;
  const center = size / 2;
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const isPremiumSky = variant === 'premium-sky';
  const isDarkHero = heroTone === 'dark';
  const trackClasses = isPremiumSky
    ? isDarkHero
      ? 'fill-[#0B2349]/55 stroke-white/25'
      : 'fill-white/55 stroke-white/75'
    : heroTone === 'dark'
      ? 'fill-[#081630]/75 stroke-white/20'
      : heroTone === 'light'
        ? 'fill-white/82 stroke-sky-900/12'
        : 'fill-white/75 dark:fill-[#0B1B36]/80 stroke-sky-200/80 dark:stroke-sky-400/20';

  const percentTextClasses = isPremiumSky
    ? isDarkHero
      ? 'text-white'
      : 'text-[#0C264A]'
    : heroTone === 'dark'
      ? 'text-white'
      : heroTone === 'light'
        ? 'text-[#0C1E38]'
        : 'text-[#0C1E38] dark:text-white';

  return (
    <div
      className="relative flex items-center justify-center select-none shrink-0"
      role="img"
      aria-label={`${nextPrayerName} cycle progress: ${clamped}% elapsed, ${remainingPercent}% remaining`}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="w-[82px] h-[82px] sm:w-[96px] sm:h-[96px]"
      >
        <defs>
          <linearGradient id={gradId} x1="100%" y1="90%" x2="10%" y2="10%">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="35%" stopColor="#0EA5E9" />
            <stop offset="70%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
          <filter id={glowId} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Frosted track */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          className={`${trackClasses} transition-colors duration-700`}
          strokeWidth="7"
        />

        {/* Colorful progress arc */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${center} ${center})`}
          filter={`url(#${glowId})`}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>

      {/* Center Crescent & Percentage */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <svg
          width="20"
          height="20"
          viewBox="0 0 28 28"
          fill="none"
          aria-hidden="true"
          className={`${
            isDarkHero ? 'text-amber-300' : 'text-amber-500 dark:text-amber-400'
          } drop-shadow-[0_2px_6px_rgba(245,158,11,0.45)]`}
        >
          <path
            d="M16.5 6.5C11.9 6.5 8.2 10.2 8.2 14.8C8.2 19.4 11.9 23.1 16.5 23.1C18.2 23.1 19.8 22.6 21.1 21.7C19.6 21.9 18.2 21.6 17 20.9C14.3 19.5 13 16.4 13.7 13.4C14.3 10.9 16.1 8.9 18.4 7.8C17.8 7 17.2 6.5 16.5 6.5Z"
            fill="currentColor"
          />
          <circle cx="19.5" cy="11.5" r="1.4" fill="currentColor" />
        </svg>

        <span
          className={`font-mono-num text-xs sm:text-[13px] font-bold tracking-tight leading-none mt-1 transition-colors duration-700 ${percentTextClasses}`}
        >
          {clamped}%
        </span>
      </div>
    </div>
  );
}
