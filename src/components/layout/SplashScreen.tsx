import React, { useEffect, useId, useRef, useState } from 'react';
import { useNoor } from '../../context/NoorContext';
import { resolveBrandMediaUrl } from '../../utils/appConfig';
import { resolvePublicAsset } from '../../utils/assetUrl';
import {
  preloadHeroAsset,
  usePrefersReducedMotion,
} from '../../utils/heroSceneTransition';

interface SplashScreenProps {
  onFinish: () => void;
}

function HangingGoldenLantern({
  side,
  uid,
}: {
  side: 'left' | 'right';
  uid: string;
}) {
  const brassId = `lantern-brass-${side}-${uid}`;
  const glowId = `lantern-glow-${side}-${uid}`;

  return (
    <div
      aria-hidden="true"
      className={
        side === 'left'
          ? 'noor-splash-lantern-left pointer-events-none select-none'
          : 'noor-splash-lantern-right pointer-events-none select-none'
      }
    >
      <svg
        viewBox="0 0 64 138"
        className="w-11 h-24 sm:w-14 sm:h-28 drop-shadow-[0_10px_18px_rgba(245,158,11,0.38)]"
        fill="none"
      >
        <defs>
          <linearGradient id={brassId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="45%" stopColor="#EAB308" />
            <stop offset="100%" stopColor="#92400E" />
          </linearGradient>
          <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFBEB" stopOpacity="1" />
            <stop offset="42%" stopColor="#FDE047" stopOpacity="0.88" />
            <stop offset="78%" stopColor="#F59E0B" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Suspension Chain */}
        <line
          x1="32"
          y1="0"
          x2="32"
          y2="34"
          stroke={`url(#${brassId})`}
          strokeWidth="1.6"
          strokeDasharray="3 2"
        />
        <circle cx="32" cy="36" r="3" stroke={`url(#${brassId})`} strokeWidth="1.4" />

        {/* Ambient Warm Candle Halo */}
        <circle cx="32" cy="79" r="30" fill={`url(#${glowId})`} />

        {/* Lantern Finial & Cupola Cap */}
        <path d="M32 39 L37 47 H27 Z" fill={`url(#${brassId})`} />
        <path
          d="M21 56 C21 48 43 48 43 56 H21 Z"
          fill={`url(#${brassId})`}
          stroke="#FEF3C7"
          strokeWidth="0.7"
        />
        <rect x="18" y="56" width="28" height="4" rx="2" fill={`url(#${brassId})`} />

        {/* Lantern Illuminated Glass Body */}
        <path
          d="M20 60 L17 92 L22 98 H42 L47 92 L44 60 Z"
          fill="#FFFBEB"
          fillOpacity="0.92"
          stroke={`url(#${brassId})`}
          strokeWidth="2"
        />
        {/* Filigree Window Bars */}
        <path
          d="M27 60 L26 98 M37 60 L38 98 M18 76 H46"
          stroke={`url(#${brassId})`}
          strokeWidth="1.2"
          strokeOpacity="0.82"
        />
        <path
          d="M27 76 C27 68 37 68 37 76 V96 H27 Z"
          fill="#FEF08A"
          fillOpacity="0.65"
        />

        {/* Lower Brass Base & Tassel Tip */}
        <path d="M21 98 H43 L37 108 H27 Z" fill={`url(#${brassId})`} />
        <path d="M32 108 L35 120 L32 126 L29 120 Z" fill={`url(#${brassId})`} />
      </svg>
    </div>
  );
}

function FlyingBirdFlock({
  className,
  wingClassName,
  scale = 1,
}: {
  className: string;
  wingClassName: string;
  scale?: number;
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
      style={{ transformOrigin: 'center' }}
    >
      <svg
        viewBox="0 0 180 64"
        className="w-36 h-12 sm:w-44 sm:h-16"
        style={{ transform: `scale(${scale})` }}
        fill="none"
      >
        {/* Subtle distant bird silhouettes with gentle GPU wingbeat */}
        <g stroke="#102C4A" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <g transform="translate(24, 34)">
            <path
              className={wingClassName}
              d="M0 4 Q5 -2 10 3 Q15 -2 20 4"
            />
          </g>
          <g transform="translate(56, 22) scale(0.9)">
            <path
              className={wingClassName}
              d="M0 4 Q5 -2 10 3 Q15 -2 20 4"
            />
          </g>
          <g transform="translate(88, 30) scale(0.85)">
            <path
              className={wingClassName}
              d="M0 4 Q5 -2 10 3 Q15 -2 20 4"
            />
          </g>
          <g transform="translate(116, 15) scale(1.05)">
            <path
              className={wingClassName}
              d="M0 4 Q5 -2 10 3 Q15 -2 20 4"
            />
          </g>
          <g transform="translate(142, 26) scale(0.75)">
            <path
              className={wingClassName}
              d="M0 4 Q5 -2 10 3 Q15 -2 20 4"
            />
          </g>
        </g>
      </svg>
    </div>
  );
}

