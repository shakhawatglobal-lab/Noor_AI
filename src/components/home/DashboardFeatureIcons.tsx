import React from 'react';
import banglaQuran3dIcon from '../../assets/images/bangla_quran_3d_icon_1798237693423.jpg';

export interface DashboardIconProps {
  className?: string;
}

/** Premium 3D Bangla Quran — Real generated image asset of emerald-gold Quran on wooden Rehal */
export function BanglaQuran3dIcon({ className = 'h-full w-full' }: DashboardIconProps) {
  return (
    <img
      src={banglaQuran3dIcon}
      alt=""
      aria-hidden="true"
      referrerPolicy="no-referrer"
      draggable={false}
      className={`${className} rounded-full object-cover scale-[1.06] select-none`}
    />
  );
}

/** 1. Quran — Open Mushaf on wooden/navy rehal stand with golden ornament */
export function QuranIconSvg({ className = 'h-8 w-8' }: DashboardIconProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      {/* Rehal stand legs */}
      <path
        d="M9.5 29L18 22.5L26.5 29"
        stroke="#0F2744"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11.5 24.5H24.5"
        stroke="#FCD34D"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Book cover base */}
      <path
        d="M6.5 19.5L18 23.2L29.5 19.5V22.2L18 25.8L6.5 22.2V19.5Z"
        fill="#0F2744"
      />
      {/* Left & Right open cream pages */}
      <path
        d="M7.5 10.8C11.2 10.2 14.8 11.4 18 13.8V23.2C14.7 21.1 11.2 20.1 7.5 20.6V10.8Z"
        fill="#FFFFFF"
      />
      <path
        d="M28.5 10.8C24.8 10.2 21.2 11.4 18 13.8V23.2C21.3 21.1 24.8 20.1 28.5 20.6V10.8Z"
        fill="#F0FDF4"
      />
      {/* Center spine crease */}
      <path d="M18 13.8V23.2" stroke="#059669" strokeWidth="1.2" />
      {/* Arabic-style line strokes */}
      <path
        d="M10 14.2C12 14 14 14.6 15.6 15.5M10 17.1C12 16.9 14 17.5 15.6 18.4"
        stroke="#047857"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M26 14.2C24 14 22 14.6 20.4 15.5M26 17.1C24 16.9 22 17.5 20.4 18.4"
        stroke="#047857"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      {/* Top golden star ornament */}
      <path
        d="M18 5.2L19.1 7.4L21.5 7.8L19.8 9.4L20.2 11.8L18 10.6L15.8 11.8L16.2 9.4L14.5 7.8L16.9 7.4L18 5.2Z"
        fill="#FDE047"
      />
    </svg>
  );
}

