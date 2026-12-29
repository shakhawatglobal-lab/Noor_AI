import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  BellOff,
  Bookmark,
  CalendarDays,
  Check,
  ChevronRight,
  Layers,
  MapPin,
  Moon,
  Play,
  RotateCw,
  Send,
  Settings,
  Sparkles,
  Star,
  Sun,
  WifiOff,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import type { HijriDateInfo, IslamicEventItem } from '../../data/islamicEvents';
import type { VERIFIED_DUAS } from '../../data/duas';
import type { VERIFIED_HADITHS } from '../../data/hadiths';
import { getTranslations } from '../../i18n/translations';
import { usePWAInstall } from '../../services/pwa';
import type {
  AppLanguage,
  LocationDetectionStatus,
  ObligatoryPrayerKey,
  PrayerLogDay,
  PrayerTimesResponse,
  ToolId,
} from '../../types/noor';
import { countEnabledThemes, resolveBrandMediaUrl } from '../../utils/appConfig';
import { resolvePublicAsset } from '../../utils/assetUrl';
import {
  HERO_CROSSFADE_DURATION_MS,
  HERO_CROSSFADE_EASING,
  useHeroAnimationState,
  usePrayerSceneTransition,
} from '../../utils/heroSceneTransition';
import { HeroDiagnosticsOverlay } from './HeroDiagnosticsOverlay';
import {
  HeroWaterReflectionCanvas,
  type CoverBoxRect,
  type WaterCanvasDiagnostics,
  type WaterPoolConfig,
} from './HeroWaterReflectionCanvas';
import {
  HeroShootingStarsCanvas,
  type SkyObstacleRect,
} from './HeroShootingStarsCanvas';
import {
  getPeriodLocalizedLabel,
  type PrayerCardResolvedState,
  type PrayerEnvironmentPeriod,
  type PrayerEnvironmentSceneMeta,
  type PrayerEnvironmentState,
} from '../../utils/prayerEnvironment';
import {
  AiScholarIconSvg,
  BanglaQuran3dIcon,
  DuasIconSvg,
  HadithIconSvg,
  LearningIconSvg,
  NearbyMosquesIconSvg,
  QiblaIconSvg,
  QuranIconSvg,
  SalahIconSvg,
  SettingsGearIconSvg,
  TasbihIconSvg,
  ZakatIconSvg,
} from './DashboardFeatureIcons';
import { PrayerCircularRing } from './PrayerCircularRing';
import { PremiumPrayerIconOrb } from './PremiumPrayerIcons';
import { RamadanHomeCountdownCard } from './RamadanHomeCountdownCard';
import { UserAvatar } from '../profile/UserAvatar';

interface TimelinePrayerItem {
  key: string;
  name: string;
  nameArabic: string;
  nameBengali: string;
  formattedTime: string;
  isNext: boolean;
  isSunrise: boolean;
}

interface DailyVerseItem {
  surahNumber: number;
  ayahNumber: number;
  reference: string;
  arabic: string;
  english: string;
  bengali: string;
}

interface Premium3DHomeDashboardProps {
  lang: AppLanguage;
  now: Date;
  countdown: string;
  greetingText: string;
  displayedPeriod: PrayerEnvironmentPeriod;
  displayedMeta: PrayerEnvironmentSceneMeta;
  prayerEnv: PrayerEnvironmentState;
  isPreviewMode: boolean;
  previewPeriod: PrayerEnvironmentPeriod | null;
  setPreviewPeriod: React.Dispatch<React.SetStateAction<PrayerEnvironmentPeriod | null>>;
  prayerTimes: PrayerTimesResponse | null;
  prayerError: string | null;
  prayerLogError: string | null;
  refreshPrayerTimes: () => Promise<void>;
  todayKey: string;
  todayLog: PrayerLogDay;
  completedCount: number;
  togglePrayerLogged: (dateKey: string, prayer: ObligatoryPrayerKey) => Promise<void>;
  cycleMetrics: {
    elapsedPercent: number;
    remainingPercent: number;
    currentActiveKey: ObligatoryPrayerKey | null;
  };
  prayerCardStates: Record<PrayerEnvironmentPeriod, PrayerCardResolvedState>;
  timelinePrayers: TimelinePrayerItem[];
  nightAnchors: { lastThird: string; midnight: string };
  hijriToday: HijriDateInfo;
  hijriDisplay: string;
  nextPrayerPrimary: string;
  nextPrayerEnglish: string;
  nextPrayerArabic: string;
  locationDisplay: string;
  isDetectingLocation: boolean;
  showLocationNotice: boolean;
  locationStatus: LocationDetectionStatus;
  locationStatusMessage: string | null;
  refreshAutoLocation: (options?: { userInitiated?: boolean }) => Promise<void>;
  activeAlertsOn: boolean;
  dailyVerse: DailyVerseItem;
  dailyHadith: (typeof VERIFIED_HADITHS)[number];
  dailyDua: (typeof VERIFIED_DUAS)[number];
  nextReminder: IslamicEventItem;
  verseBookmarkId: string;
  verseBookmarked: boolean;
  totalTasbihCount: number;
  aiQuestion: string;
  setAiQuestion: React.Dispatch<React.SetStateAction<string>>;
  handleQuickAiSubmit: (e: React.FormEvent) => void;
  openTool: (tool: ToolId) => void;
}

interface PalmCrownMaskSpec {
  id: string;
  className: string;
  clipPath: string;
  maskImage: string;
  transformOrigin: string;
}

interface SceneAtmosphereSpec {
  assetPath: string;
  objectPosition: string;
  skyBackdrop: string;
  skyTopScrim: string;
  horizonWarmGlow: string;
  imgFilter: string;
  darkImgFilter: string;
  starOpacity: number;
  moonAuraOpacity: number;
  sunBloomOpacity: number;
  sunBloomColor: string;
  sunBloomPositionClass: string;
  cloudOpacity: number;
  cloudColor: string;
  waterReflectionColor: string;
  waterReflectionOpacity: number;
  poolTopRatio: number;
  featherSideMarginRatio?: number;
  maskBottomCorners?: boolean;
  showShootingStars?: boolean;
  palmCrowns: readonly PalmCrownMaskSpec[];
}

const HERO_IMG_NATURAL_W = 1200;
const HERO_IMG_NATURAL_H = 896;
const HERO_VERTICAL_FOCUS = 0.54;

function computeHeroCoverRect(width: number, height: number): CoverBoxRect {
  if (width <= 0 || height <= 0) {
    return { offsetX: 0, offsetY: 0, drawW: HERO_IMG_NATURAL_W, drawH: HERO_IMG_NATURAL_H };
  }
  const scale = Math.max(width / HERO_IMG_NATURAL_W, height / HERO_IMG_NATURAL_H);
  const drawW = HERO_IMG_NATURAL_W * scale;
  const drawH = HERO_IMG_NATURAL_H * scale;
  return {
    offsetX: (width - drawW) * 0.5,
    offsetY: (height - drawH) * HERO_VERTICAL_FOCUS,
    drawW,
    drawH,
  };
}

const PREMIUM_MOSQUE_ASSET_PATHS = [
  'assets/themes/noor-premium-mosque.webp',
  'assets/themes/noor-premium-mosque-day.webp',
  'assets/themes/noor-premium-mosque-night.webp',
] as const;

const MOSQUE_DEFAULT_PALM_CROWNS: readonly PalmCrownMaskSpec[] = [
  {
    id: 'left-outer-crown',
    className: 'noor-hero-palm-leaf-left',
    clipPath: 'inset(36% 88.5% 45% 0%)',
    maskImage:
      'radial-gradient(ellipse 92% 90% at 3.2% 47%, rgba(0,0,0,0.96) 0%, rgba(0,0,0,0.68) 54%, transparent 88%)',
    transformOrigin: '2.8% 51%',
  },
  {
    id: 'right-outer-crown',
    className: 'noor-hero-palm-leaf-right',
    clipPath: 'inset(37% 0% 44% 88.5%)',
    maskImage:
      'radial-gradient(ellipse 92% 90% at 96.8% 47.5%, rgba(0,0,0,0.96) 0%, rgba(0,0,0,0.68) 54%, transparent 88%)',
    transformOrigin: '97.2% 51.5%',
  },
];

const MOSQUE_DAY_PALM_CROWNS: readonly PalmCrownMaskSpec[] = [
  {
    id: 'day-left-outer-crown',
    className: 'noor-hero-palm-leaf-left',
    clipPath: 'inset(28% 81% 45% 0%)',
    maskImage:
      'radial-gradient(ellipse 90% 88% at 7.5% 42%, rgba(0,0,0,0.96) 0%, rgba(0,0,0,0.7) 56%, transparent 90%)',
    transformOrigin: '7.6% 49%',
  },
  {
    id: 'day-left-inner-crown',
    className: 'noor-hero-palm-leaf-left-alt',
    clipPath: 'inset(41% 69% 46% 19.5%)',
    maskImage:
      'radial-gradient(ellipse 88% 86% at 25.2% 48%, rgba(0,0,0,0.94) 0%, rgba(0,0,0,0.62) 55%, transparent 88%)',
    transformOrigin: '25.3% 53%',
  },
  {
    id: 'day-right-outer-crown',
    className: 'noor-hero-palm-leaf-right',
    clipPath: 'inset(25% 0% 48% 84.5%)',
    maskImage:
      'radial-gradient(ellipse 90% 88% at 96.2% 38.5%, rgba(0,0,0,0.96) 0%, rgba(0,0,0,0.7) 56%, transparent 90%)',
    transformOrigin: '97.2% 46.5%',
  },
  {
    id: 'day-right-inner-crown',
    className: 'noor-hero-palm-leaf-right-alt',
    clipPath: 'inset(40% 10.5% 45% 78.5%)',
    maskImage:
      'radial-gradient(ellipse 88% 86% at 84% 48%, rgba(0,0,0,0.94) 0%, rgba(0,0,0,0.62) 55%, transparent 88%)',
    transformOrigin: '84.3% 53%',
  },
];

