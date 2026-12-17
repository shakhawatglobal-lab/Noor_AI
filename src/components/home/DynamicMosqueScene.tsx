import React, { useEffect, useId, useRef, useState } from 'react';
import {
  HERO_CROSSFADE_DURATION_MS,
  HERO_CROSSFADE_EASING,
  usePrayerSceneTransition,
} from '../../utils/heroSceneTransition';
import type { PrayerEnvironmentPeriod } from '../../utils/prayerEnvironment';
import { HeroShootingStarsCanvas } from './HeroShootingStarsCanvas';

interface PeriodPalette {
  skyTop: string;
  skyMid: string;
  skyLow: string;
  horizonGlow: string;
  horizonGlowOpacity: number;
  cloudFill: string;
  cloudOpacity: number;
  starOpacity: number;
  moonOpacity: number;
  sunVisible: boolean;
  sunX: number;
  sunY: number;
  sunRadius: number;
  sunCore: string;
  sunHalo: string;
  birdOpacity: number;
  birdColor: string;
  hillBack: string;
  hillMid: string;
  hillFront: string;
  treeLight: string;
  treeMid: string;
  treeDark: string;
  wallLit: string;
  wallMid: string;
  wallShade: string;
  wallTrim: string;
  archAccent: string;
  archOuterDark: string;
  domeTop: string;
  domeBase: string;
  domeRib: string;
  finialColor: string;
  windowGlow: number;
  windowWarm: string;
  windowGlassCool: string;
  shadowXOffset: number;
  shadowOpacity: number;
  ambientOverlay: string;
  ambientOpacity: number;
}