/** 2. Mushaf PDF — Printed Quran volume with gold medallion and corner PDF fold */
export function MushafPdfIconSvg({ className = 'h-8 w-8' }: DashboardIconProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      {/* Printed Mushaf hardcover body */}
      <rect x="8" y="6.5" width="18" height="23" rx="2.5" fill="#0F2744" />
      {/* Spine accent */}
      <rect x="8" y="6.5" width="3.8" height="23" rx="1.5" fill="#065F46" />
      {/* Gold frame border */}
      <rect
        x="13"
        y="9"
        width="10.8"
        height="18"
        rx="1"
        stroke="#FCD34D"
        strokeWidth="1.1"
      />
      {/* Central Islamic rosette medallion */}
      <path
        d="M18.4 13.4L20.1 15.1L22.4 15.1L21 17L22.4 18.9L20.1 18.9L18.4 20.6L16.7 18.9L14.4 18.9L15.8 17L14.4 15.1L16.7 15.1L18.4 13.4Z"
        fill="#FDE047"
      />
      <circle cx="18.4" cy="17" r="1.4" fill="#0F2744" />
      {/* PDF document badge corner */}
      <path
        d="M21 20.5H28.5L31 23V29.5C31 30.3 30.3 31 29.5 31H21C20.2 31 19.5 30.3 19.5 29.5V22C19.5 21.2 20.2 20.5 21 20.5Z"
        fill="#FFFFFF"
      />
      <path d="M28.5 20.5V23H31L28.5 20.5Z" fill="#99F6E4" />
      <rect x="21" y="24.5" width="8.5" height="4.8" rx="1" fill="#E11D48" />
      <path
        d="M22.4 28V25.6H23.3C23.8 25.6 24.1 25.9 24.1 26.3C24.1 26.8 23.8 27 23.3 27H22.4M25 28V25.6H25.8C26.4 25.6 26.8 26.1 26.8 26.8C26.8 27.5 26.4 28 25.8 28H25M27.7 28V25.6H28.9M27.7 26.8H28.6"
        stroke="#FFFFFF"
        strokeWidth="0.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** 3. Tasbih — Traditional circle of golden prayer beads with Imam bead and tassel */
export function TasbihIconSvg({ className = 'h-8 w-8' }: DashboardIconProps) {
  const beadAngles = [
    -75, -50, -25, 0, 25, 50, 75, 105, 130, 155, 180, 205, 230, 255,
  ];
  const cx = 18;
  const cy = 14.5;
  const r = 9;

  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      {/* Inner thread ring */}
      <circle
        cx={cx}
        cy={cy}
        r={r}
        stroke="#F59E0B"
        strokeOpacity="0.55"
        strokeWidth="1.2"
      />
      {/* Tassel cords at bottom */}
      <path
        d="M18 26.8L15.4 31.8M18 26.8V32.4M18 26.8L20.6 31.8"
        stroke="#FBBF24"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Beads */}
      {beadAngles.map((deg, idx) => {
        const rad = (deg * Math.PI) / 180;
        const bx = cx + r * Math.cos(rad);
        const by = cy + r * Math.sin(rad);
        const isSpacer = idx === 3 || idx === 10;
        return (
          <circle
            key={deg}
            cx={bx}
            cy={by}
            r={isSpacer ? 2.15 : 1.85}
            fill={isSpacer ? '#F97316' : '#FDE047'}
          />
        );
      })}
      {/* Imam divider bead at bottom center */}
      <rect x="16.4" y="22.8" width="3.2" height="4.6" rx="1.6" fill="#F59E0B" />
      <circle cx="18" cy="24.2" r="0.8" fill="#FEF3C7" />
    </svg>
  );
}

/** 4. Qibla — Isometric Kaaba with golden Kiswah band and directional indicator arrow */
export function QiblaIconSvg({ className = 'h-8 w-8' }: DashboardIconProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      {/* Directional Qibla pointer arrow above Kaaba */}
      <path d="M18 4L21.8 10H14.2L18 4Z" fill="#F97316" />
      {/* Subtle ground shadow */}
      <ellipse cx="18" cy="29.2" rx="9" ry="2.1" fill="#0F172A" fillOpacity="0.16" />
      {/* Isometric Kaaba Top Face */}
      <path d="M18 11.2L27.5 15.2L18 19.2L8.5 15.2L18 11.2Z" fill="#334155" />
      {/* Left Face */}
      <path d="M8.5 15.2L18 19.2V29.2L8.5 25.2V15.2Z" fill="#0F172A" />
      {/* Right Face */}
      <path d="M27.5 15.2L18 19.2V29.2L27.5 25.2V15.2Z" fill="#1E293B" />
      {/* Gold Kiswah Hizam band */}
      <path
        d="M8.5 18L18 22L27.5 18V20.2L18 24.2L8.5 20.2V18Z"
        fill="#FBBF24"
      />
      {/* Kaaba Gold Door on right face */}
      <path d="M21 23.6L23.6 22.5V26.8L21 27.9V23.6Z" fill="#F59E0B" />
    </svg>
  );
}

