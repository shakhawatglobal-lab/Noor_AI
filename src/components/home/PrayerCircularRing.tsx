import React, { useId } from 'react';

interface PrayerCircularRingProps {
  progressPercent: number;
  remainingPercent: number;
  nextPrayerName: string;
}

export function PrayerCircularRing({
  progressPercent,
  remainingPercent,
  nextPrayerName,
}: PrayerCircularRingProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `noor-ref-ring-grad-${uid}`;
  const glowId = `noor-ref-ring-glow-${uid}`;

  const clamped = Math.max(0, Math.min(100, progressPercent));
  const size = 128;
  const center = size / 2;
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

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
        className="w-[106px] h-[106px] sm:w-[118px] sm:h-[118px]"
      >
        <defs>
          {/* Under -90deg rotation, local right-bottom -> top-left maps to screen top (emerald) -> right/bottom (cyan) -> left (violet) */}
          <linearGradient id={gradId} x1="100%" y1="90%" x2="10%" y2="10%">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="32%" stopColor="#14B8A6" />
            <stop offset="68%" stopColor="#22D3EE" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
          <filter id={glowId} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="2.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle circular base track */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="rgba(7, 13, 34, 0.36)"
          stroke="rgba(255, 255, 255, 0.13)"
          strokeWidth="7.5"
        />

        {/* Smooth glowing gradient progress arc */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="7.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${center} ${center})`}
          filter={`url(#${glowId})`}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>

      {/* Center Core: Gold Islamic 8-Point Star + Crescent Emblem & Elapsed Percentage */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <svg
          width="24"
          height="24"
          viewBox="0 0 28 28"
          fill="none"
          aria-hidden="true"
          className="text-[#EAB308] drop-shadow-[0_0_8px_rgba(234,179,8,0.45)]"
        >
          {/* Rub el Hizb 8-point star frame */}
          <rect
            x="6.5"
            y="6.5"
            width="15"
            height="15"
            rx="1"
            stroke="currentColor"
            strokeOpacity="0.72"
            strokeWidth="1.25"
          />
          <rect
            x="6.5"
            y="6.5"
            width="15"
            height="15"
            rx="1"
            transform="rotate(45 14 14)"
            stroke="currentColor"
            strokeOpacity="0.72"
            strokeWidth="1.25"
          />
          {/* Inner crescent moon */}
          <path
            d="M15.4 10.2C13.3 10.2 11.6 11.9 11.6 14C11.6 16.1 13.3 17.8 15.4 17.8C16.2 17.8 16.9 17.5 17.5 17.1C16.9 17.2 16.4 17.1 15.9 16.8C14.7 16.2 14.1 14.9 14.2 13.5C14.3 12.2 15.2 11.1 16.4 10.6C16.1 10.3 15.8 10.2 15.4 10.2Z"
            fill="currentColor"
          />
          {/* Tiny star beside crescent */}
          <circle cx="17.2" cy="13.2" r="0.85" fill="currentColor" />
        </svg>

        <span className="font-mono-num text-[13px] sm:text-sm font-bold tracking-tight text-white leading-none mt-1">
          {clamped}%
        </span>
      </div>
    </div>
  );
}