const SCENE_PALETTES: Record<PrayerEnvironmentPeriod, PeriodPalette> = {
  fajr: {
    skyTop: '#26385C',
    skyMid: '#4F5D82',
    skyLow: '#A17E90',
    horizonGlow: '#F2AE93',
    horizonGlowOpacity: 0.72,
    cloudFill: '#F4D8DC',
    cloudOpacity: 0.28,
    starOpacity: 0.35,
    moonOpacity: 0.35,
    sunVisible: false,
    sunX: 430,
    sunY: 185,
    sunRadius: 24,
    sunCore: '#FCD5A8',
    sunHalo: '#F49D78',
    birdOpacity: 0.75,
    birdColor: '#1E2D4A',
    hillBack: '#6E728E',
    hillMid: '#515A75',
    hillFront: '#384660',
    treeLight: '#3C6A5B',
    treeMid: '#284C45',
    treeDark: '#1A3433',
    wallLit: '#DCE4F0',
    wallMid: '#BAC6DC',
    wallShade: '#8E9DBB',
    wallTrim: '#7DAAD6',
    archAccent: '#2C6FA3',
    archOuterDark: '#1A3C63',
    domeTop: '#4A89B8',
    domeBase: '#1D4C78',
    domeRib: '#7AB6DE',
    finialColor: '#E8B968',
    windowGlow: 0.72,
    windowWarm: '#FBBF69',
    windowGlassCool: '#27486B',
    shadowXOffset: -10,
    shadowOpacity: 0.24,
    ambientOverlay: '#1A2D52',
    ambientOpacity: 0.1,
  },
  sunrise: {
    skyTop: '#293D57',
    skyMid: '#57586E',
    skyLow: '#D47B47',
    horizonGlow: '#FFBF5E',
    horizonGlowOpacity: 0.92,
    cloudFill: '#FFE0B5',
    cloudOpacity: 0.38,
    starOpacity: 0,
    moonOpacity: 0,
    sunVisible: true,
    sunX: 432,
    sunY: 128,
    sunRadius: 23,
    sunCore: '#FFF2B8',
    sunHalo: '#FF9E3D',
    birdOpacity: 0.85,
    birdColor: '#232B3D',
    hillBack: '#A76A4B',
    hillMid: '#7D4D3C',
    hillFront: '#53382F',
    treeLight: '#5C7B3A',
    treeMid: '#3C582B',
    treeDark: '#263B22',
    wallLit: '#FCE4CA',
    wallMid: '#DFBAA5',
    wallShade: '#B68A7B',
    wallTrim: '#D9864E',
    archAccent: '#485A7C',
    archOuterDark: '#263149',
    domeTop: '#C96D4B',
    domeBase: '#6A2E33',
    domeRib: '#F09B6A',
    finialColor: '#FFD07B',
    windowGlow: 0.45,
    windowWarm: '#FBBF24',
    windowGlassCool: '#3E364D',
    shadowXOffset: -15,
    shadowOpacity: 0.3,
    ambientOverlay: '#E88542',
    ambientOpacity: 0.08,
  },
  dhuhr: {
    skyTop: '#90D4EA',
    skyMid: '#BAEAF6',
    skyLow: '#E6F8FC',
    horizonGlow: '#FFFFFF',
    horizonGlowOpacity: 0.65,
    cloudFill: '#FFFFFF',
    cloudOpacity: 0.72,
    starOpacity: 0,
    moonOpacity: 0,
    sunVisible: true,
    sunX: 472,
    sunY: 42,
    sunRadius: 21,
    sunCore: '#FFFDE8',
    sunHalo: '#FDE68A',
    birdOpacity: 0.9,
    birdColor: '#1E3A5F',
    hillBack: '#EEDFA9',
    hillMid: '#DFCA8A',
    hillFront: '#C8B06F',
    treeLight: '#7BA135',
    treeMid: '#557A25',
    treeDark: '#39571B',
    wallLit: '#FFFFFF',
    wallMid: '#E6F1F8',
    wallShade: '#C4D7E8',
    wallTrim: '#0EA5E9',
    archAccent: '#1D4E89',
    archOuterDark: '#122E58',
    domeTop: '#FB923C',
    domeBase: '#D95D14',
    domeRib: '#FDBA74',
    finialColor: '#F59E0B',
    windowGlow: 0.08,
    windowWarm: '#EA580C',
    windowGlassCool: '#1E467A',
    shadowXOffset: -3,
    shadowOpacity: 0.16,
    ambientOverlay: '#FFFFFF',
    ambientOpacity: 0,
  },
  asr: {
    skyTop: '#6CAFD6',
    skyMid: '#9FD0E8',
    skyLow: '#F1D49E',
    horizonGlow: '#FFE19E',
    horizonGlowOpacity: 0.8,
    cloudFill: '#FFF4DC',
    cloudOpacity: 0.56,
    starOpacity: 0,
    moonOpacity: 0,
    sunVisible: true,
    sunX: 454,
    sunY: 92,
    sunRadius: 22,
    sunCore: '#FFF6C8',
    sunHalo: '#FBBF24',
    birdOpacity: 0.85,
    birdColor: '#253D5E',
    hillBack: '#DFC58C',
    hillMid: '#C7A972',
    hillFront: '#A48857',
    treeLight: '#6F8C35',
    treeMid: '#4C6826',
    treeDark: '#344A1C',
    wallLit: '#FFF5E6',
    wallMid: '#E3D3BF',
    wallShade: '#BDA996',
    wallTrim: '#2D6BA3',
    archAccent: '#234B7A',
    archOuterDark: '#173054',
    domeTop: '#E58A3E',
    domeBase: '#9F4918',
    domeRib: '#F5BA78',
    finialColor: '#F59E0B',
    windowGlow: 0.2,
    windowWarm: '#F59E0B',
    windowGlassCool: '#26446B',
    shadowXOffset: 16,
    shadowOpacity: 0.28,
    ambientOverlay: '#F59E0B',
    ambientOpacity: 0.06,
  },
  maghrib: {
    skyTop: '#3B1E44',
    skyMid: '#7D324D',
    skyLow: '#EB833E',
    horizonGlow: '#FFAC4B',
    horizonGlowOpacity: 0.88,
    cloudFill: '#F79D7E',
    cloudOpacity: 0.34,
    starOpacity: 0.18,
    moonOpacity: 0.28,
    sunVisible: true,
    sunX: 416,
    sunY: 146,
    sunRadius: 22,
    sunCore: '#FFE08A',
    sunHalo: '#F97316',
    birdOpacity: 0.6,
    birdColor: '#29152E',
    hillBack: '#7A3E4E',
    hillMid: '#582C3C',
    hillFront: '#3C1E2E',
    treeLight: '#3D5435',
    treeMid: '#283A26',
    treeDark: '#19261B',
    wallLit: '#D4A5AC',
    wallMid: '#A67A89',
    wallShade: '#745167',
    wallTrim: '#C96F62',
    archAccent: '#3C284C',
    archOuterDark: '#231733',
    domeTop: '#A44252',
    domeBase: '#511C2D',
    domeRib: '#DA7475',
    finialColor: '#FBBF24',
    windowGlow: 0.9,
    windowWarm: '#FBBF24',
    windowGlassCool: '#332040',
    shadowXOffset: 14,
    shadowOpacity: 0.32,
    ambientOverlay: '#431838',
    ambientOpacity: 0.14,
  },
  isha: {
    skyTop: '#061129',
    skyMid: '#0D2148',
    skyLow: '#19386B',
    horizonGlow: '#2A5998',
    horizonGlowOpacity: 0.55,
    cloudFill: '#3B5C8E',
    cloudOpacity: 0.22,
    starOpacity: 0.92,
    moonOpacity: 0.98,
    sunVisible: false,
    sunX: 440,
    sunY: 220,
    sunRadius: 18,
    sunCore: '#FDE68A',
    sunHalo: '#38BDF8',
    birdOpacity: 0,
    birdColor: '#94A3B8',
    hillBack: '#152B52',
    hillMid: '#0F2142',
    hillFront: '#091731',
    treeLight: '#174E4B',
    treeMid: '#0F3838',
    treeDark: '#092427',
    wallLit: '#2D4A78',
    wallMid: '#1C345C',
    wallShade: '#102140',
    wallTrim: '#38BDF8',
    archAccent: '#0E2447',
    archOuterDark: '#08152E',
    domeTop: '#F5B841',
    domeBase: '#A16207',
    domeRib: '#FDE68A',
    finialColor: '#FCD34D',
    windowGlow: 1,
    windowWarm: '#FBBF24',
    windowGlassCool: '#0B1B36',
    shadowXOffset: 6,
    shadowOpacity: 0.36,
    ambientOverlay: '#040C1E',
    ambientOpacity: 0.16,
  },
};