/** 5. Zakat — Zakat calculator with gleaming golden Zakat charity coin */
export function ZakatIconSvg({ className = 'h-8 w-8' }: DashboardIconProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      {/* Calculator card body */}
      <rect x="7" y="7" width="19" height="22" rx="3.2" fill="#FFFFFF" />
      {/* Display screen */}
      <rect x="9.2" y="9.2" width="14.6" height="4.6" rx="1.3" fill="#064E3B" />
      {/* 4 tactile calculator tiles */}
      <rect x="9.2" y="15.4" width="6.6" height="5.4" rx="1.3" fill="#10B981" />
      <rect x="17.2" y="15.4" width="6.6" height="5.4" rx="1.3" fill="#84CC16" />
      <rect x="9.2" y="21.9" width="6.6" height="5.4" rx="1.3" fill="#059669" />
      <rect x="17.2" y="21.9" width="6.6" height="5.4" rx="1.3" fill="#0F766E" />
      {/* Plus, minus, times, equals marks */}
      <path
        d="M12.5 16.9V19.3M11.3 18.1H13.7M19.3 18.1H21.7M11.5 23.6L13.5 25.6M13.5 23.6L11.5 25.6M19.3 24H21.7M19.3 25.3H21.7"
        stroke="#FFFFFF"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      {/* Overlapping Gold Zakat Coin */}
      <circle
        cx="26.2"
        cy="23.8"
        r="5.6"
        fill="#FACC15"
        stroke="#064E3B"
        strokeWidth="1.4"
      />
      {/* Crescent inside coin */}
      <path
        d="M27.3 21.4A2.5 2.5 0 1 0 28.4 25.7A2 2 0 1 1 27.3 21.4Z"
        fill="#92400E"
      />
    </svg>
  );
}

/** 6. Duas — Two raised open hands in supplication */
export function DuasIconSvg({ className = 'h-8 w-8' }: DashboardIconProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      {/* Left palm & fingers */}
      <path
        d="M7.8 14.5C7.8 13.7 8.4 13.1 9.1 13.1C9.8 13.1 10.3 13.6 10.4 14.3V11C10.4 10.2 11 9.6 11.7 9.6C12.4 9.6 13 10.2 13 11V10.2C13 9.4 13.6 8.8 14.3 8.8C15 8.8 15.6 9.4 15.6 10.2V11.6C15.6 10.9 16.2 10.3 16.9 10.3C17.4 10.3 17.8 10.6 17.9 11V24.8H9.2L7.8 19.2V14.5Z"
        fill="#FDE2CF"
      />
      {/* Right palm & fingers */}
      <path
        d="M28.2 14.5C28.2 13.7 27.6 13.1 26.9 13.1C26.2 13.1 25.7 13.6 25.6 14.3V11C25.6 10.2 25 9.6 24.3 9.6C23.6 9.6 23 10.2 23 11V10.2C23 9.4 22.4 8.8 21.7 8.8C21 8.8 20.4 9.4 20.4 10.2V11.6C20.4 10.9 19.8 10.3 19.1 10.3C18.6 10.3 18.2 10.6 18.1 11V24.8H26.8L28.2 19.2V14.5Z"
        fill="#F8D0B5"
      />
      {/* Finger separation lines */}
      <path
        d="M10.4 14.2V17.5M13 11V16.8M15.6 11.6V17M25.6 14.2V17.5M23 11V16.8M20.4 11.6V17"
        stroke="#D99B78"
        strokeWidth="1"
        strokeLinecap="round"
      />
      {/* Subtle center divider */}
      <path d="M18 11V24.8" stroke="#0284C7" strokeOpacity="0.45" strokeWidth="1.2" />
      {/* Wrist cuffs */}
      <rect x="9" y="24.6" width="8.5" height="4.4" rx="1.4" fill="#FFFFFF" />
      <rect x="18.5" y="24.6" width="8.5" height="4.4" rx="1.4" fill="#E0F2FE" />
    </svg>
  );
}