const MOSQUE_NIGHT_PALM_CROWNS: readonly PalmCrownMaskSpec[] = [
  {
    id: 'night-left-outer-crown',
    className: 'noor-hero-palm-leaf-left',
    clipPath: 'inset(24% 88% 50% 0%)',
    maskImage:
      'radial-gradient(ellipse 90% 88% at 3.8% 38%, rgba(0,0,0,0.96) 0%, rgba(0,0,0,0.65) 54%, transparent 88%)',
    transformOrigin: '3.2% 46%',
  },
  {
    id: 'night-right-outer-crown',
    className: 'noor-hero-palm-leaf-right',
    clipPath: 'inset(24% 0% 50% 87%)',
    maskImage:
      'radial-gradient(ellipse 90% 88% at 95.8% 38%, rgba(0,0,0,0.96) 0%, rgba(0,0,0,0.65) 54%, transparent 88%)',
    transformOrigin: '96.5% 46%',
  },
];

const SCENE_BY_PERIOD: Record<PrayerEnvironmentPeriod, SceneAtmosphereSpec> = {
  fajr: {
    assetPath: 'assets/themes/noor-premium-mosque.webp',
    objectPosition: '50% 54%',
    skyBackdrop:
      'linear-gradient(180deg, #164C9E 0%, #3484DB 38%, #85C0F7 74%, #D7EBFA 100%)',
    skyTopScrim:
      'linear-gradient(180deg, rgba(13, 47, 108, 0.52) 0%, rgba(28, 92, 174, 0.24) 50%, rgba(28, 92, 174, 0) 100%)',
    horizonWarmGlow:
      'radial-gradient(ellipse 70% 38% at 50% 56%, rgba(251, 191, 146, 0.3) 0%, rgba(125, 211, 252, 0.14) 52%, transparent 74%)',
    imgFilter: 'brightness(0.95) saturate(1.02) hue-rotate(-5deg)',
    darkImgFilter: 'brightness(0.82) contrast(1.06) saturate(1.02)',
    starOpacity: 0.42,
    moonAuraOpacity: 0.24,
    sunBloomOpacity: 0.28,
    sunBloomColor: 'rgba(253, 186, 116, 0.26)',
    sunBloomPositionClass: 'top-[22%] left-1/2',
    cloudOpacity: 0.42,
    cloudColor: 'rgba(224, 242, 254, 0.92)',
    waterReflectionColor: 'rgba(186, 230, 253, 0.45)',
    waterReflectionOpacity: 0.62,
    poolTopRatio: 0.718,
    palmCrowns: MOSQUE_DEFAULT_PALM_CROWNS,
  },
  sunrise: {
    assetPath: 'assets/themes/noor-premium-mosque.webp',
    objectPosition: '50% 54%',
    skyBackdrop:
      'linear-gradient(180deg, #2B82DF 0%, #64B8FA 36%, #F6C5A4 76%, #FCE3BE 100%)',
    skyTopScrim:
      'linear-gradient(180deg, rgba(24, 84, 158, 0.34) 0%, rgba(46, 118, 200, 0.16) 46%, transparent 100%)',
    horizonWarmGlow:
      'radial-gradient(ellipse 74% 42% at 56% 54%, rgba(251, 191, 36, 0.38) 0%, rgba(253, 186, 116, 0.18) 48%, transparent 74%)',
    imgFilter: 'brightness(1.03) saturate(1.1)',
    darkImgFilter: 'brightness(0.88) contrast(1.06) saturate(1.08)',
    starOpacity: 0,
    moonAuraOpacity: 0,
    sunBloomOpacity: 0.68,
    sunBloomColor: 'rgba(253, 224, 71, 0.32)',
    sunBloomPositionClass: 'top-[20%] left-[56%]',
    cloudOpacity: 0.46,
    cloudColor: 'rgba(255, 247, 237, 0.94)',
    waterReflectionColor: 'rgba(254, 240, 138, 0.48)',
    waterReflectionOpacity: 0.72,
    poolTopRatio: 0.718,
    palmCrowns: MOSQUE_DEFAULT_PALM_CROWNS,
  },
  dhuhr: {
    assetPath: 'assets/themes/noor-premium-mosque-day.webp',
    objectPosition: '50% 54%',
    skyBackdrop:
      'linear-gradient(180deg, #1E82E8 0%, #57B8FF 42%, #A9E1FD 78%, #E3F3FD 100%)',
    skyTopScrim:
      'linear-gradient(180deg, rgba(16, 78, 152, 0.36) 0%, rgba(30, 112, 200, 0.16) 46%, transparent 100%)',
    horizonWarmGlow:
      'radial-gradient(ellipse 66% 36% at 50% 40%, rgba(255, 255, 255, 0.24) 0%, transparent 70%)',
    imgFilter: 'brightness(1.02) saturate(1.04)',
    darkImgFilter: 'brightness(0.84) contrast(1.05) saturate(1.02)',
    starOpacity: 0,
    moonAuraOpacity: 0,
    sunBloomOpacity: 0.48,
    sunBloomColor: 'rgba(254, 249, 195, 0.3)',
    sunBloomPositionClass: 'top-[12%] left-1/2',
    cloudOpacity: 0.52,
    cloudColor: 'rgba(255, 255, 255, 0.96)',
    waterReflectionColor: 'rgba(240, 249, 255, 0.5)',
    waterReflectionOpacity: 0.68,
    poolTopRatio: 0.76,
    featherSideMarginRatio: 0.16,
    maskBottomCorners: true,
    palmCrowns: MOSQUE_DAY_PALM_CROWNS,
  },
  asr: {
    assetPath: 'assets/themes/noor-premium-mosque-day.webp',
    objectPosition: '50% 54%',
    skyBackdrop:
      'linear-gradient(180deg, #2478D6 0%, #60B0F4 42%, #F3C499 78%, #F8DBB7 100%)',
    skyTopScrim:
      'linear-gradient(180deg, rgba(22, 76, 148, 0.38) 0%, rgba(44, 110, 186, 0.18) 46%, transparent 100%)',
    horizonWarmGlow:
      'radial-gradient(ellipse 76% 42% at 64% 52%, rgba(251, 146, 60, 0.32) 0%, rgba(253, 224, 71, 0.14) 48%, transparent 74%)',
    imgFilter: 'brightness(1.01) sepia(0.12) saturate(1.12)',
    darkImgFilter: 'brightness(0.84) sepia(0.14) contrast(1.06) saturate(1.08)',
    starOpacity: 0,
    moonAuraOpacity: 0,
    sunBloomOpacity: 0.58,
    sunBloomColor: 'rgba(251, 191, 36, 0.3)',
    sunBloomPositionClass: 'top-[18%] left-[64%]',
    cloudOpacity: 0.48,
    cloudColor: 'rgba(255, 243, 214, 0.94)',
    waterReflectionColor: 'rgba(253, 224, 71, 0.45)',
    waterReflectionOpacity: 0.7,
    poolTopRatio: 0.76,
    featherSideMarginRatio: 0.16,
    maskBottomCorners: true,
    palmCrowns: MOSQUE_DAY_PALM_CROWNS,
  },
  maghrib: {
    assetPath: 'assets/themes/noor-premium-mosque.webp',
    objectPosition: '50% 54%',
    skyBackdrop:
      'linear-gradient(180deg, #2758AD 0%, #6D7CC9 36%, #EC9187 72%, #F6C39A 100%)',
    skyTopScrim:
      'linear-gradient(180deg, rgba(28, 36, 98, 0.48) 0%, rgba(102, 62, 138, 0.24) 48%, transparent 100%)',
    horizonWarmGlow:
      'radial-gradient(ellipse 80% 46% at 46% 54%, rgba(249, 115, 22, 0.36) 0%, rgba(236, 72, 153, 0.2) 44%, transparent 76%)',
    imgFilter: 'brightness(0.95) saturate(1.18) hue-rotate(4deg)',
    darkImgFilter: 'brightness(0.84) saturate(1.16) contrast(1.06)',
    starOpacity: 0.18,
    moonAuraOpacity: 0.14,
    sunBloomOpacity: 0.72,
    sunBloomColor: 'rgba(251, 146, 60, 0.34)',
    sunBloomPositionClass: 'top-[22%] left-[44%]',
    cloudOpacity: 0.45,
    cloudColor: 'rgba(254, 215, 215, 0.9)',
    waterReflectionColor: 'rgba(253, 186, 116, 0.5)',
    waterReflectionOpacity: 0.74,
    poolTopRatio: 0.718,
    palmCrowns: MOSQUE_DEFAULT_PALM_CROWNS,
  },
  isha: {
    assetPath: 'assets/themes/noor-premium-mosque-night.webp',
    objectPosition: '50% 54%',
    skyBackdrop:
      'linear-gradient(180deg, #061433 0%, #0E2A5C 40%, #19457E 78%, #1C3D6B 100%)',
    skyTopScrim:
      'linear-gradient(180deg, rgba(4, 12, 34, 0.5) 0%, rgba(10, 28, 66, 0.2) 52%, transparent 100%)',
    horizonWarmGlow:
      'radial-gradient(ellipse 68% 36% at 50% 58%, rgba(56, 189, 248, 0.16) 0%, transparent 72%)',
    imgFilter: 'brightness(0.98) contrast(1.04) saturate(1.04)',
    darkImgFilter: 'brightness(0.92) contrast(1.06) saturate(1.04)',
    starOpacity: 0.85,
    moonAuraOpacity: 0.8,
    sunBloomOpacity: 0,
    sunBloomColor: 'rgba(255, 255, 255, 0)',
    sunBloomPositionClass: 'top-[18%] left-1/2',
    cloudOpacity: 0.18,
    cloudColor: 'rgba(186, 214, 247, 0.65)',
    waterReflectionColor: 'rgba(147, 197, 253, 0.42)',
    waterReflectionOpacity: 0.72,
    poolTopRatio: 0.712,
    showShootingStars: true,
    palmCrowns: MOSQUE_NIGHT_PALM_CROWNS,
  },
};

