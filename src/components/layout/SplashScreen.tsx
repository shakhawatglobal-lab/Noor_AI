import React, { useEffect, useId, useRef, useState } from 'react';
import { useNoor } from '../../context/NoorContext';
import { resolvePublicAsset } from '../../utils/assetUrl';
import {
  preloadHeroAsset,
  usePrefersReducedMotion,
} from '../../utils/heroSceneTransition';

interface SplashScreenProps {
  onFinish: () => void;
}

const OFFICIAL_LOGO_ASSET = 'qalb-official-logo.png';
const ATTACHED_LOGO_ASSET = 'assets/aistudio/F6551C56-D5E6-400C-A36F-C0DA85672091_5e09658a.png';
const FALLBACK_LOGO_ASSET = 'qalb-logo.jpg';

export function SplashScreen({ onFinish }: SplashScreenProps) {
  const uid = useId().replace(/:/g, '');
  const { loadingState, prayerTimes, appConfig } = useNoor();
  const prefersReducedMotion = usePrefersReducedMotion();

  const brandName = appConfig.branding.appName || 'QALB';
  const brandTagline = appConfig.branding.tagline || 'Your Complete Islamic Companion';
  const brandAttribution =
    appConfig.branding.attributionText || 'Developed by SHAKHAWAT HOSSAIN';

  const [logoSrc, setLogoSrc] = useState<string>(() =>
    resolvePublicAsset(OFFICIAL_LOGO_ASSET)
  );
  const [fadingOut, setFadingOut] = useState(false);
  const [assetsReady, setAssetsReady] = useState(false);
  const [dwellReady, setDwellReady] = useState(false);
  const [forceTimedOut, setForceTimedOut] = useState(false);

  const fallbackStepRef = useRef(0);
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

  // Preload official logo immediately & warm home mosque themes in parallel without blocking startup
  useEffect(() => {
    let active = true;

    const officialUrl = resolvePublicAsset(OFFICIAL_LOGO_ASSET);
    const mosquePrimary = resolvePublicAsset('assets/themes/noor-premium-mosque.webp');

    void preloadHeroAsset(mosquePrimary);
    void preloadHeroAsset(resolvePublicAsset('assets/themes/noor-premium-mosque-day.webp'));
    void preloadHeroAsset(resolvePublicAsset('assets/themes/noor-premium-mosque-night.webp'));

    const fontsReadyCapped =
      typeof document !== 'undefined' && document.fonts?.ready
        ? Promise.race([
            document.fonts.ready.then(() => true),
            new Promise<boolean>((resolve) => window.setTimeout(() => resolve(true), 650)),
          ])
        : Promise.resolve(true);

    const logoReadyCapped = Promise.race([
      preloadHeroAsset(officialUrl),
      new Promise<boolean>((resolve) => window.setTimeout(() => resolve(true), 700)),
    ]);

    void Promise.all([logoReadyCapped, fontsReadyCapped]).then(() => {
      if (active) setAssetsReady(true);
    });

    // ~2.6s–2.95s full sequence duration (fast ~0.65s under reduced motion)
    const dwellMs = prefersReducedMotion ? 450 : 2320;
    const dwellTimer = window.setTimeout(() => {
      if (active) setDwellReady(true);
    }, dwellMs);

    const hardSafetyTimer = window.setTimeout(() => {
      if (active) setForceTimedOut(true);
    }, 4500);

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

  const initCompleted =
    (hydrationReady && prayerReady && assetsReady && dwellReady) || forceTimedOut;

  let progressRatio = 0.2;
  if (hydrationReady) progressRatio += 0.28;
  if (prayerReady) progressRatio += 0.22;
  if (assetsReady) progressRatio += 0.14;
  if (dwellReady) progressRatio += 0.16;
  if (forceTimedOut) progressRatio = 1;
  progressRatio = Math.min(1, progressRatio);

  const triggerExit = (immediate = false) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const holdMs = immediate || prefersReducedMotion ? 60 : 220;
    const fadeMs = prefersReducedMotion ? 160 : 420;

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
    // Wait only if core local hydration hasn't settled yet to avoid an intermediate loading screen
    if (!hydrationReady && !forceTimedOut) return;
    triggerExit(true);
  };

  const handleLogoError = () => {
    if (fallbackStepRef.current === 0) {
      fallbackStepRef.current = 1;
      setLogoSrc(resolvePublicAsset(ATTACHED_LOGO_ASSET));
      return;
    }
    if (fallbackStepRef.current === 1) {
      fallbackStepRef.current = 2;
      setLogoSrc(resolvePublicAsset(FALLBACK_LOGO_ASSET));
    }
  };

  const girihPatternId = `qalb-splash-girih-${uid}`;
  const goldGradId = `qalb-splash-gold-${uid}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${brandName} — ${brandTagline}`}
      data-noor-splash="true"
      data-testid="noor-living-splash"
      onClick={handleUserDismiss}
      className={`fixed inset-0 z-50 h-[100dvh] w-full overflow-hidden flex flex-col items-center justify-between select-none cursor-pointer pt-[max(1.25rem,env(safe-area-inset-top,0px))] pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)] transition-[opacity,transform] duration-[420ms] ease-out ${
        fadingOut ? 'opacity-0 scale-[1.015] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{
        background:
          'radial-gradient(ellipse 86% 62% at 50% 42%, rgba(15, 118, 110, 0.34) 0%, rgba(6, 78, 59, 0.24) 44%, transparent 74%), linear-gradient(162deg, #021B21 0%, #04363D 34%, #064E46 68%, #022126 100%)',
      }}
    >
      {/* Subtle Gold Islamic 8-Point Girih Geometric Lattice Background */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${
          prefersReducedMotion ? 'opacity-[0.09]' : 'qalb-splash-lattice-breath'
        }`}
        style={{
          maskImage:
            'radial-gradient(ellipse 88% 82% at 50% 48%, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.92) 55%, rgba(0,0,0,0.5) 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 88% 82% at 50% 48%, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.92) 55%, rgba(0,0,0,0.5) 100%)',
        }}
      >
        <svg className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id={goldGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#EAB308" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <pattern
              id={girihPatternId}
              width="96"
              height="96"
              patternUnits="userSpaceOnUse"
            >
              <g
                fill="none"
                stroke={`url(#${goldGradId})`}
                strokeWidth="0.9"
                strokeOpacity="0.85"
              >
                <circle cx="48" cy="48" r="36" strokeOpacity="0.35" />
                <path d="M48 6 L58.5 37.5 L90 48 L58.5 58.5 L48 90 L37.5 58.5 L6 48 L37.5 37.5 Z" />
                <rect x="20" y="20" width="56" height="56" />
                <rect
                  x="20"
                  y="20"
                  width="56"
                  height="56"
                  transform="rotate(45 48 48)"
                />
                <circle cx="48" cy="48" r="6" strokeOpacity="0.55" />
              </g>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${girihPatternId})`} />
        </svg>
      </div>

      {/* Subtle Antique Gold Corner Architectural Filigree Framing */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-4 sm:inset-7">
        <span className="absolute top-0 left-0 h-8 w-8 sm:h-11 sm:w-11 border-t border-l border-[#F5C451]/35 rounded-tl-xl" />
        <span className="absolute top-0 right-0 h-8 w-8 sm:h-11 sm:w-11 border-t border-r border-[#F5C451]/35 rounded-tr-xl" />
        <span className="absolute bottom-0 left-0 h-8 w-8 sm:h-11 sm:w-11 border-b border-l border-[#F5C451]/35 rounded-bl-xl" />
        <span className="absolute bottom-0 right-0 h-8 w-8 sm:h-11 sm:w-11 border-b border-r border-[#F5C451]/35 rounded-br-xl" />
      </div>

      {/* Top Breathing Spacer */}
      <div aria-hidden="true" className="h-4 sm:h-6 shrink-0" />

      {/* Center Stage: Official QALB Crest Medallion + Progressive Reveal Sequence */}
      <main className="relative z-10 flex flex-col items-center justify-center px-5 text-center">
        <h1 className="sr-only">{brandName}</h1>

        {/* Ambient Golden Glow Halo Behind Completed Crest */}
        <div className="relative flex items-center justify-center">
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-8 sm:-inset-10 rounded-full blur-2xl ${
              prefersReducedMotion ? 'opacity-65' : 'qalb-splash-halo-bloom'
            }`}
            style={{
              background:
                'radial-gradient(circle, rgba(245, 196, 81, 0.36) 0%, rgba(20, 184, 166, 0.22) 48%, transparent 74%)',
            }}
          />

          {/* Warm Ivory Crest Medallion Preserving 100% Exact Official Logo Proportions & Contrast */}
          <div
            className={`relative w-[228px] h-[228px] sm:w-[276px] sm:h-[276px] md:w-[296px] md:h-[296px] rounded-[36px] sm:rounded-[44px] bg-[#FDFAF5] overflow-hidden border border-[#F3D27A]/65 ring-1 ring-inset ring-[#D99B2B]/25 shadow-[0_26px_70px_-14px_rgba(1,14,18,0.88),0_0_40px_-12px_rgba(245,196,81,0.34)] ${
              prefersReducedMotion ? '' : 'qalb-splash-crest-enter'
            }`}
          >
            {prefersReducedMotion ? (
              <img
                src={logoSrc}
                alt={brandName}
                referrerPolicy="no-referrer"
                loading="eager"
                decoding="sync"
                onError={handleLogoError}
                className="h-full w-full object-contain"
              />
            ) : (
              <>
                {/* Stage 2–3: Upper Crest (Arabic "قلب" Calligraphy, Mosque Silhouette, Crescent & Gold Arch)
                    Progressively revealed right-to-left via feathered mask */}
                <div
                  className="absolute inset-0"
                  style={{ clipPath: 'inset(0 0 31.5% 0)' }}
                >
                  <img
                    src={logoSrc}
                    alt={`${brandName} Arabic Calligraphy Emblem`}
                    referrerPolicy="no-referrer"
                    loading="eager"
                    decoding="sync"
                    onError={handleLogoError}
                    className="qalb-splash-arabic-mask absolute inset-0 h-full w-full object-contain"
                  />

                  {/* Synchronized Warm Golden Ink Highlight Riding the Right-to-Left Reveal Front */}
                  <img
                    src={logoSrc}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    loading="eager"
                    decoding="sync"
                    onError={handleLogoError}
                    className="qalb-splash-gold-ink-wave pointer-events-none absolute inset-0 h-full w-full object-contain opacity-90"
                  />

                  {/* Subtle Luminous Golden Ink Nib Aura Along Writing Front */}
                  <div
                    aria-hidden="true"
                    className="qalb-splash-ink-nib pointer-events-none absolute inset-y-[18%] left-0 right-0 flex items-center justify-center"
                  >
                    <div
                      className="h-full w-16 sm:w-20 blur-md"
                      style={{
                        background:
                          'radial-gradient(ellipse at center, rgba(254, 240, 138, 0.62) 0%, rgba(245, 196, 81, 0.28) 45%, transparent 75%)',
                      }}
                    />
                  </div>
                </div>

                {/* Stage 4: Lower Region (Exact Official English "QALB" Wordmark & Lower Ornament)
                    Fades in smoothly once the Arabic calligraphy reveal finishes */}
                <div
                  className="qalb-splash-wordmark-reveal absolute inset-0"
                  style={{ clipPath: 'inset(68.5% 0 0 0)' }}
                >
                  <img
                    src={logoSrc}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    loading="eager"
                    decoding="sync"
                    onError={handleLogoError}
                    className="h-full w-full object-contain"
                  />
                </div>

                {/* Stage 6: Subtle Diagonal Golden Light Sweep Across Completed Emblem */}
                <div
                  aria-hidden="true"
                  className="qalb-splash-gold-sweep pointer-events-none absolute inset-y-[-20%] left-0 w-[55%]"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 0%, rgba(254, 243, 199, 0.16) 35%, rgba(254, 249, 219, 0.56) 50%, rgba(245, 196, 81, 0.22) 65%, transparent 100%)',
                  }}
                />
              </>
            )}

            {/* Inner Soft Vignette Polish */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[36px] sm:rounded-[44px] shadow-[inset_0_0_18px_rgba(180,130,40,0.12)]"
            />
          </div>
        </div>

        {/* Stage 5: Tagline Reveal — "Your Complete Islamic Companion" */}
        <div
          className={`mt-6 sm:mt-7 flex flex-col items-center max-w-sm ${
            prefersReducedMotion ? '' : 'qalb-splash-tagline-reveal'
          }`}
        >
          <div
            aria-hidden="true"
            className="mb-3 flex items-center justify-center gap-2 w-36 sm:w-44"
          >
            <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#F5C451]/65 to-[#F5C451]" />
            <span className="h-2 w-2 rotate-45 border border-[#FDE68A] bg-[#064E46]" />
            <span className="h-px flex-1 bg-gradient-to-l from-transparent via-[#F5C451]/65 to-[#F5C451]" />
          </div>

          <p className="font-display text-[17px] sm:text-[21px] font-medium tracking-[0.02em] text-[#FBF7EE] drop-shadow-[0_2px_10px_rgba(1,16,20,0.75)] text-balance">
            {brandTagline}
          </p>
        </div>
      </main>

      {/* Bottom: Whisper-Thin Real Progress Hairline & Quiet Attribution */}
      <footer className="relative z-10 flex flex-col items-center gap-2.5 px-6 pb-1 sm:pb-2 shrink-0">
        <div
          role="progressbar"
          aria-label="Initializing QALB"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progressRatio * 100)}
          className="w-40 sm:w-48 h-[3px] rounded-full bg-white/12 overflow-hidden"
        >
          <div
            className="h-full w-full rounded-full origin-left rtl:origin-right"
            style={{
              background:
                'linear-gradient(90deg, rgba(45, 212, 191, 0.9) 0%, rgba(245, 196, 81, 0.98) 65%, rgba(254, 240, 138, 1) 100%)',
              transform: `scaleX(${progressRatio})`,
              transition: prefersReducedMotion
                ? 'none'
                : 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
              willChange: 'transform',
            }}
          />
        </div>

        <p
          className={`text-[11px] sm:text-xs font-medium tracking-[0.08em] text-[#D7EAE5]/80 ${
            prefersReducedMotion ? '' : 'qalb-splash-tagline-reveal'
          }`}
        >
          {brandAttribution}
        </p>
      </footer>
    </div>
  );
}