/** 7. Hadith — Hardcover Islamic book with gold medallion and bookmark ribbon */
export function HadithIconSvg({ className = 'h-8 w-8' }: DashboardIconProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      {/* Cream pages thickness underneath */}
      <path
        d="M7.5 21.2L18 26.8L28.8 20.8V23.8L18 29.6L7.5 24V21.2Z"
        fill="#FEF3C7"
      />
      {/* Bookmark ribbon hanging out */}
      <path d="M12.2 26.2L10.4 30.8L12.6 29.8L14.2 31.2L15 27.6Z" fill="#DC2626" />
      {/* Dark navy isometric cover */}
      <path
        d="M6.8 18.6L18 12.2L29.2 18.2L18 24.8L6.8 18.6Z"
        fill="#1E293B"
      />
      {/* Spine edge */}
      <path d="M6.8 18.6L18 24.8V26.8L6.8 20.6V18.6Z" fill="#0F172A" />
      {/* Gold border on book cover */}
      <path
        d="M10.2 18.6L18 14.2L25.8 18.4L18 22.8L10.2 18.6Z"
        stroke="#FBBF24"
        strokeWidth="1.1"
      />
      {/* Central golden Islamic medallion */}
      <path
        d="M18 16.2L20.4 18.4L18 20.6L15.6 18.4L18 16.2Z"
        fill="#FDE047"
      />
    </svg>
  );
}

/** 8. Hijri & Moon — Calendar page featuring bright golden crescent moon & star */
export function HijriMoonIconSvg({ className = 'h-8 w-8' }: DashboardIconProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      {/* Calendar body */}
      <rect x="6.5" y="8" width="23" height="21" rx="3.2" fill="#FFFFFF" />
      {/* Top violet header bar */}
      <path
        d="M6.5 11.2C6.5 9.4 7.9 8 9.7 8H26.3C28.1 8 29.5 9.4 29.5 11.2V13.8H6.5V11.2Z"
        fill="#5B21B6"
      />
      {/* Calendar binding rings */}
      <rect x="11.5" y="5.5" width="2.6" height="5" rx="1.3" fill="#FDE047" />
      <rect x="21.9" y="5.5" width="2.6" height="5" rx="1.3" fill="#FDE047" />
      {/* Golden crescent moon inside calendar */}
      <path
        d="M19.8 16.2A5.3 5.3 0 1 0 22.8 25A4.2 4.2 0 1 1 19.8 16.2Z"
        fill="#F59E0B"
      />
      {/* Companion 4-point star */}
      <path
        d="M22.2 18.2L22.8 19.5L24.1 20L22.8 20.5L22.2 21.8L21.6 20.5L20.3 20L21.6 19.5L22.2 18.2Z"
        fill="#7C3AED"
      />
    </svg>
  );
}