const CloudTileSvg = React.memo(function CloudTileSvg({
  cloudColor,
  layer,
}: {
  cloudColor: string;
  layer: 'back' | 'front';
}) {
  const uid = useId().replace(/:/g, '');
  const gradId = `qalb-cloud-${layer}-${uid}`;

  return (
    <svg
      viewBox="0 0 1200 220"
      preserveAspectRatio="none"
      className="h-full w-1/2 shrink-0 block"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={gradId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={cloudColor} stopOpacity={layer === 'back' ? 0.56 : 0.68} />
          <stop offset="52%" stopColor={cloudColor} stopOpacity={layer === 'back' ? 0.32 : 0.4} />
          <stop offset="100%" stopColor={cloudColor} stopOpacity="0" />
        </radialGradient>
      </defs>
      {layer === 'back' ? (
        <g fill={`url(#${gradId})`}>
          <ellipse cx="145" cy="76" rx="165" ry="34" />
          <ellipse cx="228" cy="64" rx="112" ry="26" />
          <ellipse cx="525" cy="96" rx="188" ry="36" />
          <ellipse cx="620" cy="82" rx="122" ry="28" />
          <ellipse cx="935" cy="72" rx="168" ry="32" />
          <ellipse cx="1040" cy="84" rx="130" ry="28" />
          <ellipse cx="0" cy="88" rx="128" ry="26" />
          <ellipse cx="1200" cy="88" rx="128" ry="26" />
        </g>
      ) : (
        <g fill={`url(#${gradId})`}>
          <ellipse cx="275" cy="112" rx="158" ry="30" />
          <ellipse cx="362" cy="100" rx="108" ry="24" />
          <ellipse cx="758" cy="126" rx="180" ry="32" />
          <ellipse cx="852" cy="112" rx="114" ry="26" />
          <ellipse cx="1115" cy="104" rx="130" ry="28" />
          <ellipse cx="-85" cy="104" rx="130" ry="28" />
        </g>
      )}
    </svg>
  );
});

const HeroAtmosphereLayer = React.memo(function HeroAtmosphereLayer({
  spec,
  isDarkTheme,
  coverRect,
  sectionSize,
  obstacleRects,
  heroAnimated,
  heroMotionEnabled,
  enableWaterCanvas = true,
  enableShootingStars = false,
  onWaterDiagnostics,
  testId,
}: {
  spec: SceneAtmosphereSpec;
  isDarkTheme: boolean;
  coverRect: CoverBoxRect;
  sectionSize: { width: number; height: number };
  obstacleRects: readonly SkyObstacleRect[];
  heroAnimated: boolean;
  heroMotionEnabled: boolean;
  enableWaterCanvas?: boolean;
  enableShootingStars?: boolean;
  onWaterDiagnostics?: (stats: WaterCanvasDiagnostics) => void;
  testId?: string;
}) {
  const starOpacity = isDarkTheme ? Math.max(spec.starOpacity, 0.5) : spec.starOpacity;
  const assetUrl = resolvePublicAsset(spec.assetPath);
  const activeFilter = isDarkTheme ? spec.darkImgFilter : spec.imgFilter;

  const waterPoolConfig = useMemo<WaterPoolConfig>(
    () => ({
      poolTopRatio: spec.poolTopRatio,
      featherSideMarginRatio: spec.featherSideMarginRatio,
      maskBottomCorners: spec.maskBottomCorners,
      highlightColor: spec.waterReflectionColor,
      highlightOpacity: spec.waterReflectionOpacity,
    }),
    [
      spec.poolTopRatio,
      spec.featherSideMarginRatio,
      spec.maskBottomCorners,
      spec.waterReflectionColor,
      spec.waterReflectionOpacity,
    ]
  );

  return (
    <div
      data-hero-animated={heroAnimated ? 'true' : 'false'}
      data-hero-motion-disabled={!heroMotionEnabled ? 'true' : 'false'}
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
      style={{ background: spec.skyBackdrop }}
    >
      {/* 1. Untouched Official Mosque Hero Base Artwork (Mosque, Side Trees, Bushes & Minarets stay 100% static) */}
      <img
        src={assetUrl}
        alt="Realistic nature-integrated Islamic mosque with palm trees, gardens, and reflective water"
        data-testid={testId}
        referrerPolicy="no-referrer"
        className="pointer-events-none select-none absolute inset-0 h-full w-full object-cover"
        style={{
          objectPosition: spec.objectPosition,
          filter: activeFilter,
        }}
      />

      {/* 1b. Natural Night-Only Shooting Stars (strictly Isha sky, behind palm crowns, clouds & UI) */}
      {enableShootingStars && spec.showShootingStars && (
        <HeroShootingStarsCanvas
          active={heroAnimated}
          enabled={heroMotionEnabled}
          coverRect={coverRect}
          sectionSize={sectionSize}
          obstacleRects={obstacleRects}
          variant="premium-3d"
        />
      )}

      {/* 2. Aligned Image-Space Layers (Strictly ONLY Pool Water + Upper Palm Leaves) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute overflow-hidden"
        style={{
          left: `${coverRect.offsetX}px`,
          top: `${coverRect.offsetY}px`,
          width: `${coverRect.drawW}px`,
          height: `${coverRect.drawH}px`,
        }}
      >
        {/* 2a. Calm Natural Water Ripples Strictly Inside Foreground Pool */}
        {enableWaterCanvas && (
          <HeroWaterReflectionCanvas
            assetUrl={assetUrl}
            coverRect={{
              offsetX: 0,
              offsetY: 0,
              drawW: coverRect.drawW,
              drawH: coverRect.drawH,
            }}
            poolConfig={waterPoolConfig}
            active={heroAnimated}
            enabled={heroMotionEnabled}
            filterCss={activeFilter}
            onDiagnostics={onWaterDiagnostics}
          />
        )}

        {/* 2b. Gentle Breeze Motion on Upper Palm Leaves ONLY (Trunks, Bushes, Side Trees & Mosque stay static) */}
        {heroMotionEnabled &&
          spec.palmCrowns.map((crown) => (
            <img
              key={crown.id}
              src={assetUrl}
              alt=""
              referrerPolicy="no-referrer"
              className={`${crown.className} pointer-events-none select-none absolute inset-0 h-full w-full object-cover`}
              style={{
                objectPosition: spec.objectPosition,
                filter: activeFilter,
                clipPath: crown.clipPath,
                maskImage: crown.maskImage,
                WebkitMaskImage: crown.maskImage,
                transformOrigin: crown.transformOrigin,
              }}
            />
          ))}
      </div>

      {/* 3. Static Atmospheric Sky Scrim & Sunrise/Sunset Horizon Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[56%]"
        style={{ background: spec.skyTopScrim }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: spec.horizonWarmGlow }}
      />

      {/* 4. Seamless Continuous Horizontal Drifting Sky Clouds (No Jump or Direction Reversal) */}
      {spec.cloudOpacity > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[44%] overflow-hidden"
          style={{
            opacity: spec.cloudOpacity,
            maskImage:
              'linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.95) 48%, transparent 100%)',
            WebkitMaskImage:
              'linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.95) 48%, transparent 100%)',
          }}
        >
          <div className="noor-hero-cloud-loop-back absolute inset-y-0 left-0 flex w-[200%]">
            <CloudTileSvg cloudColor={spec.cloudColor} layer="back" />
            <CloudTileSvg cloudColor={spec.cloudColor} layer="back" />
          </div>
          <div className="noor-hero-cloud-loop-front absolute inset-y-0 left-0 flex w-[200%]">
            <CloudTileSvg cloudColor={spec.cloudColor} layer="front" />
            <CloudTileSvg cloudColor={spec.cloudColor} layer="front" />
          </div>
        </div>
      )}

      {/* 5. Static Sun Halo Glow (No Pulsing/Animation) */}
      {spec.sunBloomOpacity > 0 && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute ${spec.sunBloomPositionClass} -translate-x-1/2 h-48 w-72 rounded-full blur-3xl`}
          style={{
            opacity: spec.sunBloomOpacity,
            background: `radial-gradient(circle, ${spec.sunBloomColor} 0%, transparent 72%)`,
          }}
        />
      )}

      {/* 6. Static Lunar Crescent Halo (No Pulsing/Animation) */}
      {spec.moonAuraOpacity > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[11%] left-1/2 -translate-x-1/2 h-36 w-36 rounded-full blur-2xl"
          style={{
            opacity: spec.moonAuraOpacity,
            background:
              'radial-gradient(circle, rgba(254, 243, 199, 0.34) 0%, rgba(125, 211, 252, 0.14) 48%, transparent 72%)',
          }}
        />
      )}

      {/* 7. Static Night / Dawn Stars (No Twinkle Animation) */}
      {starOpacity > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-56"
          style={{
            opacity: starOpacity,
            backgroundImage:
              'radial-gradient(1.4px 1.4px at 12% 20%, #fff 85%, transparent), radial-gradient(1.3px 1.3px at 44% 11%, #e0f2fe 85%, transparent), radial-gradient(1.5px 1.5px at 66% 16%, #fef08a 85%, transparent), radial-gradient(1.2px 1.2px at 26% 12%, #bae6fd 85%, transparent), radial-gradient(1.1px 1.1px at 74% 34%, #fef9c3 85%, transparent), radial-gradient(1.1px 1.1px at 84% 28%, #fff 85%, transparent)',
          }}
        />
      )}
    </div>
  );
});

export function Premium3DHomeDashboard(props: Premium3DHomeDashboardProps) {
  const {
    preferences,
    readingProgress,
    openSurah,
    openNobleQuran,
    openPrintedQuran,
    setActiveTab,
    toggleBookmark,
    toggleTheme,
    toggleAppTheme,
    unreadAnnouncementsCount,
    appConfig,
    isOnline,
    authUser,
    adhanPlayerState,
    quizAttempts,
    profileDisplayName,
    hasCustomProfileName,
    profileAvatarUrl,
    isFeatureEnabled,
    isToolEnabled,
  } = useNoor();
  const { swNeedsRefresh } = usePWAInstall();
  const canSwitchAppTheme = countEnabledThemes(appConfig) >= 2;
  const brandName = appConfig.branding.appName || 'QALB';
  const brandLogoSrc = resolveBrandMediaUrl(appConfig.branding.logoUrl);

  const {
    lang,
    now,
    countdown,
    greetingText,
    displayedPeriod,
    displayedMeta,
    prayerEnv,
    isPreviewMode,
    previewPeriod,
    setPreviewPeriod,
    prayerTimes,
    prayerError,
    prayerLogError,
    refreshPrayerTimes,
    todayKey,
    todayLog,
    completedCount,
    togglePrayerLogged,
    cycleMetrics,
    prayerCardStates,
    timelinePrayers,
    nightAnchors,
    hijriToday,
    hijriDisplay,
    nextPrayerPrimary,
    nextPrayerEnglish,
    nextPrayerArabic,
    locationDisplay,
    isDetectingLocation,
    showLocationNotice,
    locationStatus,
    locationStatusMessage,
    refreshAutoLocation,
    activeAlertsOn,
    dailyVerse,
    dailyHadith,
    dailyDua,
    nextReminder,
    verseBookmarkId,
    verseBookmarked,
    totalTasbihCount,
    aiQuestion,
    setAiQuestion,
    handleQuickAiSubmit,
    openTool,
  } = props;

  const t = getTranslations(lang);
  const isDarkTheme = preferences.theme === 'dark';
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const heroMotionEnabled = preferences.heroAnimationEnabled !== false;
  const heroAnimState = useHeroAnimationState(heroMotionEnabled, heroSectionRef);
  const heroAnimated = heroAnimState.active;
  const effectiveMotionEnabled = heroMotionEnabled && !heroAnimState.prefersReducedMotion;
  const [waterStats, setWaterStats] = useState<WaterCanvasDiagnostics | null>(null);
  const isHeroDebugEnabled = useMemo(() => {
    if (!import.meta.env.DEV || typeof window === 'undefined') return false;
    try {
      const params = new URLSearchParams(window.location.search);
      return (
        params.get('heroDebug') === '1' ||
        window.localStorage.getItem('qalb_hero_debug') === '1'
      );
    } catch {
      return false;
    }
  }, []);

  const hasTopBanners = swNeedsRefresh || adhanPlayerState.status !== 'idle';

  const [heroLayout, setHeroLayout] = useState<{
    coverRect: CoverBoxRect;
    sectionSize: { width: number; height: number };
    obstacleRects: SkyObstacleRect[];
  }>(() => {
    const initialW = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const initialH = 470;
    return {
      coverRect: computeHeroCoverRect(initialW, initialH),
      sectionSize: { width: initialW, height: initialH },
      obstacleRects: [],
    };
  });

  useEffect(() => {
    const el = heroSectionRef.current;
    if (!el) return;

    const updateRect = () => {
      const box = el.getBoundingClientRect();
      const nextCover = computeHeroCoverRect(box.width, box.height);
      const obstacles: SkyObstacleRect[] = [];

      // Detect overlapping fixed top navigation header bar so shooting stars stay strictly below logo/nav
      const headers = document.querySelectorAll('header');
      headers.forEach((hdr) => {
        const hBox = hdr.getBoundingClientRect();
        if (hBox.width > 0 && hBox.height > 0 && hBox.bottom > box.top && hBox.top < box.bottom) {
          obstacles.push({
            left: 0,
            top: Math.max(0, hBox.top - box.top),
            right: box.width,
            bottom: Math.min(box.height, hBox.bottom - box.top + 4),
          });
        }
      });

      const uiNodes = el.querySelectorAll('[data-hero-ui-obstacle="true"]');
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

      setHeroLayout((prev) => {
        const sameCover =
          Math.abs(prev.coverRect.offsetX - nextCover.offsetX) < 0.5 &&
          Math.abs(prev.coverRect.offsetY - nextCover.offsetY) < 0.5 &&
          Math.abs(prev.coverRect.drawW - nextCover.drawW) < 0.5 &&
          Math.abs(prev.coverRect.drawH - nextCover.drawH) < 0.5;
        const sameSize =
          Math.abs(prev.sectionSize.width - box.width) < 0.5 &&
          Math.abs(prev.sectionSize.height - box.height) < 0.5;
        const sameObstacles =
          prev.obstacleRects.length === obstacles.length &&
          prev.obstacleRects.every(
            (o, idx) =>
              Math.abs(o.left - obstacles[idx].left) < 1 &&
              Math.abs(o.top - obstacles[idx].top) < 1 &&
              Math.abs(o.right - obstacles[idx].right) < 1 &&
              Math.abs(o.bottom - obstacles[idx].bottom) < 1
          );
        if (sameCover && sameSize && sameObstacles) {
          return prev;
        }
        return {
          coverRect: nextCover,
          sectionSize: { width: box.width, height: box.height },
          obstacleRects: obstacles,
        };
      });
    };

    updateRect();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateRect);
      return () => window.removeEventListener('resize', updateRect);
    }

    const observer = new ResizeObserver(updateRect);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isPreviewMode, hasTopBanners, prayerError]);

  const preloadUrls = useMemo(
    () => PREMIUM_MOSQUE_ASSET_PATHS.map((assetPath) => resolvePublicAsset(assetPath)),
    []
  );

  const sceneTransition = usePrayerSceneTransition<PrayerEnvironmentPeriod>({
    targetKey: displayedPeriod,
    getAssetUrl: (period) =>
      resolvePublicAsset((SCENE_BY_PERIOD[period] ?? SCENE_BY_PERIOD.fajr).assetPath),
    preloadUrls,
    durationMs: HERO_CROSSFADE_DURATION_MS,
  });

  const baseSpec = SCENE_BY_PERIOD[sceneTransition.baseKey] ?? SCENE_BY_PERIOD.fajr;
  const overlaySpec = sceneTransition.overlayKey
    ? SCENE_BY_PERIOD[sceneTransition.overlayKey]
    : null;
  const hasActiveWindowInStates = Object.values(prayerCardStates).some((s) => s.isActivePeriod);

  const toolsHubEnabled = isFeatureEnabled('tools');

  const rawPrimaryQuickCards = [
    {
      id: 'quran',
      label: t.nav.quran,
      surface:
        'bg-gradient-to-br from-[#FFFDF2]/95 via-[#FEF7DC]/90 to-[#FCEFC2]/90 dark:from-[#1A2D46]/92 dark:to-[#13213A]/95 border-amber-200/85 dark:border-amber-400/25',
      orb: 'from-amber-400 to-orange-500 shadow-amber-500/35',
      icon: QuranIconSvg,
      onClick: () => openNobleQuran(),
    },
    {
      id: 'ai',
      label: t.nav.assistant,
      surface:
        'bg-gradient-to-br from-[#F3F8FF]/95 via-[#E8F2FF]/90 to-[#DFECFF]/90 dark:from-[#15284E]/92 dark:to-[#101F3F]/95 border-sky-200/85 dark:border-sky-400/25',
      orb: 'from-sky-400 to-indigo-600 shadow-sky-500/35',
      icon: AiScholarIconSvg,
      onClick: () => setActiveTab('assistant'),
    },
    {
      id: 'tools',
      label: t.nav.tools,
      surface:
        'bg-gradient-to-br from-[#F0FBFF]/95 via-[#E3F5FE]/90 to-[#D8EEFC]/90 dark:from-[#122D4F]/92 dark:to-[#0C213E]/95 border-cyan-200/85 dark:border-cyan-400/25',
      orb: 'from-cyan-400 to-blue-600 shadow-cyan-500/35',
      icon: SettingsGearIconSvg,
      onClick: () => openTool('overview'),
    },
    {
      id: 'qibla',
      label: t.home.qiblaLabel,
      surface:
        'bg-gradient-to-br from-[#EFFDF6]/95 via-[#E2FAEE]/90 to-[#D7F5E7]/90 dark:from-[#112F46]/92 dark:to-[#0C2338]/95 border-emerald-200/85 dark:border-emerald-400/25',
      orb: 'from-emerald-400 to-teal-600 shadow-emerald-500/35',
      icon: QiblaIconSvg,
      onClick: () => openTool('qibla'),
    },
  ];

  const primaryQuickCards = rawPrimaryQuickCards.filter((card) => {
    if (card.id === 'quran') return isFeatureEnabled('quran');
    if (card.id === 'ai') return isFeatureEnabled('assistant');
    if (card.id === 'tools') return toolsHubEnabled;
    if (card.id === 'qibla') return toolsHubEnabled && isToolEnabled('qibla');
    return true;
  });

  const rawToolboxItems = [
    {
      id: 'printed-pdf',
      label: 'বাংলা কুরআন',
      gradient: 'from-emerald-700 to-teal-900',
      icon: BanglaQuran3dIcon,
      fullBleedIcon: true,
      onClick: () => openPrintedQuran(),
    },
    {
      id: 'tasbih',
      label: t.home.tasbihLabel,
      gradient: 'from-[#0F1B3D] to-[#1E3A7A]',
      icon: TasbihIconSvg,
      onClick: () => openTool('tasbih'),
    },
    {
      id: 'zakat',
      label: t.home.zakatLabel,
      gradient: 'from-lime-400 to-emerald-600',
      icon: ZakatIconSvg,
      onClick: () => openTool('zakat'),
    },
    {
      id: 'dua',
      label: t.home.duaLabel,
      gradient: 'from-sky-400 to-cyan-600',
      icon: DuasIconSvg,
      onClick: () => openTool('dua'),
    },
    {
      id: 'hadith',
      label: t.home.hadithLabel,
      gradient: 'from-amber-400 to-orange-500',
      icon: HadithIconSvg,
      onClick: () => openTool('hadith'),
    },
    {
      id: 'nearby-mosques',
      label: t.home.nearbyMosquesLabel,
      gradient: 'from-[#0B4F4A] via-teal-700 to-emerald-600',
      icon: NearbyMosquesIconSvg,
      onClick: () => openTool('nearby-mosques'),
    },
    {
      id: 'quiz',
      label: 'Learning',
      gradient: 'from-fuchsia-500 to-pink-600',
      icon: LearningIconSvg,
      onClick: () => openTool('quiz'),
    },
    {
      id: 'prayers',
      label: 'Salah',
      gradient: 'from-orange-400 to-amber-500',
      icon: SalahIconSvg,
      onClick: () => openTool('prayer-times'),
    },
  ];

  const sanctuaryToolboxItems = rawToolboxItems.filter((item) => {
    switch (item.id) {
      case 'printed-pdf':
        return isFeatureEnabled('quran') && isFeatureEnabled('printed-quran');
      case 'quiz':
        return toolsHubEnabled && isToolEnabled('quiz') && (isFeatureEnabled('learning') || isFeatureEnabled('quiz'));
      case 'prayers':
        return toolsHubEnabled && isToolEnabled('prayer-times');
      case 'tasbih':
        return toolsHubEnabled && isToolEnabled('tasbih');
      case 'zakat':
        return toolsHubEnabled && isToolEnabled('zakat');
      case 'dua':
        return toolsHubEnabled && isToolEnabled('dua');
      case 'hadith':
        return toolsHubEnabled && isToolEnabled('hadith');
      case 'nearby-mosques':
        return toolsHubEnabled && isToolEnabled('nearby-mosques');
      default:
        return true;
    }
  });

  return (
    <div className="w-full space-y-4 sm:space-y-5">
      {/* =====================================================================
          1. FULL-BACKGROUND NATURE-INTEGRATED MOSQUE HERO ENVIRONMENT
         ===================================================================== */}
      <section
        ref={heroSectionRef}
        aria-label={`QALB Premium 3D Prayer Hero (${displayedMeta.labelEnglish}${
          isPreviewMode ? ' · Preview Mode' : ''
        })`}
        data-hero-period={sceneTransition.baseKey}
        data-hero-target={displayedPeriod}
        data-hero-transitioning={sceneTransition.isTransitioning ? 'true' : 'false'}
        data-hero-animated={heroAnimated ? 'true' : 'false'}
        className={`relative w-full overflow-hidden ${
          hasTopBanners
            ? 'pt-4 sm:pt-5'
            : 'pt-[calc(12px+env(safe-area-inset-top,0px))] lg:pt-5'
        } pb-3 sm:pb-4`}
        style={{ background: baseSpec.skyBackdrop, contain: 'layout paint' }}
      >
        {/* LAYER 1: Active Base Prayer Environment (stays at full opacity underneath) */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1]">
          <HeroAtmosphereLayer
            spec={baseSpec}
            isDarkTheme={isDarkTheme}
            coverRect={heroLayout.coverRect}
            sectionSize={heroLayout.sectionSize}
            obstacleRects={heroLayout.obstacleRects}
            heroAnimated={heroAnimated}
            heroMotionEnabled={effectiveMotionEnabled}
            enableWaterCanvas
            enableShootingStars={displayedPeriod === 'isha' && sceneTransition.baseKey === 'isha'}
            onWaterDiagnostics={isHeroDebugEnabled ? setWaterStats : undefined}
            testId="premium-mosque-hero-img"
          />
        </div>

        {/* LAYER 2: Preloaded Incoming Prayer Environment (GPU opacity crossfade 0 -> 1) */}
        {sceneTransition.overlayKey && overlaySpec && (
          <div
            key={`overlay-${sceneTransition.activeFadeSeq}`}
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
            <HeroAtmosphereLayer
              spec={overlaySpec}
              isDarkTheme={isDarkTheme}
              coverRect={heroLayout.coverRect}
              sectionSize={heroLayout.sectionSize}
              obstacleRects={heroLayout.obstacleRects}
              heroAnimated={heroAnimated}
              heroMotionEnabled={effectiveMotionEnabled}
              enableWaterCanvas={false}
              enableShootingStars={sceneTransition.overlayKey === 'isha'}
              testId="premium-mosque-hero-img-incoming"
            />
          </div>
        )}

        {/* Dark-mode atmospheric depth veil (pinned above crossfading layers) */}
        {isDarkTheme && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[3] bg-gradient-to-b from-[#041028]/30 via-transparent to-[#050E21]/45"
          />
        )}

        {/* Seamless Bottom Dissolve into App Canvas (exact original dissolve height) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-[4] h-28 sm:h-32 bg-gradient-to-b from-transparent via-[#E8F4FD]/68 to-[#E8F4FD] dark:via-[#050E21]/78 dark:to-[#050E21]"
        />

        {/* Foreground Content Centered Over Panoramic Landscape */}
        <div className="relative z-20 mx-auto max-w-5xl px-3.5 sm:px-6">
          {prayerError && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-300/80 bg-rose-950/80 px-3 py-2 text-xs text-rose-100 backdrop-blur-md">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{prayerError}</span>
              </span>
              <button
                type="button"
                onClick={() => void refreshPrayerTimes()}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-500/35 px-2.5 py-1 font-semibold hover:bg-rose-500/50 cursor-pointer whitespace-nowrap"
              >
                <RotateCw className="h-3 w-3" />
                {t.assistant.retryLast}
              </button>
            </div>
          )}

          {/* Top Action Row: Preview Mode Indicator / Return to Live OR Compact Live Controls */}
          {isPreviewMode ? (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <span
                data-hero-ui-obstacle="true"
                className="inline-flex items-center gap-2 rounded-full bg-white/88 dark:bg-[#0B2349]/85 backdrop-blur-md border border-white/95 dark:border-cyan-300/35 px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-[#0C1E38] dark:text-cyan-100 shadow-[0_6px_18px_-6px_rgba(12,68,128,0.28)]"
              >
                <span className="h-4 w-4 rounded-full bg-gradient-to-br from-sky-400 to-blue-600 text-white inline-flex items-center justify-center shrink-0">
                  <Play className="h-2.5 w-2.5 fill-current ml-0.5" />
                </span>
                <span className="truncate">
                  Preview Mode · {getPeriodLocalizedLabel(displayedMeta, lang)}
                </span>
              </span>

              <button
                type="button"
                data-hero-ui-obstacle="true"
                onClick={() => setPreviewPeriod(null)}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#0C3764] via-[#0B5A91] to-[#087CA7] text-white border border-cyan-300/70 px-3.5 py-1.5 text-[11px] sm:text-xs font-bold shadow-[0_0_22px_rgba(34,211,238,0.52)] hover:brightness-110 cursor-pointer whitespace-nowrap"
              >
                <RotateCw className="h-3.5 w-3.5 text-cyan-300" />
                <span>Return to Live</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                data-hero-ui-obstacle="true"
                data-testid="home-profile-chip"
                onClick={() => setActiveTab('profile')}
                aria-label={`${brandName} · ${t.nav.profile}`}
                title={profileDisplayName}
                className="flex items-center gap-2.5 min-w-0 flex-1 text-start group cursor-pointer"
              >
                <span className="h-9 w-9 rounded-xl bg-[#FDFBF7]/95 border border-[#D9B664]/50 p-0.5 flex items-center justify-center overflow-hidden shadow-sm shrink-0 transition-transform group-hover:scale-[1.04]">
                  <img
                    src={brandLogoSrc}
                    alt={brandName}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      if (e.currentTarget.dataset.fallbackApplied) return;
                      e.currentTarget.dataset.fallbackApplied = '1';
                      e.currentTarget.src = resolvePublicAsset('qalb-logo.jpg');
                    }}
                    className="h-full w-full object-cover rounded-[9px]"
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-display text-[17px] font-bold tracking-[0.03em] leading-tight text-white drop-shadow-[0_1px_6px_rgba(6,28,68,0.5)] whitespace-nowrap">
                      {brandName}
                    </span>
                    {(profileAvatarUrl || hasCustomProfileName || authUser) && (
                      <UserAvatar
                        size="xs"
                        src={profileAvatarUrl}
                        name={profileDisplayName}
                        showInitials={hasCustomProfileName}
                        className="ring-1 ring-white/70 shrink-0"
                      />
                    )}
                  </div>
                  <p className="text-[11px] font-medium text-white/88 truncate leading-tight mt-0.5 drop-shadow-[0_1px_4px_rgba(6,28,68,0.45)]">
                    {hasCustomProfileName || authUser
                      ? `${greetingText} · ${profileDisplayName.split(' ')[0]}`
                      : greetingText}
                  </p>
                </div>
              </button>

              <div data-hero-ui-obstacle="true" className="flex items-center gap-0.5 shrink-0">
                {canSwitchAppTheme && (
                  <button
                    type="button"
                    onClick={toggleAppTheme}
                    data-testid="home-app-theme-toggle"
                    aria-label="Switch app theme"
                    title="Switch app theme (Classic / 3D Glass)"
                    className="h-9 w-9 rounded-full text-white/90 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Layers className="h-[18px] w-[18px]" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={
                    preferences.theme === 'dark' ? t.profile.lightMode : t.profile.darkMode
                  }
                  title={
                    preferences.theme === 'dark' ? t.profile.lightMode : t.profile.darkMode
                  }
                  className="h-9 w-9 rounded-full text-amber-100 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
                >
                  {preferences.theme === 'dark' ? (
                    <Sun className="h-[18px] w-[18px]" />
                  ) : (
                    <Moon className="h-[18px] w-[18px]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => openTool('prayer-times')}
                  aria-label="Prayer alerts and Adhan notifications"
                  title="Prayer alerts & Adhan settings"
                  className="relative h-9 w-9 rounded-full text-white/90 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
                >
                  {activeAlertsOn ? (
                    <Bell className="h-[18px] w-[18px] text-amber-200" />
                  ) : (
                    <BellOff className="h-[18px] w-[18px]" />
                  )}
                  {activeAlertsOn && (
                    <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-emerald-400" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  aria-label={t.nav.openSettings}
                  title={t.nav.openSettings}
                  data-testid="home-settings-btn"
                  className="relative h-9 w-9 rounded-full text-white/90 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Settings className="h-[18px] w-[18px]" />
                  {unreadAnnouncementsCount > 0 && (
                    <span
                      aria-label={`${unreadAnnouncementsCount} unread updates`}
                      className="absolute top-0.5 right-0.5 h-4 min-w-[16px] rounded-full bg-emerald-500 px-1 text-[9px] font-bold text-white flex items-center justify-center tabular-nums"
                    >
                      {unreadAnnouncementsCount}
                    </span>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Countdown + Location Overlay + Right Translucent Progress Ring */}
          <div className="mt-3 sm:mt-4 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <div
                data-hero-ui-obstacle="true"
                className="inline-flex items-baseline gap-1.5 sm:gap-2 flex-wrap justify-center sm:justify-start"
              >
                <span className="text-sm sm:text-base font-bold text-white drop-shadow-[0_2px_8px_rgba(6,28,68,0.58)]">
                  {nextPrayerPrimary}
                </span>
                <span className="text-xs sm:text-sm font-medium text-white/95 drop-shadow-[0_1px_6px_rgba(6,28,68,0.5)]">
                  · {t.home.nextPrayer}
                </span>
                {nextPrayerArabic && lang !== 'ar' && (
                  <span className="font-arabic text-base sm:text-lg leading-none text-amber-200 drop-shadow-[0_2px_6px_rgba(8,24,58,0.65)]">
                    {nextPrayerArabic}
                  </span>
                )}
              </div>

              <h1
                data-hero-ui-obstacle="true"
                className="font-mono-num w-fit mx-auto sm:mx-0 mt-0.5 text-[36px] sm:text-[48px] font-bold tracking-tight leading-none text-white drop-shadow-[0_3px_14px_rgba(6,28,68,0.55)]"
              >
                {countdown}
              </h1>

              {/* Compact Dark Navy Translucent GPS Location Pill */}
              <div className="mt-2.5 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <div
                  data-hero-ui-obstacle="true"
                  className="inline-flex items-center gap-1 rounded-full bg-[#092047]/84 border border-cyan-300/40 pl-3 pr-1 py-1 text-white shadow-[0_8px_22px_-8px_rgba(6,24,60,0.62)] max-w-full backdrop-blur-md"
                >
                  <button
                    type="button"
                    onClick={() => openTool('prayer-times')}
                    title={locationDisplay}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold hover:text-cyan-200 transition-colors cursor-pointer min-w-0 max-w-[185px] sm:max-w-[260px]"
                  >
                    <MapPin className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
                    <span className="truncate">{locationDisplay}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void refreshAutoLocation({ userInitiated: true })}
                    disabled={isDetectingLocation}
                    aria-label="Refresh GPS location"
                    title={isDetectingLocation ? 'Detecting location...' : 'Detect GPS location'}
                    className="h-6 w-6 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 hover:brightness-110 text-white inline-flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-60 shadow-sm transition-all"
                  >
                    <RotateCw className={`h-3 w-3 ${isDetectingLocation ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                {!isPreviewMode && (
                  <span
                    data-hero-ui-obstacle="true"
                    className="rounded-full bg-[#092047]/42 border border-white/25 px-2.5 py-0.5 text-[11px] font-semibold text-white/95 backdrop-blur-sm"
                  >
                    {getPeriodLocalizedLabel(prayerEnv, lang)}
                  </span>
                )}
              </div>
            </div>

            {/* Right Translucent Circular Progress Medallion */}
            <div
              data-hero-ui-obstacle="true"
              className="rounded-full p-1 bg-white/32 dark:bg-[#091D42]/45 backdrop-blur-md shadow-[0_12px_30px_-8px_rgba(8,36,80,0.38)] border border-white/65 dark:border-cyan-300/25 shrink-0"
            >
              <PrayerCircularRing
                progressPercent={cycleMetrics.elapsedPercent}
                remainingPercent={cycleMetrics.remainingPercent}
                nextPrayerName={nextPrayerEnglish}
                heroTone={displayedMeta.isDarkSky || isDarkTheme ? 'dark' : 'light'}
                variant="premium-sky"
              />
            </div>
          </div>

          {/* Open Scenic Mosque, Palm Trees & Reflective Water Breathing Window (Exact original dimensions) */}
          <div aria-hidden="true" className="h-[118px] sm:h-[172px] lg:h-[212px]" />

          {/* Frosted Glass 6-Prayer Schedule Dock (Restored inside Hero in exact original position) */}
          <div
            data-hero-ui-obstacle="true"
            aria-label={t.home.salahTimetable}
            className="noor-p3d-prayer-dock rounded-[26px] p-2.5 sm:p-3.5 space-y-2.5"
          >
            {/* 6 Glossy Circular Prayer Orbs */}
            <div className="grid grid-cols-6 gap-1 sm:gap-2 items-stretch">
              {timelinePrayers.map((p) => {
                const slotKey = p.key as PrayerEnvironmentPeriod;
                const cardState = prayerCardStates[slotKey];
                const isDone = cardState?.isLoggedCompleted ?? false;
                const isActivePeriod = cardState?.isActivePeriod ?? false;
                const isNextPrayer = cardState?.isNextPrayer ?? false;
                const isSelectedPreview = previewPeriod === slotKey;

                const label =
                  lang === 'bn'
                    ? p.nameBengali
                    : lang === 'ar'
                      ? p.nameArabic
                      : p.name;
                const compactTime = p.formattedTime.replace(/\s?(AM|PM)$/i, '');

                const isHighlighted =
                  isSelectedPreview ||
                  (!previewPeriod &&
                    (isActivePeriod || (isNextPrayer && !hasActiveWindowInStates)));

                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() =>
                      setPreviewPeriod((prev) => (prev === slotKey ? null : slotKey))
                    }
                    aria-pressed={isSelectedPreview}
                    aria-current={isActivePeriod ? 'time' : undefined}
                    aria-label={`${label} at ${p.formattedTime}${
                      isActivePeriod ? ' (Active)' : isNextPrayer ? ' (Next)' : ''
                    }`}
                    className={`relative min-w-0 rounded-[20px] px-0.5 sm:px-1.5 py-1.5 sm:py-2 flex flex-col items-center justify-between gap-1 text-center transition-all duration-150 cursor-pointer select-none active:scale-95 ${
                      isHighlighted
                        ? 'bg-gradient-to-b from-[#22D3EE] via-[#06B6D4] to-[#0284C7] text-white border border-cyan-100/85 shadow-[0_12px_26px_-6px_rgba(14,165,233,0.78),0_0_18px_rgba(34,211,238,0.45),inset_0_1.5px_0_rgba(255,255,255,0.65)] ring-2 ring-cyan-200/75 -translate-y-0.5'
                        : 'hover:bg-white/65 dark:hover:bg-sky-400/10 rounded-[20px]'
                    }`}
                  >
                    {isDone && (
                      <Check
                        aria-hidden="true"
                        className={`absolute top-1 right-1 h-2.5 w-2.5 stroke-[3] ${
                          isHighlighted ? 'text-emerald-100' : 'text-emerald-500'
                        }`}
                      />
                    )}
                    <PremiumPrayerIconOrb
                      period={slotKey}
                      highlighted={isHighlighted}
                      sizeClass="h-10 w-10 sm:h-12 sm:w-12"
                    />
                    <span
                      className={`text-[10px] sm:text-xs font-bold tracking-[-0.02em] leading-tight truncate max-w-full ${
                        isHighlighted ? 'text-white' : 'text-[#0C1E38] dark:text-sky-100'
                      }`}
                    >
                      {label}
                    </span>
                    <span
                      className={`font-mono-num text-[10px] sm:text-xs font-bold tracking-tight leading-none ${
                        isHighlighted ? 'text-cyan-50' : 'text-[#335070] dark:text-sky-200'
                      }`}
                    >
                      {compactTime}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Clean Night Anchors Bar: Last 1/3 night | Midnight */}
            <div className="rounded-2xl bg-white/75 dark:bg-[#0D2148]/88 border border-white/95 dark:border-sky-400/25 px-2.5 py-2 flex items-center justify-between gap-2 shadow-[0_4px_14px_-6px_rgba(14,116,184,0.22),inset_0_1px_0_rgba(255,255,255,0.95)]">
              <div className="flex-1 min-w-0 flex items-center justify-center gap-1.5 text-[11px] sm:text-xs">
                <CalendarDays className="h-3.5 w-3.5 text-sky-600 dark:text-cyan-300 shrink-0" />
                <span className="font-semibold text-[#0C1E38] dark:text-sky-100 truncate">
                  Last 1/3 night:
                </span>
                <span className="font-mono-num font-bold text-[#0284C7] dark:text-cyan-300 shrink-0">
                  {nightAnchors.lastThird}
                </span>
              </div>

              <span
                aria-hidden="true"
                className="h-4 w-px bg-sky-300/60 dark:bg-sky-400/25 shrink-0"
              />

              <div className="flex-1 min-w-0 flex items-center justify-center gap-1.5 text-[11px] sm:text-xs">
                <Moon className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300 shrink-0" />
                <span className="font-semibold text-[#0C1E38] dark:text-sky-100 truncate">
                  Midnight:
                </span>
                <span className="font-mono-num font-bold text-indigo-600 dark:text-indigo-300 shrink-0">
                  {nightAnchors.midnight}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {import.meta.env.DEV && (
        <HeroDiagnosticsOverlay
          themeLabel="premium-3d"
          animState={heroAnimState}
          waterStats={waterStats}
        />
      )}

      {/* =====================================================================
          2. BELOW-HERO CONTENT CONTAINER (IMAGE 2 FLOW + FULL SANCTUARY TOOLS)
         ===================================================================== */}
      <div className="mx-auto max-w-5xl px-3.5 sm:px-6 space-y-4">
        {showLocationNotice && (
          <div
            role="status"
            className={`rounded-2xl border px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 backdrop-blur-md ${
              isDetectingLocation || locationStatus === 'permission_prompt'
                ? 'border-sky-300/70 dark:border-sky-400/30 bg-sky-50/90 dark:bg-[#0D2142] text-sky-900 dark:text-sky-100'
                : 'border-amber-300/80 dark:border-amber-400/35 bg-amber-50/90 dark:bg-amber-950/35 text-amber-900 dark:text-amber-100'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 min-w-0 flex-1">
              {isDetectingLocation ? (
                <RotateCw className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-300 animate-spin" />
              ) : (
                <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-300" />
              )}
              <span className="leading-snug">
                {locationStatusMessage ?? 'Location may be outdated — tap Retry GPS or choose a city.'}
              </span>
            </span>
            {!isDetectingLocation && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void refreshAutoLocation({ userInitiated: true })}
                  className="rounded-lg bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-600 cursor-pointer whitespace-nowrap"
                >
                  {locationStatus === 'permission_prompt' ? 'Enable GPS' : 'Retry GPS'}
                </button>
                <button
                  type="button"
                  onClick={() => openTool('prayer-times')}
                  className="rounded-lg border border-sky-300 dark:border-sky-400/30 bg-white dark:bg-[#0A1830] px-2.5 py-1 text-[11px] font-medium text-[#0C1E38] dark:text-sky-100 cursor-pointer whitespace-nowrap"
                >
                  Manual City
                </button>
              </div>
            )}
          </div>
        )}

        {/* 2. QUICK ACCESS SHORTCUTS (QURAN | AI SCHOLAR | TOOLS | QIBLA) */}
        {primaryQuickCards.length > 0 && (
          <div
            className={`grid gap-2 sm:gap-3 ${
              primaryQuickCards.length === 1
                ? 'grid-cols-1'
                : primaryQuickCards.length === 2
                  ? 'grid-cols-2'
                  : primaryQuickCards.length === 3
                    ? 'grid-cols-3'
                    : 'grid-cols-4'
            }`}
          >
            {primaryQuickCards.map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={tile.onClick}
                  className={`noor-p3d-glass-tile ${tile.surface} group rounded-[20px] p-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-2 text-center hover:-translate-y-0.5 active:scale-95 transition-all cursor-pointer`}
                >
                  <span
                    className={`h-11 w-11 sm:h-12 sm:w-12 rounded-2xl bg-gradient-to-br ${tile.orb} flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform`}
                  >
                    <Icon className="h-7 w-7 sm:h-8 sm:w-8" />
                  </span>
                  <span className="inline-flex items-center justify-center gap-0.5 text-[11px] sm:text-xs font-bold text-[#0C1E38] dark:text-sky-50 truncate max-w-full">
                    <span className="truncate">{tile.label}</span>
                    <ChevronRight className="h-3 w-3 text-sky-500/80 shrink-0 rtl:rotate-180" />
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* 3. COMPACT SANCTUARY MODULES ICON GRID (NO SECTION TITLE OR PARENT CONTAINER) */}
        {sanctuaryToolboxItems.length > 0 && (
          <nav
            aria-label={t.home.dailyTools}
            className="grid grid-cols-4 sm:grid-cols-8 gap-x-2 gap-y-3 py-1"
          >
            {sanctuaryToolboxItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className="group flex flex-col items-center gap-1.5 rounded-xl py-1 px-0.5 text-center transition-transform hover:-translate-y-0.5 active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <span
                    className={`h-11 w-11 sm:h-12 sm:w-12 rounded-full bg-gradient-to-br ${item.gradient} flex items-center justify-center shadow-md group-hover:scale-105 transition-transform ${
                      item.fullBleedIcon ? 'overflow-hidden ring-1 ring-[#D9B664]/45' : ''
                    }`}
                  >
                    <Icon className={item.fullBleedIcon ? 'h-full w-full' : 'h-6 w-6 sm:h-7 sm:w-7'} />
                  </span>
                  <span className="text-[11px] font-medium text-[#0C1E38] dark:text-sky-100 leading-tight line-clamp-1 max-w-full">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        )}

        {/* 4. SALAT TRACKING — PREMIUM TACTILE 3D PRESS-DOWN BUTTONS */}
        <section
          aria-label="Daily Salah tracker"
          className="noor-card px-3.5 py-3 sm:px-4 sm:py-3.5 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="h-6 w-6 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-sm shrink-0">
                <Star className="h-3 w-3 fill-current" />
              </span>
              <span className="text-xs sm:text-[13px] font-bold text-[#0C1E38] dark:text-sky-50 truncate">
                {lang === 'bn'
                  ? 'দৈনিক সালাত ট্র্যাকিং'
                  : lang === 'ar'
                    ? 'متابعة الصلوات اليومية'
                    : 'Salat Tracking'}
              </span>
              <span className="font-mono-num text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 dark:bg-emerald-400/15 border border-emerald-500/20 rounded-full px-2 py-0.5 shrink-0">
                {completedCount}/5
              </span>
            </div>

            <button
              type="button"
              onClick={() => openTool('prayer-times')}
              className="text-[11px] sm:text-xs font-semibold text-sky-700 dark:text-cyan-200 hover:underline cursor-pointer shrink-0 whitespace-nowrap"
            >
              {prayerTimes?.method ?? preferences.calculationMethod} →
            </button>
          </div>

          <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
            {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as ObligatoryPrayerKey[]).map((key) => {
              const isDone = Boolean(todayLog[key]);
              const isActiveWindow = prayerCardStates[key]?.isActivePeriod ?? false;
              const match = timelinePrayers.find((p) => p.key === key);
              const label = match
                ? lang === 'bn'
                  ? match.nameBengali
                  : lang === 'ar'
                    ? match.nameArabic
                    : match.name
                : key.charAt(0).toUpperCase() + key.slice(1);

              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={isDone}
                  aria-label={`${isDone ? 'Unmark' : 'Mark'} ${label} prayer completed`}
                  onClick={() => void togglePrayerLogged(todayKey, key)}
                  className={`group relative min-w-0 min-h-[54px] sm:min-h-[58px] rounded-2xl px-1 py-2 flex flex-col items-center justify-center gap-1 text-center cursor-pointer select-none transition-all duration-100 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    isDone
                      ? 'bg-gradient-to-b from-emerald-400 via-emerald-500 to-teal-600 text-white border border-emerald-300/80 border-b-[2px] border-b-emerald-900/75 translate-y-[2px] shadow-[inset_0_2px_4px_rgba(6,78,59,0.28),0_2px_6px_-2px_rgba(16,185,129,0.45)] active:translate-y-[3px] active:border-b-[1px] active:shadow-[inset_0_3px_6px_rgba(6,78,59,0.38)]'
                      : `bg-gradient-to-b from-white via-[#F6FAFF] to-[#E5EFFB] dark:from-[#17305A] dark:via-[#112548] dark:to-[#0C1B36] text-[#0C1E38] dark:text-sky-100 border border-b-[4px] ${
                          isActiveWindow
                            ? 'border-sky-400 border-b-sky-600 dark:border-cyan-300/75 dark:border-b-cyan-600 ring-1 ring-sky-400/35'
                            : 'border-sky-200/90 border-b-sky-300/90 dark:border-sky-400/25 dark:border-b-[#050C1B]'
                        } shadow-[inset_0_1.5px_0_rgba(255,255,255,0.95),0_4px_10px_-4px_rgba(15,35,71,0.22)] hover:-translate-y-0.5 hover:border-sky-300 dark:hover:border-sky-300/45 active:translate-y-[3px] active:border-b-[1px] active:shadow-[inset_0_2px_5px_rgba(15,35,71,0.2)]`
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-5 w-5 rounded-full flex items-center justify-center transition-all ${
                      isDone
                        ? 'bg-white/25 text-white shadow-inner'
                        : isActiveWindow
                          ? 'bg-sky-500/15 text-sky-600 dark:text-cyan-300 border border-sky-400/50'
                          : 'bg-sky-100/80 dark:bg-sky-900/50 border border-sky-200/80 dark:border-sky-400/20 text-transparent'
                    }`}
                  >
                    <Check
                      className={`h-3 w-3 stroke-[3] transition-transform duration-150 ${
                        isDone ? 'scale-100 opacity-100' : 'scale-75 opacity-0'
                      }`}
                    />
                  </span>
                  <span
                    className={`text-[10.5px] sm:text-xs font-bold leading-none truncate max-w-full ${
                      isDone ? 'text-white' : 'text-[#0C1E38] dark:text-sky-50'
                    }`}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </div>

          {prayerLogError && (
            <p className="w-full text-xs text-rose-600 dark:text-rose-300">{prayerLogError}</p>
          )}
        </section>

        {/* 4.5 COMPACT THEME-ADAPTIVE RAMADAN COUNTDOWN CARD */}
        <RamadanHomeCountdownCard
          now={now}
          lang={lang}
          onExplore={() => openTool('ramadan')}
        />

        {/* 5. HIJRI CALENDAR BANNER */}
        <button
          type="button"
          onClick={() => openTool('calendar')}
          className="noor-p3d-hijri-banner relative w-full rounded-[22px] p-3.5 sm:p-4 text-left text-white overflow-hidden flex items-center justify-between gap-3 cursor-pointer hover:brightness-105 active:scale-[0.99] transition-all"
        >
          {/* Right Luminous Islamic Mandala Filigree */}
          <svg
            aria-hidden="true"
            viewBox="0 0 160 160"
            className="pointer-events-none absolute ltr:-right-2 rtl:-left-2 top-1/2 -translate-y-1/2 h-36 w-36 text-emerald-200/40"
            fill="none"
          >
            <circle cx="80" cy="80" r="68" stroke="currentColor" strokeWidth="1.2" />
            <circle cx="80" cy="80" r="50" stroke="currentColor" strokeWidth="1" strokeDasharray="3 4" />
            {Array.from({ length: 12 }).map((_, i) => (
              <path
                key={i}
                transform={`rotate(${i * 30} 80 80)`}
                d="M80 12 L90 46 L80 62 L70 46 Z"
                stroke="currentColor"
                strokeWidth="1"
              />
            ))}
          </svg>

          <div className="relative z-10 flex items-center gap-3.5 min-w-0">
            <div className="h-[64px] min-w-[104px] sm:min-w-[116px] rounded-2xl bg-white/14 backdrop-blur-md border border-white/25 px-3 flex flex-col items-center justify-center text-center shadow-inner shrink-0">
              <span className="font-mono-num text-2xl font-bold leading-none">
                {hijriToday.day}
              </span>
              <span className="text-[11px] font-medium text-emerald-50/95 truncate max-w-[104px] mt-1">
                {hijriToday.monthName}
              </span>
            </div>

            <div className="min-w-0 space-y-1">
              <p className="text-sm sm:text-base font-bold text-white truncate">
                {prayerTimes?.locationDateFormatted ?? now.toDateString()}
              </p>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-100">
                <span>Hijri &amp; Moon</span>
                <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
              </p>
            </div>
          </div>
        </button>

        {/* 6. RESUME QURAN BANNER WITH LUSH FOLIAGE QURAN ARTWORK */}
        {isFeatureEnabled('quran') && (
          <div className="noor-p3d-quran-banner relative w-full rounded-[22px] text-white overflow-hidden flex items-center justify-between gap-2 sm:gap-3 min-h-[90px] pr-3 sm:pr-4">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1">
              <div className="relative h-[90px] w-[112px] sm:w-[138px] shrink-0 overflow-hidden">
                <img
                  src={resolvePublicAsset('assets/themes/noor-premium-quran-book.webp')}
                  alt=""
                  className="h-full w-full object-cover object-center scale-105 [mask-image:linear-gradient(to_right,black_62%,transparent_100%)]"
                />
              </div>
              <div className="min-w-0 py-2">
                <p className="text-xs font-bold tracking-wide text-cyan-100">
                  {t.home.continueQuran}
                </p>
                <h3 className="font-display text-base sm:text-lg font-bold text-white truncate">
                  {readingProgress.surahNameEnglish}
                </h3>
                <p className="font-mono-num text-[11px] text-sky-100/90 truncate">
                  Ayah {readingProgress.ayahNumber} · Surah {readingProgress.surahNumber}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openSurah(readingProgress.surahNumber)}
              className="min-h-[40px] rounded-full bg-white hover:bg-cyan-50 text-[#09274D] px-4 py-2 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-[0_8px_20px_-6px_rgba(4,20,48,0.6),inset_0_-2px_0_rgba(14,165,233,0.2)] cursor-pointer shrink-0 transition-all active:scale-95"
            >
              <Play className="h-3.5 w-3.5 fill-sky-500 text-sky-500" />
              <span>Resume</span>
            </button>
          </div>
        )}

        {/* QUICK AI SCHOLAR */}
        {isFeatureEnabled('assistant') && (
          <section className="noor-card p-4 sm:p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-blue-500 via-cyan-500 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-sky-500/30 shrink-0">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#0C1E38] dark:text-white">
                    {t.home.askAiTitle}
                  </h3>
                  <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                    {t.assistant.subtitle}
                  </p>
                </div>
              </div>
              {!isOnline && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-300 shrink-0">
                  <WifiOff className="h-3.5 w-3.5" />
                  {t.status.offline}
                </span>
              )}
            </div>

            <form onSubmit={handleQuickAiSubmit} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
                placeholder={t.home.askAiPlaceholder}
                aria-label={t.home.askAiTitle}
                className="flex-1 min-h-[44px] rounded-xl border border-sky-200/90 dark:border-sky-400/25 bg-white/80 dark:bg-[#09152B] px-3.5 py-2 text-sm text-[#0C1E38] dark:text-white placeholder:text-[#6B85A3] focus:outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                disabled={!aiQuestion.trim()}
                className="noor-btn-3d inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Send className="h-4 w-4" />
                <span>{t.home.askAiButton}</span>
              </button>
            </form>
          </section>
        )}

        {/* DAILY SPIRITUAL REFLECTIONS GRID */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <article className="noor-card p-4 sm:p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                  {t.home.quranReflection}
                </p>
                <p className="text-xs text-[#496584] dark:text-[#98B4D4] mt-0.5">
                  {dailyVerse.reference}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openSurah(dailyVerse.surahNumber)}
                  className="min-h-[38px] px-2 text-xs font-semibold text-sky-600 dark:text-cyan-300 hover:underline cursor-pointer whitespace-nowrap"
                >
                  {t.home.openQuran} →
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void toggleBookmark({
                      id: verseBookmarkId,
                      type: 'ayah',
                      title: dailyVerse.reference,
                      subtitle: 'Daily Quran Reflection',
                      arabic: dailyVerse.arabic,
                      translation: lang === 'bn' ? dailyVerse.bengali : dailyVerse.english,
                      reference: dailyVerse.reference,
                      createdAt: new Date().toISOString(),
                    })
                  }
                  aria-label="Bookmark daily verse"
                  className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                    verseBookmarked
                      ? 'border-sky-400 bg-sky-500/15 text-sky-600 dark:text-cyan-300'
                      : 'border-sky-200 dark:border-sky-400/20 text-[#496584] dark:text-[#98B4D4] hover:border-sky-400'
                  }`}
                >
                  <Bookmark className={`h-4 w-4 ${verseBookmarked ? 'fill-current' : ''}`} />
                </button>
              </div>
            </div>
            <p className="font-arabic text-xl sm:text-2xl text-right text-[#0C1E38] dark:text-white">
              {dailyVerse.arabic}
            </p>
            <p
              className={`text-sm leading-relaxed text-[#334E6D] dark:text-[#B9CEE6] ${
                lang === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {lang === 'bn' ? dailyVerse.bengali : dailyVerse.english}
            </p>
          </article>

          <article className="noor-card p-4 sm:p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-amber-600 dark:text-amber-300">
                  {t.home.hadithReflection}
                </p>
                <p className="text-xs text-[#496584] dark:text-[#98B4D4] mt-0.5 truncate">
                  {dailyHadith.collection} · {dailyHadith.hadithNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openTool('hadith')}
                className="min-h-[38px] text-xs font-semibold text-sky-600 dark:text-cyan-300 hover:underline cursor-pointer shrink-0 whitespace-nowrap"
              >
                {t.home.hadithLabel} →
              </button>
            </div>
            <p className="font-arabic text-lg sm:text-xl text-right text-[#0C1E38] dark:text-white line-clamp-3">
              {dailyHadith.arabic}
            </p>
            <p
              className={`text-sm leading-relaxed text-[#334E6D] dark:text-[#B9CEE6] ${
                lang === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {lang === 'bn' ? dailyHadith.bengali : dailyHadith.english}
            </p>
          </article>

          <article className="noor-card p-4 sm:p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-cyan-700 dark:text-cyan-300">
                  Daily Authentic Dua · {dailyDua.category}
                </p>
                <p className="text-xs text-[#496584] dark:text-[#98B4D4] mt-0.5 truncate">
                  {lang === 'bn'
                    ? dailyDua.titleBengali
                    : lang === 'ar'
                      ? dailyDua.titleArabic
                      : dailyDua.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openTool('dua')}
                className="min-h-[38px] text-xs font-semibold text-sky-600 dark:text-cyan-300 hover:underline cursor-pointer shrink-0 whitespace-nowrap"
              >
                {t.home.duaLabel} →
              </button>
            </div>
            <p className="font-arabic text-lg sm:text-xl text-right text-[#0C1E38] dark:text-white line-clamp-3">
              {dailyDua.arabic}
            </p>
            <p
              className={`text-sm leading-relaxed text-[#334E6D] dark:text-[#B9CEE6] ${
                lang === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {lang === 'bn' ? dailyDua.bengali : dailyDua.english}
            </p>
          </article>

          <article className="noor-card p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">
                  Islamic Reminder &amp; Hijri Milestone
                </p>
                <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-white mt-1">
                  {lang === 'bn'
                    ? nextReminder.titleBengali
                    : lang === 'ar'
                      ? nextReminder.titleArabic
                      : nextReminder.title}
                </h3>
                <p className="text-xs text-[#496584] dark:text-[#98B4D4] mt-0.5">
                  {nextReminder.hijriLabel} · {nextReminder.category}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openTool('calendar')}
                className="min-h-[38px] text-xs font-semibold text-sky-600 dark:text-cyan-300 hover:underline cursor-pointer shrink-0 whitespace-nowrap"
              >
                {t.home.calendarLabel} →
              </button>
            </div>
            <p className="text-sm leading-relaxed text-[#334E6D] dark:text-[#B9CEE6]">
              {nextReminder.description}
            </p>
            <div className="pt-2.5 border-t border-sky-200/60 dark:border-sky-400/18 flex items-center justify-between gap-2 text-xs text-[#496584] dark:text-[#98B4D4]">
              <span>Today: {hijriDisplay}</span>
              <button
                type="button"
                onClick={() => openTool('calendar')}
                className="font-semibold text-amber-600 dark:text-amber-300 hover:underline cursor-pointer"
              >
                Moon &amp; Events
              </button>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