export function SplashScreen({ onFinish }: SplashScreenProps) {
  const uid = useId().replace(/:/g, '');
  const { loadingState, prayerTimes, appConfig } = useNoor();
  const prefersReducedMotion = usePrefersReducedMotion();
  const brandLogoSrc = resolveBrandMediaUrl(appConfig.branding.logoUrl);
  const brandName = appConfig.branding.appName || 'QALB';
  const brandArabicMark = appConfig.branding.arabicMark || 'قلب · بسم الله';
  const brandTagline = appConfig.branding.tagline || 'Connect Your Heart to Faith';
  const brandAttribution =
    appConfig.branding.attributionText || 'Powered by - Shakhawat Hossain';

  const [fadingOut, setFadingOut] = useState(false);
  const [assetsReady, setAssetsReady] = useState(false);
  const [dwellReady, setDwellReady] = useState(false);
  const [forceTimedOut, setForceTimedOut] = useState(false);

  const finishedRef = useRef(false);
  const dismissTimersRef = useRef<number[]>([]);

  const hydrationReady = !loadingState;
  const prayerReady = Boolean(prayerTimes);

  // Prevent background bounce/scroll during startup splash
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Preload & decode the mosque & icon assets (and warm remaining hero themes cleanly)
  useEffect(() => {
    let active = true;
    const mosquePrimary = resolvePublicAsset('assets/themes/noor-premium-mosque.webp');
    const iconUrl = resolvePublicAsset('qalb-logo.jpg');

    // Warm secondary prayer environments quietly in background
    void preloadHeroAsset(resolvePublicAsset('assets/themes/noor-premium-mosque-day.webp'));
    void preloadHeroAsset(resolvePublicAsset('assets/themes/noor-premium-mosque-night.webp'));

    const fontsPromise =
      typeof document !== 'undefined' && document.fonts?.ready
        ? Promise.race([
            document.fonts.ready.then(() => true),
            new Promise<boolean>((resolve) => window.setTimeout(() => resolve(true), 1200)),
          ])
        : Promise.resolve(true);

    void Promise.all([
      preloadHeroAsset(mosquePrimary),
      preloadHeroAsset(iconUrl),
      fontsPromise,
    ]).then(() => {
      if (active) setAssetsReady(true);
    });

    const dwellMs = prefersReducedMotion ? 450 : 1950;
    const dwellTimer = window.setTimeout(() => {
      if (active) setDwellReady(true);
    }, dwellMs);

    const hardSafetyTimer = window.setTimeout(() => {
      if (active) setForceTimedOut(true);
    }, 6500);

    return () => {
      active = false;
      window.clearTimeout(dwellTimer);
      window.clearTimeout(hardSafetyTimer);
      for (const id of dismissTimersRef.current) {
        window.clearTimeout(id);
      }
      dismissTimersRef.current = [];
    };
  }, [prefersReducedMotion]);

  // Compute real initialization progress (0.18 .. 1.0) without any fake percentages
  const initCompleted =
    (hydrationReady && prayerReady && assetsReady && dwellReady) || forceTimedOut;

  let progressRatio = 0.18;
  if (hydrationReady) progressRatio += 0.24;
  if (prayerReady) progressRatio += 0.24;
  if (assetsReady) progressRatio += 0.18;
  if (dwellReady) progressRatio += 0.16;
  if (forceTimedOut) progressRatio = 1;
  progressRatio = Math.min(1, progressRatio);

  const triggerExit = (immediate = false) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const holdMs = immediate || prefersReducedMotion ? 60 : 280;
    const fadeMs = prefersReducedMotion ? 160 : 480;

    const t1 = window.setTimeout(() => {
      setFadingOut(true);
      const t2 = window.setTimeout(() => {
        onFinish();
      }, fadeMs);
      dismissTimersRef.current.push(t2);
    }, holdMs);
    dismissTimersRef.current.push(t1);
  };

  useEffect(() => {
    if (initCompleted) {
      triggerExit(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initCompleted]);

  const handleUserDismiss = () => {
    // Wait only if core local hydration hasn't settled yet to prevent intermediate LoadingState flash
    if (!hydrationReady && !forceTimedOut) return;
    triggerExit(true);
  };

  // Mosque circular indicator arc math
  const ringRadius = 25;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progressRatio);

  const archGoldGrad = `splash-arch-gold-${uid}`;
  const archSpandrelGrad = `splash-spandrel-${uid}`;
  const moonGradId = `splash-moon-${uid}`;
  const moonGlowId = `splash-moon-glow-${uid}`;
  const latticePatternId = `splash-lattice-${uid}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="QALB — Your Complete Islamic Companion"
      data-noor-splash="true"
      data-testid="noor-living-splash"
      onClick={handleUserDismiss}
      className={`fixed inset-0 z-50 w-full overflow-hidden flex flex-col justify-between select-none cursor-pointer transition-opacity duration-500 ease-out ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background:
          'linear-gradient(180deg, #021C3F 0%, #053A6D 22%, #0B68A0 44%, #1582B5 56%, #0D6192 78%, #04284E 100%)',
      }}
    >
      {/* =====================================================================
          LAYER 1: UPPER CELESTIAL SKY, TWINKLING STARS & NEBULA GLOW
         ===================================================================== */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[55%]"
      >
        {/* Deep Royal-Teal Nebula Halo Behind Crescent Moon */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 68% 48% at 50% 24%, rgba(56, 189, 248, 0.32) 0%, rgba(14, 116, 144, 0.16) 44%, transparent 74%)',
          }}
        />
        {/* Staggered Star Glints (GPU opacity only) */}
        <div
          className="noor-hero-star-a absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(1.5px 1.5px at 28% 18%, #fff 85%, transparent), radial-gradient(1.4px 1.4px at 72% 16%, #e0f2fe 85%, transparent), radial-gradient(1.6px 1.6px at 42% 11%, #fef08a 85%, transparent), radial-gradient(1.2px 1.2px at 18% 34%, #bae6fd 85%, transparent)',
          }}
        />
        <div
          className="noor-hero-star-b absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(1.3px 1.3px at 60% 10%, #fff 85%, transparent), radial-gradient(1.4px 1.4px at 82% 31%, #fef9c3 85%, transparent), radial-gradient(1.2px 1.2px at 36% 28%, #bae6fd 85%, transparent), radial-gradient(1.3px 1.3px at 65% 27%, #fff 85%, transparent)',
          }}
        />
      </div>

      {/* =====================================================================
          LAYER 2: MOVING SKY CLOUDS (TWO PARALLAX DEPTH LAYERS)
         ===================================================================== */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[20%] sm:top-[17%] h-[34%] overflow-hidden"
        style={{
          maskImage:
            'linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)',
        }}
      >
        {/* Back Cloud Ribbon */}
        <div className="noor-splash-cloud-back absolute -inset-x-[14%] top-0 h-full opacity-45">
          <svg
            viewBox="0 0 1200 260"
            preserveAspectRatio="none"
            className="h-full w-full"
            fill="none"
          >
            <defs>
              <radialGradient id={`cb-${uid}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.62" />
                <stop offset="62%" stopColor="#7DD3FC" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse cx="180" cy="110" rx="190" ry="52" fill={`url(#cb-${uid})`} />
            <ellipse cx="310" cy="96" rx="150" ry="44" fill={`url(#cb-${uid})`} />
            <ellipse cx="640" cy="128" rx="220" ry="56" fill={`url(#cb-${uid})`} />
            <ellipse cx="940" cy="94" rx="195" ry="48" fill={`url(#cb-${uid})`} />
            <ellipse cx="1070" cy="122" rx="165" ry="44" fill={`url(#cb-${uid})`} />
          </svg>
        </div>

        {/* Sunlit Foreground Cloud Layer */}
        <div className="noor-splash-cloud-front absolute -inset-x-[14%] top-[8%] h-full opacity-55">
          <svg
            viewBox="0 0 1200 260"
            preserveAspectRatio="none"
            className="h-full w-full"
            fill="none"
          >
            <defs>
              <radialGradient id={`cf-${uid}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFF7ED" stopOpacity="0.68" />
                <stop offset="55%" stopColor="#E0F2FE" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse cx="120" cy="150" rx="160" ry="40" fill={`url(#cf-${uid})`} />
            <ellipse cx="460" cy="138" rx="185" ry="44" fill={`url(#cf-${uid})`} />
            <ellipse cx="820" cy="146" rx="210" ry="48" fill={`url(#cf-${uid})`} />
            <ellipse cx="1030" cy="162" rx="150" ry="38" fill={`url(#cf-${uid})`} />
          </svg>
        </div>
      </div>

      {/* =====================================================================
          LAYER 3: GENTLE SUNRISE/SUNSET GLOW, RAYS & REALISTIC 3D MOSQUE + POOL
         ===================================================================== */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[26%] sm:top-[20%] bottom-0"
      >
        {/* Warm Left-Horizon Golden Sunrise Bloom */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 68% 48% at 24% 46%, rgba(253, 224, 130, 0.56) 0%, rgba(251, 146, 60, 0.24) 36%, transparent 72%)',
          }}
        />

        {/* Gentle Sunbeams Emanating Across Sky (radially feathered so zero box edges ever appear) */}
        <div
          className="noor-splash-rays absolute inset-0"
          style={{
            background:
              'conic-gradient(from 20deg at 24% 48%, transparent 0deg, rgba(254, 240, 138, 0.26) 14deg, transparent 34deg, rgba(253, 186, 116, 0.2) 52deg, transparent 74deg, rgba(254, 243, 199, 0.22) 96deg, transparent 122deg, transparent 360deg)',
            maskImage:
              'radial-gradient(ellipse 74% 62% at 24% 48%, black 0%, rgba(0,0,0,0.6) 44%, transparent 78%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 74% 62% at 24% 48%, black 0%, rgba(0,0,0,0.6) 44%, transparent 78%)',
          }}
        />

        {/* Realistic 3D Grand Mosque, Palm Trees & Reflective Water */}
        <div
          className="relative h-full w-full"
          style={{
            maskImage:
              'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.08) 8%, rgba(0,0,0,0.34) 17%, rgba(0,0,0,0.74) 26%, rgba(0,0,0,0.95) 33%, black 39%, black 75%, rgba(0,0,0,0.88) 82%, rgba(0,0,0,0.52) 90%, rgba(0,0,0,0.16) 96%, transparent 100%)',
            WebkitMaskImage:
              'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.08) 8%, rgba(0,0,0,0.34) 17%, rgba(0,0,0,0.74) 26%, rgba(0,0,0,0.95) 33%, black 39%, black 75%, rgba(0,0,0,0.88) 82%, rgba(0,0,0,0.52) 90%, rgba(0,0,0,0.16) 96%, transparent 100%)',
          }}
        >
          <img
            src={resolvePublicAsset('assets/themes/noor-premium-mosque.webp')}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-[50%_54%]"
            style={{
              filter: 'brightness(1.03) saturate(1.12) contrast(1.02)',
            }}
          />
        </div>

        {/* Subtle Golden Sanctuary Entrance & Arcade Light Shimmer (kept outside masked surface to avoid GPU tile seams) */}
        <div
          className="noor-hero-lantern-glow absolute top-[45%] inset-x-0 mx-auto h-24 sm:h-32 w-64 sm:w-80 rounded-full blur-2xl"
          style={{
            background:
              'radial-gradient(ellipse 65% 58% at 50% 50%, rgba(253, 224, 71, 0.42) 0%, rgba(245, 158, 11, 0.2) 52%, transparent 76%)',
          }}
        />

        {/* Subtle Shimmering Water Reflection Columns */}
        <div
          className="noor-splash-water-a absolute bottom-[15%] inset-x-0 mx-auto h-24 sm:h-28 w-[76%] rounded-full blur-lg"
          style={{
            background:
              'radial-gradient(ellipse 62% 48% at 50% 50%, rgba(253, 224, 130, 0.34) 0%, rgba(56, 189, 248, 0.2) 55%, transparent 80%)',
          }}
        />
        <div
          className="noor-splash-water-b absolute bottom-[23%] inset-x-0 mx-auto h-16 sm:h-20 w-[56%] rounded-full blur-md"
          style={{
            background:
              'radial-gradient(ellipse 60% 44% at 50% 50%, rgba(254, 243, 199, 0.3) 0%, rgba(45, 212, 191, 0.16) 58%, transparent 80%)',
          }}
        />
      </div>

      {/* =====================================================================
          LAYER 4: STAGGERED FLYING BIRDS & FLOATING LIGHT PARTICLES
         ===================================================================== */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[39%] sm:top-[36%] h-[22%] overflow-hidden"
      >
        <div className="absolute right-[10%] sm:right-[22%] top-[8%]">
          <FlyingBirdFlock
            className="noor-splash-birds-a"
            wingClassName="noor-splash-bird-wing"
            scale={0.95}
          />
        </div>
        <div className="absolute left-[18%] sm:left-[28%] top-[24%]">
          <FlyingBirdFlock
            className="noor-splash-birds-b"
            wingClassName="noor-splash-bird-wing-alt"
            scale={0.78}
          />
        </div>
      </div>

      {/* Subtle Floating Golden & Cyan Noor Light Particles */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <span className="noor-splash-mote-a absolute top-[54%] left-[22%] h-1.5 w-1.5 rounded-full bg-amber-200/80 blur-[0.5px]" />
        <span className="noor-splash-mote-b absolute top-[48%] left-[74%] h-1.5 w-1.5 rounded-full bg-cyan-200/80 blur-[0.5px]" />
        <span className="noor-splash-mote-c absolute top-[62%] left-[44%] h-2 w-2 rounded-full bg-amber-100/75 blur-[1px]" />
        <span className="noor-splash-mote-a absolute top-[68%] left-[64%] h-1.5 w-1.5 rounded-full bg-teal-200/75 blur-[0.5px]" />
        <span className="noor-splash-mote-b absolute top-[58%] left-[33%] h-1 w-1 rounded-full bg-yellow-100/85" />
        <span className="noor-splash-mote-c absolute top-[35%] left-[62%] h-1.5 w-1.5 rounded-full bg-cyan-100/75 blur-[0.5px]" />
      </div>

      {/* Soft Foreground Palm Leaves Framing Bottom Left & Right Corners */}
      <svg
        aria-hidden="true"
        viewBox="0 0 180 180"
        className="noor-splash-palm-left pointer-events-none select-none absolute -bottom-2 -left-2 h-28 w-28 sm:h-40 sm:w-40 opacity-80"
        fill="none"
      >
        <path d="M-8 186 Q34 114 98 62" stroke="#134E29" strokeWidth="4" strokeLinecap="round" />
        <path d="M16 146 Q2 102 -12 88 Q18 96 26 132 Z" fill="#1E6B34" opacity="0.88" />
        <path d="M36 126 Q18 76 6 58 Q38 74 44 116 Z" fill="#2A843F" opacity="0.86" />
        <path d="M56 106 Q46 58 42 36 Q66 58 64 98 Z" fill="#1F6D36" opacity="0.85" />
        <path d="M34 134 Q78 106 108 106 Q76 126 42 142 Z" fill="#267C3D" opacity="0.85" />
        <path d="M56 114 Q102 92 132 96 Q98 112 64 122 Z" fill="#1B5D2E" opacity="0.82" />
      </svg>

      <svg
        aria-hidden="true"
        viewBox="0 0 180 180"
        className="noor-splash-palm-right pointer-events-none select-none absolute -bottom-2 -right-2 h-28 w-28 sm:h-40 sm:w-40 opacity-80"
        fill="none"
      >
        <path d="M188 186 Q146 114 82 62" stroke="#134E29" strokeWidth="4" strokeLinecap="round" />
        <path d="M164 146 Q178 102 192 88 Q162 96 154 132 Z" fill="#1E6B34" opacity="0.88" />
        <path d="M144 126 Q162 76 174 58 Q142 74 136 116 Z" fill="#2A843F" opacity="0.86" />
        <path d="M124 106 Q134 58 138 36 Q114 58 116 98 Z" fill="#1F6D36" opacity="0.85" />
        <path d="M146 134 Q102 106 72 106 Q104 126 138 142 Z" fill="#267C3D" opacity="0.85" />
        <path d="M124 114 Q78 92 48 96 Q82 112 116 122 Z" fill="#1B5D2E" opacity="0.82" />
      </svg>

      {/* =====================================================================
          LAYER 5: DECORATIVE ISLAMIC GEOMETRIC ARCH & HANGING GOLDEN LANTERNS
         ===================================================================== */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-10 overflow-hidden"
      >
        {/* Subtle Full-Width Teal Geometric Lattice Strip at Very Top for Wide Viewports */}
        <div
          className="absolute inset-x-0 top-0 h-20 sm:h-24 opacity-70"
          style={{
            background:
              'linear-gradient(180deg, rgba(4, 46, 66, 0.85) 0%, rgba(7, 68, 92, 0.35) 60%, transparent 100%)',
          }}
        />

        {/* Centered Moroccan-Andalusian Cusped Islamic Arch + Corner Filigree + Lantern Anchors */}
        <div className="relative mx-auto w-full max-w-[540px]">
          <svg
            viewBox="0 0 430 165"
            className="w-full h-auto block"
            fill="none"
          >
            <defs>
              <linearGradient id={archGoldGrad} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="38%" stopColor="#EAB308" />
                <stop offset="72%" stopColor="#CA8A04" />
                <stop offset="100%" stopColor="#FDE68A" />
              </linearGradient>
              <linearGradient id={archSpandrelGrad} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#05384B" stopOpacity="0.96" />
                <stop offset="65%" stopColor="#0C6074" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#148096" stopOpacity="0.72" />
              </linearGradient>
              <pattern
                id={latticePatternId}
                width="36"
                height="36"
                patternUnits="userSpaceOnUse"
              >
                <g stroke="#2DD4BF" strokeOpacity="0.34" strokeWidth="0.9" fill="none">
                  <path d="M18 2 L22 14 L34 18 L22 22 L18 34 L14 22 L2 18 L14 14 Z" />
                  <rect x="8" y="8" width="20" height="20" transform="rotate(45 18 18)" />
                </g>
              </pattern>
            </defs>

            {/* Left & Right Corner Lattice Spandrels Outside the Pointed Cusped Arch */}
            <path
              d="M0 0 H430 V132 Q408 112 384 106 Q364 66 320 52 Q272 22 215 4 Q158 22 110 52 Q66 66 46 106 Q22 112 0 132 Z"
              fill={`url(#${archSpandrelGrad})`}
            />
            <path
              d="M0 0 H430 V132 Q408 112 384 106 Q364 66 320 52 Q272 22 215 4 Q158 22 110 52 Q66 66 46 106 Q22 112 0 132 Z"
              fill={`url(#${latticePatternId})`}
            />

            {/* Outer Scalloped Teal & Gold Architectural Arch Trim */}
            <path
              d="M0 132 Q22 112 46 106 Q66 66 110 52 Q158 22 215 4 Q272 22 320 52 Q364 66 384 106 Q408 112 430 132"
              stroke={`url(#${archGoldGrad})`}
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path
              d="M0 139 Q24 119 49 113 Q69 73 113 59 Q160 29 215 11 Q270 29 317 59 Q361 73 381 113 Q406 119 430 139"
              stroke="#5EEAD4"
              strokeOpacity="0.45"
              strokeWidth="1.5"
            />
          </svg>

          {/* Two Golden Hanging Lanterns Anchored Under Left & Right Arch Shoulders */}
          <div className="absolute top-[58%] left-[4%] sm:left-[6%]">
            <HangingGoldenLantern side="left" uid={uid} />
          </div>
          <div className="absolute top-[58%] right-[4%] sm:right-[6%]">
            <HangingGoldenLantern side="right" uid={uid} />
          </div>
        </div>
      </div>

      {/* =====================================================================
          LAYER 6: UPPER-CENTER CRESCENT, APP ICON & EXACT GOLD/WHITE BRANDING
         ===================================================================== */}
      <header className="relative z-20 flex flex-col items-center text-center pt-[calc(18px+env(safe-area-inset-top,0px))] sm:pt-7 px-4 shrink-0">
        {/* Luminous Crescent Moon Centered Below Arch Apex */}
        <div className="relative flex items-center justify-center">
          <div
            aria-hidden="true"
            className="noor-hero-lantern-glow absolute -top-4 inset-x-0 mx-auto h-20 w-20 rounded-full blur-xl pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(254, 240, 138, 0.55) 0%, rgba(56, 189, 248, 0.16) 55%, transparent 75%)',
            }}
          />
          <svg
            viewBox="0 0 64 64"
            aria-hidden="true"
            className="relative h-10 w-10 sm:h-12 sm:w-12 drop-shadow-[0_0_14px_rgba(254,240,138,0.62)]"
            fill="none"
          >
            <defs>
              <radialGradient id={moonGlowId} cx="35%" cy="35%" r="65%">
                <stop offset="0%" stopColor="#FFFBEB" />
                <stop offset="55%" stopColor="#FDE68A" />
                <stop offset="100%" stopColor="#F59E0B" />
              </radialGradient>
              <linearGradient id={moonGradId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFFBEB" />
                <stop offset="60%" stopColor="#FDE68A" />
                <stop offset="100%" stopColor="#EAB308" />
              </linearGradient>
            </defs>
            <path
              d="M36 9 A21 21 0 1 0 53 41 A16.5 16.5 0 1 1 36 9 Z"
              fill={`url(#${moonGradId})`}
            />
          </svg>
        </div>

        {/* Official Approved QALB Squircle App Logo */}
        <div className="relative mt-1.5 sm:mt-2 flex items-center justify-center">
          <div
            aria-hidden="true"
            className="noor-hero-lantern-glow absolute -inset-3 rounded-[28px] bg-amber-300/35 blur-xl"
          />
          <div className="relative h-[76px] w-[76px] sm:h-[90px] sm:w-[90px] rounded-[22px] sm:rounded-[26px] overflow-hidden border-2 border-[#FDE68A]/90 bg-[#FDFBF7] shadow-[0_0_32px_rgba(234,179,8,0.42),0_12px_28px_rgba(2,12,27,0.68)]">
            <img
              src={brandLogoSrc}
              alt={brandName}
              referrerPolicy="no-referrer"
              onError={(e) => {
                if (e.currentTarget.dataset.fallbackApplied) return;
                e.currentTarget.dataset.fallbackApplied = '1';
                e.currentTarget.src = resolvePublicAsset('qalb-logo.jpg');
              }}
              className="h-full w-full object-cover scale-[1.06]"
            />
          </div>
        </div>

        {/* Main Title */}
        <h1 className="mt-2.5 sm:mt-3 font-display text-[36px] sm:text-[46px] font-bold tracking-[0.06em] leading-none bg-gradient-to-b from-[#FFFDF7] via-[#F9D67A] to-[#D99B2B] bg-clip-text text-transparent drop-shadow-[0_3px_10px_rgba(3,18,40,0.68)]">
          {brandName}
        </h1>

        {/* Arabic Branding */}
        <div className="mt-1.5 sm:mt-2 flex items-center justify-center gap-2.5 sm:gap-3.5 w-full max-w-[300px] sm:max-w-[340px]">
          <span
            aria-hidden="true"
            className="flex-1 flex items-center justify-end gap-1"
          >
            <span className="h-1 w-1 rotate-45 bg-[#FDE68A]/85 shrink-0" />
            <span className="h-px w-full bg-gradient-to-r from-transparent via-[#FDE68A]/80 to-[#FDE68A]" />
          </span>
          <p
            dir="rtl"
            className="font-arabic text-base sm:text-xl font-medium text-white drop-shadow-[0_2px_6px_rgba(3,18,40,0.68)] whitespace-nowrap leading-none"
          >
            {brandArabicMark}
          </p>
          <span
            aria-hidden="true"
            className="flex-1 flex items-center justify-start gap-1"
          >
            <span className="h-px w-full bg-gradient-to-l from-transparent via-[#FDE68A]/80 to-[#FDE68A]" />
            <span className="h-1 w-1 rotate-45 bg-[#FDE68A]/85 shrink-0" />
          </span>
        </div>

        {/* Tagline */}
        <p className="mt-1 font-display italic text-[14px] sm:text-[17px] text-white/95 tracking-wide drop-shadow-[0_2px_6px_rgba(3,18,40,0.65)]">
          {brandTagline}
        </p>

        {/* Delicate Golden Diamond Divider */}
        <div
          aria-hidden="true"
          className="mt-1.5 flex items-center justify-center gap-1.5 w-28"
        >
          <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#FDE68A]/85" />
          <span className="h-2 w-2 rotate-45 border border-[#FDE68A] bg-[#0B4F78]/80" />
          <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#FDE68A]/85" />
        </div>
      </header>

      {/* Open Breathing Window Showcasing Living Mosque, Palms & Water Reflection */}
      <div aria-hidden="true" className="flex-1 min-h-[110px]" />

      {/* =====================================================================
          LAYER 7: MOSQUE CIRCULAR LOADER, CYAN-TURQUOISE BAR & FOOTER CREDIT
         ===================================================================== */}
      <footer className="relative z-20 flex flex-col items-center text-center px-5 pb-[max(1rem,env(safe-area-inset-bottom,0px))] sm:pb-7 shrink-0">
        {/* Mosque-Shaped Circular Loading Indicator */}
        <div
          role="progressbar"
          aria-label="Loading Your Islamic Experience"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progressRatio * 100)}
          className="relative flex items-center justify-center h-14 w-14 sm:h-16 sm:w-16"
        >
          {/* Ambient Cyan Halo */}
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-cyan-400/25 blur-md"
          />

          {/* Segmented Rotating Halo + Real Progress Arc */}
          <svg
            viewBox="0 0 64 64"
            className="h-full w-full"
            fill="none"
            aria-hidden="true"
          >
            {/* Outer segmented radial ring */}
            <circle
              cx="32"
              cy="32"
              r={ringRadius}
              stroke="#67E8F9"
              strokeOpacity="0.28"
              strokeWidth="4.2"
              strokeDasharray="6 3.8"
              className="noor-splash-ring-spin"
            />
            {/* Real initialization completion arc */}
            <circle
              cx="32"
              cy="32"
              r={ringRadius}
              stroke="#22D3EE"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringDashOffset}
              transform="rotate(-90 32 32)"
              style={{
                transition: 'stroke-dashoffset 420ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />

            {/* Inner Mosque Silhouette Emblem */}
            <g fill="#F8FAFC">
              {/* Main Dome */}
              <path d="M24 34 C24 27.5 40 27.5 40 34 Z" />
              <line x1="32" y1="24" x2="32" y2="29" stroke="#FDE68A" strokeWidth="1.2" />
              <circle cx="32" cy="23.5" r="1.1" fill="#FDE68A" />
              {/* Left & Right Minarets */}
              <rect x="20.5" y="25" width="2.5" height="15" rx="0.6" />
              <path d="M20.5 25 L21.75 21.5 L23 25 Z" fill="#FDE68A" />
              <rect x="41" y="25" width="2.5" height="15" rx="0.6" />
              <path d="M41 25 L42.25 21.5 L43.5 25 Z" fill="#FDE68A" />
              {/* Facade Base & Glowing Central Door */}
              <rect x="23" y="34" width="18" height="6" rx="0.8" />
              <path d="M30 40 V36.5 C30 35 34 35 34 36.5 V40 Z" fill="#0D9488" />
            </g>
          </svg>
        </div>

        {/* Exact Loading Label */}
        <p className="mt-2.5 text-xs sm:text-sm font-medium tracking-wide text-white/95 drop-shadow-[0_2px_6px_rgba(2,14,32,0.75)]">
          Loading Your Islamic Experience…
        </p>

        {/* Smooth Cyan-to-Turquoise Progress Bar (Synced to Real Initialization) */}
        <div
          aria-hidden="true"
          className="mt-2 w-56 sm:w-72 h-2 rounded-full bg-[#041D37]/80 border border-cyan-300/30 overflow-hidden shadow-[0_0_16px_rgba(34,211,238,0.28)]"
        >
          <div
            className="h-full w-full rounded-full origin-left rtl:origin-right shadow-[0_0_14px_rgba(45,212,191,0.85)]"
            style={{
              background:
                'linear-gradient(90deg, #67E8F9 0%, #22D3EE 36%, #2DD4BF 70%, #6366F1 100%)',
              transform: `scaleX(${progressRatio})`,
              transition: prefersReducedMotion
                ? 'none'
                : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
              willChange: 'transform',
            }}
          />
        </div>

        {/* Subtle Gold Arch Crest Ornament Above Footer */}
        <svg
          aria-hidden="true"
          viewBox="0 0 80 14"
          className="mt-3 w-14 h-2.5 opacity-90"
          fill="none"
        >
          <path
            d="M4 12 Q24 12 40 2 Q56 12 76 12"
            stroke="#FDE68A"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle cx="40" cy="2.5" r="1.8" fill="#FDE68A" />
        </svg>

        {/* Footer Attribution */}
        <p className="mt-1 text-xs sm:text-sm font-medium tracking-wide text-white/95 drop-shadow-[0_2px_6px_rgba(2,14,32,0.8)]">
          {brandAttribution}
        </p>
      </footer>
    </div>
  );
}