/** 8b. Nearby Mosques — Ivory Masjid silhouette with dome, minarets, arched doorway & gold crescent */
export function NearbyMosquesIconSvg({ className = 'h-8 w-8' }: DashboardIconProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      {/* Subtle golden crescent finial above main dome */}
      <path
        d="M18 5.2V8.2"
        stroke="#FCD34D"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M19.2 4.4A2.1 2.1 0 1 0 19.2 7.5A1.7 1.7 0 1 1 19.2 4.4Z"
        fill="#FDE047"
      />
      {/* Main ivory dome */}
      <path
        d="M10.8 18C10.8 13 14.2 10.2 18 8.2C21.8 10.2 25.2 13 25.2 18H10.8Z"
        fill="#FCFBF7"
      />
      {/* Subtle gold trim band beneath dome */}
      <rect x="10.2" y="17.6" width="15.6" height="1.6" rx="0.8" fill="#F59E0B" />
      {/* Left & right minarets */}
      <path
        d="M6.2 15.2L7.5 11.4L8.8 15.2V28.4H6.2V15.2Z"
        fill="#E6F4F1"
      />
      <path
        d="M27.2 15.2L28.5 11.4L29.8 15.2V28.4H27.2V15.2Z"
        fill="#E6F4F1"
      />
      <rect x="5.8" y="16" width="3.4" height="1.2" rx="0.6" fill="#FBBF24" />
      <rect x="26.8" y="16" width="3.4" height="1.2" rx="0.6" fill="#FBBF24" />
      {/* Main mosque facade */}
      <rect x="9.6" y="19.2" width="16.8" height="9.2" rx="1" fill="#FFFFFF" />
      {/* Central arched doorway */}
      <path
        d="M15.1 28.4V23.8C15.1 21.8 16.5 20.6 18 19.8C19.5 20.6 20.9 21.8 20.9 23.8V28.4H15.1Z"
        fill="#0B4F4A"
      />
      {/* Side arched windows */}
      <path
        d="M11.6 25.2V23.2C11.6 22.3 12.1 21.8 12.7 21.4C13.3 21.8 13.8 22.3 13.8 23.2V25.2H11.6Z"
        fill="#0D9488"
        fillOpacity="0.8"
      />
      <path
        d="M22.2 25.2V23.2C22.2 22.3 22.7 21.8 23.3 21.4C23.9 21.8 24.4 22.3 24.4 23.2V25.2H22.2Z"
        fill="#0D9488"
        fillOpacity="0.8"
      />
      {/* Ground gold base line */}
      <rect x="4.8" y="28.2" width="26.4" height="2" rx="1" fill="#D97706" fillOpacity="0.85" />
    </svg>
  );
}

/** 9. AI Scholar — Glowing AI intelligence star/nodes combined with open Islamic book */
export function AiScholarIconSvg({ className = 'h-8 w-8' }: DashboardIconProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      {/* Open knowledge book at bottom */}
      <path
        d="M6.5 19.6C10.5 18.8 14.5 19.8 18 22V29.5C14.6 27.6 10.6 26.8 6.5 27.4V19.6Z"
        fill="#FFFFFF"
      />
      <path
        d="M29.5 19.6C25.5 18.8 21.5 19.8 18 22V29.5C21.4 27.6 25.4 26.8 29.5 27.4V19.6Z"
        fill="#E0F2FE"
      />
      <path d="M18 22V29.5" stroke="#1D4ED8" strokeWidth="1.3" />
      <path
        d="M9.5 22.8C11.5 22.6 13.5 23.1 15.2 23.8M26.5 22.8C24.5 22.6 22.5 23.1 20.8 23.8"
        stroke="#2563EB"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      {/* Glowing AI neural circuit + central 4-point star above book */}
      <circle cx="11.2" cy="12" r="1.7" fill="#FDE047" />
      <circle cx="24.8" cy="12" r="1.7" fill="#FDE047" />
      <path
        d="M12.8 12.6L15.4 13.4M23.2 12.6L20.6 13.4"
        stroke="#BAE6FD"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M18 5.5L19.6 10.4L24.5 12L19.6 13.6L18 18.5L16.4 13.6L11.5 12L16.4 10.4L18 5.5Z"
        fill="#FDE047"
      />
      <circle cx="18" cy="12" r="1.6" fill="#1D4ED8" />
    </svg>
  );
}