const STARS = [
  { cx: 52, cy: 36, r: 1.2, o: 0.85 },
  { cx: 92, cy: 62, r: 0.9, o: 0.6 },
  { cx: 148, cy: 28, r: 1.1, o: 0.8 },
  { cx: 204, cy: 48, r: 0.85, o: 0.55 },
  { cx: 256, cy: 26, r: 1.35, o: 0.95 },
  { cx: 312, cy: 56, r: 0.95, o: 0.65 },
  { cx: 364, cy: 32, r: 1.15, o: 0.85 },
  { cx: 416, cy: 52, r: 1.0, o: 0.7 },
  { cx: 484, cy: 30, r: 1.25, o: 0.9 },
  { cx: 526, cy: 66, r: 0.9, o: 0.65 },
  { cx: 174, cy: 84, r: 0.8, o: 0.45 },
  { cx: 342, cy: 80, r: 0.85, o: 0.5 },
  { cx: 284, cy: 96, r: 0.8, o: 0.4 },
];

function DynamicMosqueSkyBackdropSvg({
  period,
}: {
  period: PrayerEnvironmentPeriod;
}) {
  const uid = useId().replace(/:/g, '');
  const p = SCENE_PALETTES[period];

  const skyGradId = `noor-sky-${uid}`;
  const horizonGradId = `noor-hor-${uid}`;
  const sunGlowId = `noor-sun-${uid}`;
  const moonHaloId = `noor-moon-${uid}`;

  return (
    <svg
      viewBox="0 0 560 360"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full block"
    >
      <defs>
        <linearGradient id={skyGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.skyTop} />
          <stop offset="46%" stopColor={p.skyMid} />
          <stop offset="100%" stopColor={p.skyLow} />
        </linearGradient>

        <radialGradient id={horizonGradId} cx="52%" cy="86%" r="65%">
          <stop offset="0%" stopColor={p.horizonGlow} stopOpacity={p.horizonGlowOpacity} />
          <stop offset="65%" stopColor={p.horizonGlow} stopOpacity={p.horizonGlowOpacity * 0.28} />
          <stop offset="100%" stopColor={p.horizonGlow} stopOpacity="0" />
        </radialGradient>

        <radialGradient id={sunGlowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={p.sunCore} stopOpacity="0.98" />
          <stop offset="32%" stopColor={p.sunHalo} stopOpacity="0.6" />
          <stop offset="100%" stopColor={p.sunHalo} stopOpacity="0" />
        </radialGradient>

        <radialGradient id={moonHaloId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FEF3C7" stopOpacity="0.45" />
          <stop offset="60%" stopColor="#7DD3FC" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Full Atmospheric Sky */}
      <rect x="0" y="0" width="560" height="360" fill={`url(#${skyGradId})`} />
      <rect x="0" y="0" width="560" height="360" fill={`url(#${horizonGradId})`} />

      {/* Night / Pre-Dawn Stars (Static) */}
      <g style={{ opacity: p.starOpacity }}>
        {STARS.map((s, idx) => (
          <circle
            key={`star-${idx}`}
            cx={s.cx}
            cy={s.cy}
            r={s.r}
            fill="#FFFBEB"
            fillOpacity={s.o}
          />
        ))}
      </g>

      {/* Crescent Moon (Isha & Faint Dawn) */}
      <g style={{ opacity: p.moonOpacity }}>
        <circle cx="436" cy="64" r="40" fill={`url(#${moonHaloId})`} />
        <path
          d="M440 47 A15 15 0 1 0 452 72 A12 12 0 1 1 440 47 Z"
          fill="#FEF3C7"
        />
        <circle cx="449" cy="54" r="1.4" fill="#FDE68A" />
      </g>

      {/* Sun Halo & Disc (Sunrise, Dhuhr, Asr, Maghrib) */}
      <g
        style={{
          opacity: p.sunVisible ? 1 : 0,
          transform: `translate3d(${p.sunX}px, ${p.sunY}px, 0)`,
        }}
      >
        <circle cx="0" cy="0" r={p.sunRadius * 3.4} fill={`url(#${sunGlowId})`} />
        <circle cx="0" cy="0" r={p.sunRadius} fill={p.sunCore} />
      </g>

      {/* Soft Continuous Looping Dual-Layer Drifting Clouds */}
      <g fill={p.cloudFill} style={{ opacity: Math.max(0.45, p.cloudOpacity) }}>
        <g className="noor-hero-cloud-loop-back" opacity="0.72">
          <g>
            <path d="M44 106 Q56 94 74 98 Q86 86 108 92 Q124 94 128 106 Q136 108 134 114 H42 Q36 110 44 106 Z" />
            <path d="M276 82 Q290 70 308 75 Q324 64 344 72 Q358 75 362 84 Q370 87 366 92 H274 Q268 87 276 82 Z" />
            <path d="M412 120 Q426 110 444 114 Q456 106 474 112 Q488 114 490 122 H410 Z" />
          </g>
          <g transform="translate(560, 0)">
            <path d="M44 106 Q56 94 74 98 Q86 86 108 92 Q124 94 128 106 Q136 108 134 114 H42 Q36 110 44 106 Z" />
            <path d="M276 82 Q290 70 308 75 Q324 64 344 72 Q358 75 362 84 Q370 87 366 92 H274 Q268 87 276 82 Z" />
            <path d="M412 120 Q426 110 444 114 Q456 106 474 112 Q488 114 490 122 H410 Z" />
          </g>
        </g>
        <g className="noor-hero-cloud-loop-front" opacity="0.58">
          <g>
            <path d="M135 66 Q150 54 170 59 Q186 48 206 56 Q220 60 222 68 H132 Z" />
            <path d="M360 132 Q374 121 392 125 Q405 117 422 124 Q434 127 436 134 H358 Z" />
          </g>
          <g transform="translate(560, 0)">
            <path d="M135 66 Q150 54 170 59 Q186 48 206 56 Q220 60 222 68 H132 Z" />
            <path d="M360 132 Q374 121 392 125 Q405 117 422 124 Q434 127 436 134 H358 Z" />
          </g>
        </g>
      </g>
    </svg>
  );
}

export function DynamicMosqueSkyBackdrop({
  period,
  animated = true,
}: {
  period: PrayerEnvironmentPeriod;
  animated?: boolean;
}) {
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const [skyLayout, setSkyLayout] = useState<{
    size: { width: number; height: number };
    obstacles: Array<{ left: number; top: number; right: number; bottom: number }>;
  }>({
    size: { width: 0, height: 0 },
    obstacles: [],
  });

  useEffect(() => {
    const el = backdropRef.current;
    if (!el) return;

    const updateSize = () => {
      const box = el.getBoundingClientRect();
      const obstacles: Array<{ left: number; top: number; right: number; bottom: number }> = [];
      const parent = el.parentElement;
      if (parent) {
        const uiNodes = parent.querySelectorAll('[data-hero-ui-obstacle="true"]');
        uiNodes.forEach((node) => {
          const uBox = node.getBoundingClientRect();
          if (uBox.width > 0 && uBox.height > 0) {
            obstacles.push({
              left: uBox.left - box.left,
              top: uBox.top - box.top,
              right: uBox.right - box.left,
              bottom: uBox.bottom - box.top,
            });
          }
        });
      }

      setSkyLayout((prev) => {
        const sameSize =
          Math.abs(prev.size.width - box.width) < 1 &&
          Math.abs(prev.size.height - box.height) < 1;
        const sameObstacles =
          prev.obstacles.length === obstacles.length &&
          prev.obstacles.every(
            (o, idx) =>
              Math.abs(o.left - obstacles[idx].left) < 1 &&
              Math.abs(o.top - obstacles[idx].top) < 1 &&
              Math.abs(o.right - obstacles[idx].right) < 1 &&
              Math.abs(o.bottom - obstacles[idx].bottom) < 1
          );
        if (sameSize && sameObstacles) return prev;
        return { size: { width: box.width, height: box.height }, obstacles };
      });
    };

    updateSize();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateSize);
      return () => window.removeEventListener('resize', updateSize);
    }

    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const sceneTransition = usePrayerSceneTransition<PrayerEnvironmentPeriod>({
    targetKey: period,
    durationMs: HERO_CROSSFADE_DURATION_MS,
  });

  const isIshaBase = period === 'isha' && sceneTransition.baseKey === 'isha';
  const isIshaOverlay = period === 'isha' && sceneTransition.overlayKey === 'isha';

  return (
    <div
      ref={backdropRef}
      aria-hidden="true"
      data-hero-period={sceneTransition.baseKey}
      data-hero-target={period}
      data-hero-transitioning={sceneTransition.isTransitioning ? 'true' : 'false'}
      data-hero-animated={animated ? 'true' : 'false'}
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      <div className="pointer-events-none absolute inset-0 z-[1]">
        <DynamicMosqueSkyBackdropSvg period={sceneTransition.baseKey} />
        {isIshaBase && (
          <HeroShootingStarsCanvas
            active={animated}
            enabled={animated}
            sectionSize={skyLayout.size}
            obstacleRects={skyLayout.obstacles}
            variant="classic"
          />
        )}
      </div>
      {sceneTransition.overlayKey && (
        <div
          key={`sky-overlay-${sceneTransition.activeFadeSeq}`}
          onTransitionEnd={sceneTransition.onOverlayTransitionEnd}
          className="pointer-events-none absolute inset-0 z-[2]"
          style={{
            opacity: sceneTransition.overlayVisible ? 1 : 0,
            transitionProperty: 'opacity',
            transitionDuration: `${sceneTransition.transitionDurationMs}ms`,
            transitionTimingFunction: HERO_CROSSFADE_EASING,
            willChange: 'opacity',
          }}
        >
          <DynamicMosqueSkyBackdropSvg period={sceneTransition.overlayKey} />
          {isIshaOverlay && (
            <HeroShootingStarsCanvas
              active={animated}
              enabled={animated}
              sectionSize={skyLayout.size}
              obstacleRects={skyLayout.obstacles}
              variant="classic"
            />
          )}
        </div>
      )}
    </div>
  );
}

function MosqueHeroIllustrationSvg({
  period,
}: {
  period: PrayerEnvironmentPeriod;
}) {
  const uid = useId().replace(/:/g, '');
  const p = SCENE_PALETTES[period];

  const domeGradId = `noor-dome-3d-${uid}`;
  const wallGradId = `noor-wall-3d-${uid}`;
  const minaretGradId = `noor-minaret-3d-${uid}`;
  const archGradId = `noor-arch-3d-${uid}`;
  const sanctuaryGlowId = `noor-sanctuary-${uid}`;
  const shadowGradId = `noor-shadow-${uid}`;
  const ridgeHorizonGradId = `noor-ridge-hor-${uid}`;

  return (
    <svg
      viewBox="0 0 560 198"
      className="w-full h-auto block select-none pointer-events-none"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <defs>
        {/* 3D Spherical Shading on Main & Minaret Domes */}
        <radialGradient id={domeGradId} cx="36%" cy="30%" r="72%">
          <stop offset="0%" stopColor={p.domeRib} />
          <stop offset="48%" stopColor={p.domeTop} />
          <stop offset="100%" stopColor={p.domeBase} />
        </radialGradient>

        {/* 3D Directional Wall Shading */}
        <linearGradient id={wallGradId} x1="0" y1="0" x2="1" y2="0.15">
          <stop offset="0%" stopColor={p.wallLit} />
          <stop offset="68%" stopColor={p.wallMid} />
          <stop offset="100%" stopColor={p.wallShade} />
        </linearGradient>

        {/* Cylindrical Minaret Shading */}
        <linearGradient id={minaretGradId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={p.wallLit} />
          <stop offset="55%" stopColor={p.wallMid} />
          <stop offset="100%" stopColor={p.wallShade} />
        </linearGradient>

        {/* Recessed Arch Depth Gradient */}
        <linearGradient id={archGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.archOuterDark} />
          <stop offset="100%" stopColor={p.archAccent} />
        </linearGradient>

        {/* Warm Interior Lamp Glow */}
        <radialGradient id={sanctuaryGlowId} cx="50%" cy="62%" r="62%">
          <stop offset="0%" stopColor="#FEF08A" stopOpacity={p.windowGlow} />
          <stop offset="55%" stopColor={p.windowWarm} stopOpacity={p.windowGlow * 0.78} />
          <stop offset="100%" stopColor={p.windowWarm} stopOpacity="0" />
        </radialGradient>

        {/* Directional Cast Shadow */}
        <linearGradient id={shadowGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#09152B" stopOpacity={p.shadowOpacity} />
          <stop offset="100%" stopColor="#09152B" stopOpacity="0" />
        </linearGradient>

        {/* Horizon atmospheric rim behind hills */}
        <radialGradient id={ridgeHorizonGradId} cx="72%" cy="18%" r="60%">
          <stop offset="0%" stopColor={p.horizonGlow} stopOpacity={p.horizonGlowOpacity * 0.65} />
          <stop offset="100%" stopColor={p.horizonGlow} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Horizon Atmospheric Halo behind mountains & dome */}
      <rect x="0" y="0" width="560" height="198" fill={`url(#${ridgeHorizonGradId})`} />

      {/* Flying Birds in Sky (Dawn / Sunrise / Midday / Afternoon / Dusk) */}
      <g
        stroke={p.birdColor}
        strokeWidth="1.35"
        fill="none"
        strokeLinecap="round"
        style={{
          opacity: p.birdOpacity,
          transition: 'opacity 700ms ease, stroke 700ms ease',
        }}
      >
        <path d="M206 28 Q210 23 214 28 Q218 23 222 28" />
        <path d="M234 19 Q238 14 242 19 Q246 14 250 19" />
        <path d="M260 35 Q263 31 266 35 Q269 31 272 35" />
        <path d="M284 22 Q288 17 292 22 Q296 17 300 22" />
        <path d="M246 47 Q249 43 252 47 Q255 43 258 47" />
        <path d="M184 40 Q187 37 190 40 Q193 37 196 40" />
      </g>

      {/* Distant Desert Ridge Layer 1 */}
      <path
        d="M0 144 Q88 102 198 130 T394 114 T560 132 V198 H0 Z"
        fill={p.hillBack}
        style={{ transition: 'fill 700ms ease' }}
      />
      {/* Midground Sandstone Ridge Layer 2 */}
      <path
        d="M0 158 Q132 126 276 148 T560 140 V198 H0 Z"
        fill={p.hillMid}
        style={{ transition: 'fill 700ms ease' }}
      />

      {/* Midground Oasis Trees Behind Courtyard (Stationary) */}
      <g style={{ transition: 'fill 700ms ease' }}>
        <circle cx="48" cy="158" r="24" fill={p.treeMid} />
        <circle cx="43" cy="152" r="16" fill={p.treeLight} opacity="0.72" />
        <circle cx="88" cy="154" r="26" fill={p.treeDark} />
        <circle cx="83" cy="147" r="17" fill={p.treeMid} />

        {/* Cypress & Olive Trees Behind Center Courtyard */}
        <ellipse cx="242" cy="138" rx="19" ry="26" fill={p.treeMid} />
        <ellipse cx="238" cy="131" rx="12" ry="18" fill={p.treeLight} opacity="0.75" />
        <circle cx="272" cy="144" r="21" fill={p.treeDark} />
        <circle cx="268" cy="139" r="14" fill={p.treeMid} />
      </g>

      {/* LEFT MINARET (3D Cylindrical Shading + Double Balconies + Lantern Windows) */}
      <g>
        {/* Base & Shaft */}
        <rect x="61" y="64" width="24" height="128" fill={`url(#${minaretGradId})`} />
        {/* Recessed vertical flutes for architectural 3D relief */}
        <rect x="66" y="70" width="3" height="114" fill={p.wallShade} opacity="0.32" />
        <rect x="76" y="70" width="3" height="114" fill={p.wallShade} opacity="0.48" />
        {/* Lit balcony lantern slit */}
        <rect
          x="70"
          y="74"
          width="6"
          height="12"
          rx="3"
          fill={p.windowGlow > 0.3 ? p.windowWarm : p.archOuterDark}
          opacity={p.windowGlow > 0.3 ? 0.92 : 0.78}
        />
        {/* Upper & Lower Carved Balconies */}
        <rect x="57" y="94" width="32" height="6" rx="2" fill={p.wallTrim} />
        <rect x="57" y="98" width="32" height="3" fill={p.archOuterDark} opacity="0.45" />
        <rect x="59" y="130" width="28" height="5" rx="1.5" fill={p.wallTrim} />
        {/* Minaret Cupola Dome & Crescent Spire */}
        <path d="M61 64 C61 48 85 48 85 64 Z" fill={`url(#${domeGradId})`} />
        <line x1="73" y1="39" x2="73" y2="51" stroke={p.finialColor} strokeWidth="2" />
        <circle cx="73" cy="38" r="2.2" fill={p.finialColor} />
      </g>

      {/* RIGHT MINARET (Tall Architectural Counterpart) */}
      <g>
        <rect x="466" y="50" width="26" height="142" fill={`url(#${minaretGradId})`} />
        <rect x="471" y="56" width="3.5" height="128" fill={p.wallShade} opacity="0.3" />
        <rect x="483" y="56" width="3.5" height="128" fill={p.wallShade} opacity="0.48" />
        <rect
          x="475"
          y="60"
          width="8"
          height="14"
          rx="4"
          fill={p.windowGlow > 0.3 ? p.windowWarm : p.archOuterDark}
          opacity={p.windowGlow > 0.3 ? 0.94 : 0.8}
        />
        <rect x="461" y="86" width="36" height="6.5" rx="2" fill={p.wallTrim} />
        <rect x="461" y="91" width="36" height="3" fill={p.archOuterDark} opacity="0.45" />
        <rect x="464" y="126" width="30" height="5.5" rx="1.5" fill={p.wallTrim} />
        <path d="M466 50 C466 32 492 32 492 50 Z" fill={`url(#${domeGradId})`} />
        <line x1="479" y1="23" x2="479" y2="36" stroke={p.finialColor} strokeWidth="2.2" />
        <circle cx="479" cy="22" r="2.5" fill={p.finialColor} />
      </g>

      {/* GRAND RIBBED MAIN DOME + CLERESTORY DRUM */}
      <g>
        {/* Warm aura behind dome during evening/night/dawn */}
        {p.windowGlow > 0.4 && (
          <ellipse
            cx="382"
            cy="96"
            rx="62"
            ry="44"
            fill={`url(#${sanctuaryGlowId})`}
            opacity={p.windowGlow * 0.42}
          />
        )}
        {/* Main Bulbous 3D Dome */}
        <path
          d="M326 116 C324 56 440 56 438 116 Z"
          fill={`url(#${domeGradId})`}
        />
        {/* Subtle Dome Ribbing Lines for Architectural 3D Volume */}
        <path
          d="M352 115 C354 76 372 64 382 61 M382 115 V61 M412 115 C410 76 392 64 382 61"
          fill="none"
          stroke={p.domeRib}
          strokeOpacity="0.28"
          strokeWidth="1.2"
        />
        {/* Spire & Crescent Finial */}
        <line x1="382" y1="42" x2="382" y2="63" stroke={p.finialColor} strokeWidth="2.5" />
        <circle cx="382" cy="40" r="3" fill={p.finialColor} />

        {/* Clerestory Drum Base under Main Dome */}
        <rect x="332" y="112" width="100" height="20" fill={`url(#${wallGradId})`} />
        <rect x="330" y="110" width="104" height="3.5" rx="1.5" fill={p.wallTrim} />
        {[345, 361, 377, 393, 409].map((x) => (
          <rect
            key={x}
            x={x}
            y="117"
            width="7.5"
            height="11"
            rx="3.75"
            fill={p.windowGlow > 0.35 ? p.windowWarm : p.archAccent}
            opacity={p.windowGlow > 0.35 ? 0.92 : 0.85}
          />
        ))}
      </g>

      {/* SECONDARY COURTYARD PAVILION PORTAL (Adds Layered Architectural Depth) */}
      <g>
        <rect
          x="294"
          y="98"
          width="80"
          height="94"
          rx="2"
          fill={`url(#${wallGradId})`}
          stroke={p.wallShade}
          strokeWidth="1"
        />
        {/* Side bevel shadow */}
        <rect x="364" y="98" width="10" height="94" fill={p.wallShade} opacity="0.55" />
        {/* Arch outer frame */}
        <path d="M308 190 V135 C308 113 360 113 360 135 V190 Z" fill={`url(#${archGradId})`} />
        {/* Recessed sanctuary opening */}
        <path
          d="M316 190 V141 C316 124 352 124 352 141 V190 Z"
          fill={p.windowGlow > 0.4 ? p.windowWarm : p.wallMid}
          opacity={p.windowGlow > 0.4 ? 0.72 : 0.92}
        />
        <path
          d="M322 190 V146 C322 132 346 132 346 146 V190 Z"
          fill={p.archOuterDark}
          opacity={p.windowGlow > 0.4 ? 0.35 : 0.25}
        />
      </g>

      {/* LEFT COLONNADE WING */}
      <g>
        <rect
          x="20"
          y="140"
          width="108"
          height="54"
          fill={`url(#${wallGradId})`}
          stroke={p.wallShade}
          strokeWidth="0.9"
        />
        <rect x="20" y="137" width="108" height="4" fill={p.wallTrim} opacity="0.85" />
        {[31, 55, 79, 103].map((x) => (
          <g key={x}>
            <path
              d={`M${x} 188 V161 C${x} 150 ${x + 13} 150 ${x + 13} 161 V188 Z`}
              fill={p.archOuterDark}
              opacity="0.85"
            />
            <path
              d={`M${x + 2} 188 V162 C${x + 2} 153 ${x + 11} 153 ${x + 11} 162 V188 Z`}
              fill={p.windowGlow > 0.35 ? p.windowWarm : '#EA580C'}
              opacity={p.windowGlow > 0.35 ? 0.9 : 0.76}
            />
          </g>
        ))}
      </g>

      {/* GRAND CENTRAL PISHTAQ ENTRANCE ARCHWAY */}
      <g>
        {/* Outer bevelled stone frame */}
        <rect
          x="124"
          y="74"
          width="102"
          height="120"
          rx="2"
          fill={`url(#${wallGradId})`}
          stroke={p.wallShade}
          strokeWidth="1.4"
        />
        {/* Right-edge architectural 3D shadow flank */}
        <rect x="218" y="74" width="8" height="120" fill={p.wallShade} opacity="0.6" />
        {/* Recessed decorative mosaic border */}
        <rect
          x="131"
          y="81"
          width="86"
          height="112"
          fill="none"
          stroke={p.wallTrim}
          strokeWidth="1.6"
          strokeOpacity="0.65"
        />
        {/* Deep Islamic Pointed Arch Vault */}
        <path
          d="M139 194 V125 C139 91 211 91 211 125 V194 Z"
          fill={`url(#${archGradId})`}
        />
        {/* Recessed inner iwan vault shading */}
        <path
          d="M148 194 V133 C148 106 202 106 202 133 V194 Z"
          fill={p.wallMid}
          opacity={p.windowGlow > 0.45 ? 0.28 : 0.94}
        />
        {/* Warm Interior Lamp Glow Spill inside Portal (Stationary) */}
        {p.windowGlow > 0.25 && (
          <ellipse
            cx="175"
            cy="168"
            rx="34"
            ry="32"
            fill={`url(#${sanctuaryGlowId})`}
          />
        )}
        {/* Ornate Inner Sanctuary Arch Door */}
        <path
          d="M161 194 V156 C161 140 189 140 189 156 V194 Z"
          fill={p.windowGlow > 0.35 ? p.windowWarm : '#D95D14'}
          opacity={p.windowGlow > 0.35 ? 0.95 : 0.9}
        />
        <line
          x1="175"
          y1="145"
          x2="175"
          y2="194"
          stroke={p.archOuterDark}
          strokeOpacity="0.35"
          strokeWidth="1.2"
        />
        {/* Golden 8-Point Arch Rosette Medallion */}
        <circle cx="175" cy="113" r="6.5" fill={p.finialColor} />
        <circle cx="175" cy="113" r="3.2" fill={p.archOuterDark} opacity="0.35" />
      </g>

      {/* RIGHT COURTYARD ARCADE */}
      <g>
        <rect
          x="290"
          y="136"
          width="214"
          height="58"
          fill={`url(#${wallGradId})`}
          stroke={p.wallShade}
          strokeWidth="0.9"
        />
        <rect x="290" y="132" width="214" height="5" fill={p.wallTrim} opacity="0.82" />
        {[302, 324, 346, 368, 390, 412, 434, 456, 478].map((x, idx) => (
          <g key={x}>
            <path
              d={`M${x} 190 V158 C${x} 147 ${x + 13} 147 ${x + 13} 158 V190 Z`}
              fill={p.archOuterDark}
              opacity="0.88"
            />
            <path
              d={`M${x + 2} 190 V159 C${x + 2} 150 ${x + 11} 150 ${x + 11} 159 V190 Z`}
              fill={
                p.windowGlow > 0.35
                  ? p.windowWarm
                  : idx % 2 === 0
                    ? '#FB923C'
                    : p.wallTrim
              }
              opacity={p.windowGlow > 0.35 ? 0.9 : 0.85}
            />
          </g>
        ))}
      </g>

      {/* Directional Cast Ground Shadow (shifts left/right/short depending on prayer time sun elevation) */}
      <polygon
        points={`20,192 504,192 ${504 + p.shadowXOffset},198 ${20 + p.shadowXOffset},198`}
        fill={`url(#${shadowGradId})`}
        style={{ transition: 'all 700ms ease' }}
      />

      {/* Foreground Hillside Bushes Framing Left & Right */}
      <path
        d="M0 176 Q58 158 124 182 Q245 190 385 186 Q485 170 560 158 V198 H0 Z"
        fill={p.hillFront}
        style={{ transition: 'fill 700ms ease' }}
      />
      <g style={{ transition: 'fill 700ms ease' }}>
        <circle cx="516" cy="156" r="27" fill={p.treeDark} />
        <circle cx="510" cy="148" r="18" fill={p.treeMid} />
        <circle cx="545" cy="166" r="22" fill={p.treeLight} opacity="0.85" />
        <circle cx="16" cy="176" r="18" fill={p.treeMid} />
      </g>

      {/* Courtyard Water Reflection Pool & Calm Shimmer Ripples along Base */}
      <g>
        <rect
          x="0"
          y="186"
          width="560"
          height="12"
          fill={p.archOuterDark}
          opacity="0.34"
        />
        <rect
          x="90"
          y="189"
          width="380"
          height="2.5"
          rx="1.25"
          fill={p.windowGlow > 0.3 ? p.windowWarm : p.horizonGlow}
          opacity={p.windowGlow > 0.3 ? 0.45 : 0.55}
          className="noor-hero-water-shimmer"
        />
        <rect
          x="145"
          y="193.5"
          width="270"
          height="2.2"
          rx="1.1"
          fill={p.windowGlow > 0.3 ? '#FEF08A' : '#E0F2FE'}
          opacity={p.windowGlow > 0.3 ? 0.42 : 0.5}
          className="noor-hero-water-shimmer"
          style={{ animationDelay: '1.6s' }}
        />
      </g>

      {/* Atmospheric Period Tint Overlay */}
      {p.ambientOpacity > 0 && (
        <rect
          x="0"
          y="0"
          width="560"
          height="198"
          fill={p.ambientOverlay}
          opacity={p.ambientOpacity}
        />
      )}
    </svg>
  );
}

export function MosqueHeroIllustration({
  period,
  animated = true,
}: {
  period: PrayerEnvironmentPeriod;
  animated?: boolean;
}) {
  const sceneTransition = usePrayerSceneTransition<PrayerEnvironmentPeriod>({
    targetKey: period,
    durationMs: HERO_CROSSFADE_DURATION_MS,
  });

  return (
    <div
      data-hero-animated={animated ? 'true' : 'false'}
      className="relative w-full overflow-hidden select-none pointer-events-none"
    >
      <div className="relative z-[1] w-full">
        <MosqueHeroIllustrationSvg period={sceneTransition.baseKey} />
      </div>
      {sceneTransition.overlayKey && (
        <div
          key={`mosque-overlay-${sceneTransition.activeFadeSeq}`}
          aria-hidden="true"
          onTransitionEnd={sceneTransition.onOverlayTransitionEnd}
          className="pointer-events-none absolute inset-0 z-[2]"
          style={{
            opacity: sceneTransition.overlayVisible ? 1 : 0,
            transitionProperty: 'opacity',
            transitionDuration: `${sceneTransition.transitionDurationMs}ms`,
            transitionTimingFunction: HERO_CROSSFADE_EASING,
            willChange: 'opacity',
          }}
        >
          <MosqueHeroIllustrationSvg period={sceneTransition.overlayKey} />
        </div>
      )}
    </div>
  );
}