/** 10. Learning — Graduation mortarboard cap over open study book */
export function LearningIconSvg({ className = 'h-8 w-8' }: DashboardIconProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      {/* Graduation cap mortarboard */}
      <path d="M18 6.5L29.5 11.8L18 17.1L6.5 11.8L18 6.5Z" fill="#FFFFFF" />
      <path
        d="M12 14.8V19C12 20.6 14.7 21.8 18 21.8C21.3 21.8 24 20.6 24 19V14.8L18 17.5L12 14.8Z"
        fill="#FCE7F3"
      />
      {/* Golden tassel */}
      <path d="M27.2 13V18.8" stroke="#FDE047" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="27.2" cy="19.6" r="1.3" fill="#FACC15" />
      {/* Open learning book base */}
      <path
        d="M8.5 22.8C11.8 22.4 15 23.1 18 24.6V30C14.9 28.6 11.7 28 8.5 28.4V22.8Z"
        fill="#FFFFFF"
      />
      <path
        d="M27.5 22.8C24.2 22.4 21 23.1 18 24.6V30C21.1 28.6 24.3 28 27.5 28.4V22.8Z"
        fill="#FDF2F8"
      />
      <path d="M18 24.6V30" stroke="#BE185D" strokeWidth="1.2" />
    </svg>
  );
}

/** 11. Salah — Islamic prayer mat (Sajjadah) with mihrab arch & prayer emblem */
export function SalahIconSvg({ className = 'h-8 w-8' }: DashboardIconProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      {/* Top & bottom gold prayer mat fringes */}
      <path
        d="M11 6V8M14.5 6V8M18 6V8M21.5 6V8M25 6V8M11 28V30M14.5 28V30M18 28V30M21.5 28V30M25 28V30"
        stroke="#FEF3C7"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      {/* Sajjadah body */}
      <rect x="9.5" y="7.8" width="17" height="20.4" rx="2" fill="#0F766E" />
      {/* Gold inner border */}
      <rect
        x="11.2"
        y="9.5"
        width="13.6"
        height="17"
        rx="1.2"
        stroke="#FCD34D"
        strokeWidth="1.1"
      />
      {/* Mihrab prayer arch */}
      <path
        d="M13 24.8V16.8C13 13.6 18 11.4 18 11.4C18 11.4 23 13.6 23 16.8V24.8H13Z"
        fill="#FFFFFF"
      />
      {/* Person performing Salah (Sujood silhouette inside mihrab) */}
      <circle cx="15.2" cy="21.4" r="1.4" fill="#0F766E" />
      <path
        d="M16.5 22.8C17.4 20.6 19.4 19.6 21 20.8C22 21.5 22 23 20.5 23.2H16.2"
        fill="#0F766E"
      />
      {/* Small crescent above mihrab point */}
      <path
        d="M18.6 13.5A1.6 1.6 0 1 0 19.6 16.2A1.3 1.3 0 1 1 18.6 13.5Z"
        fill="#EA580C"
      />
    </svg>
  );
}

/** 12. Settings — Precision multi-tone gear / cog */
export function SettingsGearIconSvg({ className = 'h-8 w-8' }: DashboardIconProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      {/* 8-tooth precision gear */}
      <path
        d="M16.1 6.5H19.9L20.5 9.2C21.3 9.4 22.1 9.8 22.8 10.2L25.1 8.7L27.8 11.4L26.3 13.7C26.7 14.4 27.1 15.2 27.3 16L30 16.6V20.4L27.3 21C27.1 21.8 26.7 22.6 26.3 23.3L27.8 25.6L25.1 28.3L22.8 26.8C22.1 27.2 21.3 27.6 20.5 27.8L19.9 30.5H16.1L15.5 27.8C14.7 27.6 13.9 27.2 13.2 26.8L10.9 28.3L8.2 25.6L9.7 23.3C9.3 22.6 8.9 21.8 8.7 21L6 20.4V16.6L8.7 16C8.9 15.2 9.3 14.4 9.7 13.7L8.2 11.4L10.9 8.7L13.2 10.2C13.9 9.8 14.7 9.4 15.5 9.2L16.1 6.5Z"
        fill="#1E293B"
      />
      <circle cx="18" cy="18.5" r="5.3" fill="#FFFFFF" />
      <circle cx="18" cy="18.5" r="2.7" fill="#F59E0B" />
    </svg>
  );
}
