import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNoor } from '../../context/NoorContext';
import {
  DEFAULT_APP_RUNTIME_CONFIG,
  readCachedBrandingSnapshot,
} from '../../utils/appConfig';
import { resolvePublicAsset } from '../../utils/assetUrl';
import {
  preloadHeroAsset,
  usePrefersReducedMotion,
} from '../../utils/heroSceneTransition';

interface SplashScreenProps {
  onFinish: () => void;
}

const OFFICIAL_LOGO_ASSET = 'qalb-official-logo.png';
const ATTACHED_LOGO_ASSET =
  'assets/aistudio/F6551C56-D5E6-400C-A36F-C0DA85672091_5e09658a.png';
const FALLBACK_LOGO_ASSET = 'qalb-logo.jpg';

// Verified normalized split separating Arabic crest + mosque + arch (0..0.685)
// from the official English "QALB" wordmark + side gold rules + lower ornament (0.685..1.0).
const WORDMARK_SPLIT_Y = 0.685;

interface StrokeSegment {
  startT: number;
  endT: number;
  radiusRatio: number;
  points: ReadonlyArray<readonly [number, number]>;
}

// Calibrated right-to-left calligraphic reveal waypoints traced on public/qalb-official-logo.png (1254x1254).
// Used strictly as a progressive mask-reveal + golden brush trail guide over the untouched official raster PNG.
const CALLIGRAPHY_SEGMENTS: ReadonlyArray<StrokeSegment> = [
  // 1. Arabic "ق" (Qaf loop & neck, right-to-left)
  {
    startT: 0.0,
    endT: 0.23,
    radiusRatio: 0.072,
    points: [
      [0.7, 0.46],
      [0.76, 0.43],
      [0.81, 0.48],
      [0.8, 0.56],
      [0.74, 0.6],
      [0.67, 0.57],
      [0.64, 0.49],
    ],
  },
  // 2. Upper golden diamond nuqta above "ق"
  {
    startT: 0.23,
    endT: 0.27,
    radiusRatio: 0.058,
    points: [
      [0.73, 0.39],
      [0.73, 0.36],
    ],
  },
  // 3. Arabic "ل" (Lam tall vertical stroke & lower curve)
  {
    startT: 0.27,
    endT: 0.5,
    radiusRatio: 0.072,
    points: [
      [0.64, 0.51],
      [0.615, 0.34],
      [0.62, 0.29],
      [0.61, 0.45],
      [0.6, 0.57],
      [0.55, 0.6],
      [0.51, 0.54],
      [0.53, 0.45],
    ],
  },
  // 4. Arabic "ب" (Ba sweeping bowl right-to-left)
  {
    startT: 0.5,
    endT: 0.72,
    radiusRatio: 0.076,
    points: [
      [0.53, 0.46],
      [0.45, 0.51],
      [0.36, 0.56],
      [0.27, 0.58],
      [0.2, 0.54],
      [0.19, 0.47],
      [0.23, 0.41],
    ],
  },
  // 5. Lower golden diamond nuqta below "ب"
  {
    startT: 0.72,
    endT: 0.76,
    radiusRatio: 0.058,
    points: [
      [0.44, 0.61],
      [0.44, 0.63],
    ],
  },
  // 6. Lower golden calligraphic flourish swoosh
  {
    startT: 0.76,
    endT: 0.84,
    radiusRatio: 0.058,
    points: [
      [0.43, 0.67],
      [0.58, 0.65],
      [0.72, 0.655],
      [0.82, 0.675],
    ],
  },
  // 7. Framing cusped golden arch (right & left) + crescent + mosque reveal
  {
    startT: 0.84,
    endT: 0.94,
    radiusRatio: 0.105,
    points: [
      [0.5, 0.11],
      [0.64, 0.19],
      [0.72, 0.3],
      [0.82, 0.41],
    ],
  },
  {
    startT: 0.84,
    endT: 0.94,
    radiusRatio: 0.105,
    points: [
      [0.5, 0.11],
      [0.36, 0.19],
      [0.28, 0.3],
      [0.18, 0.41],
    ],
  },
];

function clamp01(value: number): number {
  return value <= 0 ? 0 : value >= 1 ? 1 : value;
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - (1 - x) * (1 - x) * (1 - x);
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function samplePolyline(
  points: ReadonlyArray<readonly [number, number]>,
  t: number
): [number, number] {
  const u = clamp01(t);
  const count = points.length;
  if (count === 0) return [0.5, 0.5];
  if (count === 1 || u <= 0) return [points[0][0], points[0][1]];
  if (u >= 1) return [points[count - 1][0], points[count - 1][1]];

  const scaled = u * (count - 1);
  const idx = Math.min(count - 2, Math.floor(scaled));
  const localT = scaled - idx;
  const p0 = points[idx];
  const p1 = points[idx + 1];
  return [p0[0] + (p1[0] - p0[0]) * localT, p0[1] + (p1[1] - p0[1]) * localT];
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
  speed: number;
  warmth: number;
}

interface BrushSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

interface TrailPoint {
  x: number;
  y: number;
  ageSec: number;
}

export function SplashScreen({ onFinish }: SplashScreenProps) {
  const uid = useId().replace(/:/g, '');
  const { loadingState, prayerTimes, appConfig } = useNoor();
  const prefersReducedMotion = usePrefersReducedMotion();

  // Use cached public branding for frame-1 accuracy and reactively update when remote/IndexedDB config hydrates
  const cachedBranding = useMemo(() => readCachedBrandingSnapshot(), []);
  const hasHydratedConfig =
    appConfig.updatedAt !== DEFAULT_APP_RUNTIME_CONFIG.updatedAt ||
    appConfig.overrideRevision > DEFAULT_APP_RUNTIME_CONFIG.overrideRevision;
  const activeBranding = hasHydratedConfig
    ? appConfig.branding
    : cachedBranding ?? appConfig.branding;

  const brandName = activeBranding.appName || 'QALB';
  const brandTagline = activeBranding.tagline || 'Your Complete Islamic Companion';
  const brandAttribution =
    activeBranding.attributionText !== undefined && activeBranding.attributionText !== null
      ? activeBranding.attributionText
      : 'Shakhawat Studio';

  const [logoSrc, setLogoSrc] = useState<string>(() =>
    resolvePublicAsset(OFFICIAL_LOGO_ASSET)
  );
  const [loadedBitmap, setLoadedBitmap] = useState<HTMLImageElement | null>(null);
  const [bitmapFailedAll, setBitmapFailedAll] = useState(false);

  // Explicit synchronized completion stages (no mount-relative timers guessing animation end)
  const [crestRevealComplete, setCrestRevealComplete] = useState<boolean>(false);
  const [sweepComplete, setSweepComplete] = useState<boolean>(false);
  const [taglineComplete, setTaglineComplete] = useState<boolean>(false);
  const [attributionComplete, setAttributionComplete] = useState<boolean>(false);
  const [fontsSettled, setFontsSettled] = useState<boolean>(false);
  const [fadingOut, setFadingOut] = useState<boolean>(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const ambientCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const crestCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const medallionRef = useRef<HTMLDivElement | null>(null);
  const vignetteRef = useRef<HTMLDivElement | null>(null);
  const sweepRef = useRef<HTMLDivElement | null>(null);
  const taglineRef = useRef<HTMLDivElement | null>(null);
  const attributionRef = useRef<HTMLParagraphElement | null>(null);

  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const fadingOutRef = useRef(false);
  const fallbackStepRef = useRef(0);
  const canvasStartedRef = useRef(false);
  const crestDoneRef = useRef(false);
  const exitTriggeredRef = useRef(false);
  const finishedRef = useRef(false);
  const cleanupTimersRef = useRef<number[]>([]);
  const rafScheduleRef = useRef<number[]>([]);

  const hydrationReady = !loadingState;
  const prayerReady = Boolean(prayerTimes);
  const appReady = hydrationReady && prayerReady && fontsSettled;

  useEffect(() => {
    fadingOutRef.current = fadingOut;
  }, [fadingOut]);

  // Prevent background scroll while splash is presented
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Warm Home Screen mosque hero themes + wait for web fonts without racing animation
  useEffect(() => {
    let active = true;

    const hour = new Date().getHours();
    const initialHeroAsset =
      hour >= 19 || hour < 5
        ? 'assets/themes/noor-premium-mosque-night.webp'
        : hour >= 8 && hour < 17
          ? 'assets/themes/noor-premium-mosque-day.webp'
          : 'assets/themes/noor-premium-mosque.webp';
    void preloadHeroAsset(resolvePublicAsset(initialHeroAsset));

    const finishFonts = () => {
      if (active) setFontsSettled(true);
    };

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          finishFonts();
        }
      }, 900);
      cleanupTimersRef.current.push(timer);

      void document.fonts.ready.then(() => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          finishFonts();
        }
      });
    } else {
      finishFonts();
    }

    return () => {
      active = false;
      for (const id of cleanupTimersRef.current) {
        window.clearTimeout(id);
      }
      cleanupTimersRef.current = [];
      for (const id of rafScheduleRef.current) {
        window.cancelAnimationFrame(id);
      }
      rafScheduleRef.current = [];
    };
  }, []);

  // Load and GPU-decode the untouched official logo image cleanly
  useEffect(() => {
    let active = true;
    const img = new Image();
    img.decoding = 'sync';
    img.referrerPolicy = 'no-referrer';

    const commitLoaded = () => {
      if (!active) return;
      setLoadedBitmap(img);
    };

    img.onload = () => {
      if (typeof img.decode === 'function') {
        img
          .decode()
          .then(commitLoaded)
          .catch(commitLoaded);
      } else {
        commitLoaded();
      }
    };

    img.onerror = () => {
      if (!active) return;
      if (fallbackStepRef.current === 0) {
        fallbackStepRef.current = 1;
        setLogoSrc(resolvePublicAsset(ATTACHED_LOGO_ASSET));
      } else if (fallbackStepRef.current === 1) {
        fallbackStepRef.current = 2;
        setLogoSrc(resolvePublicAsset(FALLBACK_LOGO_ASSET));
      } else {
        setBitmapFailedAll(true);
        crestDoneRef.current = true;
        setCrestRevealComplete(true);
        setSweepComplete(true);
      }
    };

    img.src = logoSrc;
    return () => {
      active = false;
    };
  }, [logoSrc]);

  // Stage 1 & Stage 5: Ambient floating gold particles + upward dissolve bloom
  useEffect(() => {
    if (prefersReducedMotion) return;
    const canvas = ambientCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();
    window.addEventListener('resize', resize);

    const particleCount = width < 640 ? 28 : 42;
    const particles: DustParticle[] = Array.from({ length: particleCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.24,
      vy: -(0.18 + Math.random() * 0.36),
      radius: 0.9 + (i % 4) * 0.52,
      alpha: 0.22 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      speed: 0.8 + Math.random() * 1.1,
      warmth: Math.random(),
    }));

    let animSec = 0;
    let prevNow = performance.now();
    const render = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.002, (now - prevNow) / 1000));
      prevNow = now;
      animSec += dt;
      const dissolving = fadingOutRef.current;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        const accel = dissolving ? 4.4 : 1;
        p.x += (p.vx + Math.sin(animSec * 0.7 + p.phase) * 0.16) * (dt * 60);
        p.y += p.vy * accel * (dt * 60);

        if (p.y < -12) {
          p.y = height + 12;
          p.x = Math.random() * width;
        }
        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;

        const twinkle = 0.55 + 0.45 * Math.sin(animSec * p.speed * 1.8 + p.phase);
        const fadeEnvelope = clamp01(animSec * 1.25);
        const a = p.alpha * twinkle * fadeEnvelope * (dissolving ? 1.15 : 0.85);
        const glowRadius = p.radius * (dissolving ? 4.4 : 3.2);

        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowRadius);
        const r = p.warmth > 0.45 ? 254 : 245;
        const g = p.warmth > 0.45 ? 240 : 196;
        const b = p.warmth > 0.45 ? 168 : 81;
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${Math.min(1, a)})`);
        grad.addColorStop(0.45, `rgba(245, 196, 81, ${a * 0.42})`);
        grad.addColorStop(1, 'rgba(245, 196, 81, 0)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, glowRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [prefersReducedMotion]);

  // Stage 2–4: HiDPI Canvas Calibrated Calligraphy Mask-Reveal + Golden Brush Trail + Crisp Final Logo
  // Driven strictly by active rendered frame time (`animSec`), starting AFTER bitmap decode,
  // and immune to React re-renders. Fires `setCrestRevealComplete(true)` ONLY when 100% finished.
  useEffect(() => {
    if (
      prefersReducedMotion ||
      !loadedBitmap ||
      crestDoneRef.current ||
      canvasStartedRef.current
    ) {
      return;
    }
    const canvas = crestCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvasStartedRef.current = true;

    const rect = canvas.getBoundingClientRect();
    const cssSize = Math.max(180, Math.round(rect.width || 276));
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const pxSize = Math.round(cssSize * dpr);

    canvas.width = pxSize;
    canvas.height = pxSize;

    // 1. Offscreen untouched original PNG (full fidelity)
    const cleanCanvas = document.createElement('canvas');
    cleanCanvas.width = pxSize;
    cleanCanvas.height = pxSize;
    const cleanCtx = cleanCanvas.getContext('2d');
    if (!cleanCtx) return;
    cleanCtx.drawImage(loadedBitmap, 0, 0, pxSize, pxSize);

    // 2. Offscreen transparent golden-ink silhouette extracted from the original logo
    const goldInkCanvas = document.createElement('canvas');
    goldInkCanvas.width = pxSize;
    goldInkCanvas.height = pxSize;
    const goldCtx = goldInkCanvas.getContext('2d');
    if (!goldCtx) return;
    goldCtx.drawImage(loadedBitmap, 0, 0, pxSize, pxSize);

    try {
      const imgData = goldCtx.getImageData(0, 0, pxSize, pxSize);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const distFromPaper = Math.max(253 - r, 250 - g, 245 - b);
        if (distFromPaper <= 12) {
          data[i + 3] = 0;
        } else {
          const alphaNorm = clamp01((distFromPaper - 12) / 36);
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          data[i] = Math.round(234 + lum * 21);
          data[i + 1] = Math.round(176 + lum * 68);
          data[i + 2] = Math.round(62 + lum * 112);
          data[i + 3] = Math.round(alphaNorm * 255);
        }
      }
      goldCtx.putImageData(imgData, 0, 0);
    } catch {
      // Safe fallback if pixel readout is unavailable
    }

    // 3. Progressive brush mask canvas + compositing scratch buffer
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = pxSize;
    maskCanvas.height = pxSize;
    const maskCtx = maskCanvas.getContext('2d');

    const compCanvas = document.createElement('canvas');
    compCanvas.width = pxSize;
    compCanvas.height = pxSize;
    const compCtx = compCanvas.getContext('2d');

    if (!maskCtx || !compCtx) return;

    const trail: TrailPoint[] = [];
    const sparks: BrushSpark[] = [];
    let prevDrawU = 0;
    let rafId = 0;
    let animSec = 0;
    let lastTick = performance.now();
    let lastMedallionBucket = -1;

    const paintFeatheredBrush = (
      targetCtx: CanvasRenderingContext2D,
      nx: number,
      ny: number,
      radiusRatio: number
    ) => {
      const cx = nx * pxSize;
      const cy = ny * pxSize;
      const r = radiusRatio * pxSize;
      const g = targetCtx.createRadialGradient(cx, cy, r * 0.18, cx, cy, r);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.55, 'rgba(255,255,255,0.92)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      targetCtx.fillStyle = g;
      targetCtx.beginPath();
      targetCtx.arc(cx, cy, r, 0, Math.PI * 2);
      targetCtx.fill();
    };

    const renderFrame = (now: number) => {
      // Clamp per-frame delta so hydration pauses or tab switching never skip calligraphy strokes
      const rawDt = Math.max(0.001, (now - lastTick) / 1000);
      lastTick = now;
      const dt = Math.min(0.034, rawDt);
      animSec += dt;

      // Exact animation choreography (measured in active painted seconds):
      // 0.22 .. 1.66 : Arabic calligraphy golden-ink stroke-mask reveal + illuminated brush trail
      // 1.04 .. 1.88 : Pearl-ivory crest backdrop & original untouched artwork crossfade in
      // 1.66 .. 2.16 : English "QALB" wordmark & lower filigree unfold cleanly from center
      const drawU = easeInOutCubic((animSec - 0.22) / 1.44);
      const crestSolidAlpha = easeInOutCubic((animSec - 1.04) / 0.84);
      const wordmarkAlpha = easeOutCubic((animSec - 1.66) / 0.44);
      const wordmarkRevealW = easeOutCubic((animSec - 1.66) / 0.5);

      const nextBucket = Math.round(crestSolidAlpha * 100);
      if (nextBucket !== lastMedallionBucket) {
        lastMedallionBucket = nextBucket;
        const opStr = crestSolidAlpha.toFixed(3);
        if (medallionRef.current) medallionRef.current.style.opacity = opStr;
        if (vignetteRef.current) vignetteRef.current.style.opacity = opStr;
      }

      if (drawU > prevDrawU) {
        const steps = Math.max(1, Math.ceil((drawU - prevDrawU) * 140));
        let activeHead: [number, number] | null = null;

        for (let s = 1; s <= steps; s++) {
          const u = prevDrawU + ((drawU - prevDrawU) * s) / steps;
          for (const seg of CALLIGRAPHY_SEGMENTS) {
            if (u >= seg.startT && prevDrawU <= seg.endT) {
              const localU = clamp01((u - seg.startT) / (seg.endT - seg.startT));
              const [nx, ny] = samplePolyline(seg.points, localU);
              paintFeatheredBrush(maskCtx, nx, ny, seg.radiusRatio);
              if (s === steps && u < 0.84) {
                activeHead = [nx * pxSize, ny * pxSize];
              } else if (
                s === steps &&
                u >= 0.84 &&
                seg.points[0][0] === 0.5 &&
                seg.points[1][0] > 0.5
              ) {
                activeHead = [nx * pxSize, ny * pxSize];
              }
            }
          }
        }

        if (drawU > 0.82) {
          const bloomT = clamp01((drawU - 0.82) / 0.18);
          paintFeatheredBrush(maskCtx, 0.495, 0.25, 0.16 * bloomT + 0.04);
          paintFeatheredBrush(maskCtx, 0.48, 0.36, 0.22 * bloomT + 0.05);
          if (bloomT > 0.65) {
            maskCtx.fillStyle = `rgba(255, 255, 255, ${clamp01((bloomT - 0.65) / 0.35)})`;
            maskCtx.fillRect(0, 0, pxSize, Math.ceil(pxSize * WORDMARK_SPLIT_Y));
          }
        }

        if (activeHead && drawU < 0.96) {
          trail.push({ x: activeHead[0], y: activeHead[1], ageSec: 0 });
          if (trail.length > 22) trail.shift();

          if (Math.random() < 0.68) {
            const angle = Math.random() * Math.PI * 2;
            const speed = (14 + Math.random() * 28) * dpr;
            sparks.push({
              x: activeHead[0],
              y: activeHead[1],
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed - 10 * dpr,
              life: 0,
              maxLife: 0.28 + Math.random() * 0.24,
              size: (1.2 + Math.random() * 1.8) * dpr,
            });
          }
        }
        prevDrawU = drawU;
      }

      ctx.clearRect(0, 0, pxSize, pxSize);

      const splitPx = Math.round(pxSize * WORDMARK_SPLIT_Y);

      if (drawU > 0) {
        if (crestSolidAlpha < 0.995) {
          compCtx.globalCompositeOperation = 'source-over';
          compCtx.clearRect(0, 0, pxSize, pxSize);
          compCtx.drawImage(goldInkCanvas, 0, 0);
          compCtx.globalCompositeOperation = 'destination-in';
          compCtx.drawImage(maskCanvas, 0, 0);
          compCtx.globalCompositeOperation = 'source-over';

          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, pxSize, splitPx);
          ctx.clip();
          ctx.globalAlpha = 1 - crestSolidAlpha * 0.85;
          ctx.drawImage(compCanvas, 0, 0);
          ctx.restore();
        }

        if (crestSolidAlpha > 0.005) {
          compCtx.globalCompositeOperation = 'source-over';
          compCtx.clearRect(0, 0, pxSize, pxSize);
          compCtx.drawImage(cleanCanvas, 0, 0);
          if (drawU < 0.99) {
            compCtx.globalCompositeOperation = 'destination-in';
            compCtx.drawImage(maskCanvas, 0, 0);
            compCtx.globalCompositeOperation = 'source-over';
          }

          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, pxSize, splitPx);
          ctx.clip();
          ctx.globalAlpha = crestSolidAlpha;
          ctx.drawImage(compCanvas, 0, 0);
          ctx.restore();
        }
      }

      // Stage 4 (part 1): Lower region — official English "QALB" wordmark & gold ornament expansion
      if (wordmarkAlpha > 0.005) {
        ctx.save();
        const halfW = pxSize * 0.52 * wordmarkRevealW;
        const centerX = pxSize * 0.5;
        ctx.beginPath();
        ctx.rect(centerX - halfW, splitPx, halfW * 2, pxSize - splitPx);
        ctx.clip();
        ctx.globalAlpha = wordmarkAlpha;
        const slideY = (1 - wordmarkAlpha) * 6 * dpr;
        ctx.drawImage(cleanCanvas, 0, slideY);
        ctx.restore();
      }

      // Glowing golden brush trail + sparks during active writing stroke
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let i = trail.length - 1; i >= 0; i--) {
        const pt = trail[i];
        pt.ageSec += dt;
        if (pt.ageSec > 0.36) {
          trail.splice(i, 1);
          continue;
        }
        const a = (1 - pt.ageSec / 0.36) * 0.42 * (1 - crestSolidAlpha * 0.7);
        const r = (10 + (1 - pt.ageSec / 0.36) * 14) * dpr;
        const grad = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r);
        grad.addColorStop(0, `rgba(255, 250, 214, ${a * 1.3})`);
        grad.addColorStop(0.45, `rgba(245, 196, 81, ${a * 0.65})`);
        grad.addColorStop(1, 'rgba(245, 196, 81, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (trail.length > 0 && drawU > 0.01 && drawU < 0.96) {
        const head = trail[trail.length - 1];
        const nibR = 16 * dpr;
        const nibGrad = ctx.createRadialGradient(
          head.x,
          head.y,
          0,
          head.x,
          head.y,
          nibR
        );
        nibGrad.addColorStop(0, 'rgba(255, 252, 232, 0.96)');
        nibGrad.addColorStop(0.32, 'rgba(254, 240, 138, 0.65)');
        nibGrad.addColorStop(1, 'rgba(245, 196, 81, 0)');
        ctx.fillStyle = nibGrad;
        ctx.beginPath();
        ctx.arc(head.x, head.y, nibR, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        const a = (1 - sp.life / sp.maxLife) * 0.85;
        ctx.fillStyle = `rgba(254, 243, 199, ${a})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      const canvasFullyComplete =
        drawU >= 1 &&
        crestSolidAlpha >= 1 &&
        wordmarkAlpha >= 1 &&
        wordmarkRevealW >= 1 &&
        trail.length === 0 &&
        sparks.length === 0;

      if (!canvasFullyComplete) {
        rafId = window.requestAnimationFrame(renderFrame);
        return;
      }

      // Draw one final 100% sharp pass of the untouched original official logo
      ctx.clearRect(0, 0, pxSize, pxSize);
      ctx.drawImage(cleanCanvas, 0, 0);
      if (medallionRef.current) medallionRef.current.style.opacity = '1';
      if (vignetteRef.current) vignetteRef.current.style.opacity = '1';

      if (!crestDoneRef.current) {
        crestDoneRef.current = true;
        setCrestRevealComplete(true);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (!crestDoneRef.current) {
        canvasStartedRef.current = false;
      }
    };
  }, [loadedBitmap, prefersReducedMotion]);

  // If reduced motion becomes active (either at launch or toggled mid-splash),
  // settle complete logo + all animation gates immediately as soon as bitmap finishes
  useEffect(() => {
    if (!prefersReducedMotion) return;
    if (!loadedBitmap && !bitmapFailedAll) return;
    crestDoneRef.current = true;
    setCrestRevealComplete(true);
    setSweepComplete(true);
    setTaglineComplete(true);
    setAttributionComplete(true);
  }, [prefersReducedMotion, loadedBitmap, bitmapFailedAll]);

  // Once crestRevealComplete becomes true in animated mode, guard against external CSS animation disabling
  useEffect(() => {
    if (!crestRevealComplete || prefersReducedMotion) return;
    const rafId = window.requestAnimationFrame(() => {
      const checkComputed = (el: HTMLElement | null, onDone: () => void) => {
        if (!el) {
          onDone();
          return;
        }
        const style = window.getComputedStyle(el);
        if (style.animationName === 'none') {
          onDone();
        }
      };
      checkComputed(sweepRef.current, () => setSweepComplete(true));
      checkComputed(taglineRef.current, () => setTaglineComplete(true));
      checkComputed(attributionRef.current, () => setAttributionComplete(true));
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [crestRevealComplete, prefersReducedMotion]);

  const handleSweepAnimationEnd = useCallback(
    (e: React.AnimationEvent<HTMLDivElement>) => {
      if (e.target !== e.currentTarget) return;
      setSweepComplete(true);
    },
    []
  );

  const handleTaglineAnimationEnd = useCallback(
    (e: React.AnimationEvent<HTMLDivElement>) => {
      if (e.target !== e.currentTarget) return;
      setTaglineComplete(true);
    },
    []
  );

  const handleAttributionAnimationEnd = useCallback(
    (e: React.AnimationEvent<HTMLParagraphElement>) => {
      if (e.target !== e.currentTarget) return;
      setAttributionComplete(true);
    },
    []
  );

  const finalizeSplashExit = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinishRef.current();
  }, []);

  const handleRootTransitionEnd = useCallback(
    (e: React.TransitionEvent<HTMLDivElement>) => {
      if (e.target !== e.currentTarget || e.propertyName !== 'opacity') return;
      if (!fadingOutRef.current) return;
      finalizeSplashExit();
    },
    [finalizeSplashExit]
  );

  // Strict synchronized exit condition:
  // Splash remains visible until EVERY stage completes AND the app is ready.
  const allAnimationsComplete =
    crestRevealComplete && sweepComplete && taglineComplete && attributionComplete;
  const readyToDismiss = allAnimationsComplete && appReady;

  useEffect(() => {
    if (!readyToDismiss || exitTriggeredRef.current) return;
    exitTriggeredRef.current = true;

    // Wait 2 compositor frames so completed reveal frame settles cleanly before initiating exit fade
    const r1 = window.requestAnimationFrame(() => {
      const r2 = window.requestAnimationFrame(() => {
        setFadingOut(true);

        // If CSS transition duration is 0s (e.g., global reduced-motion OS setting), complete immediately next frame;
        // otherwise `onTransitionEnd` completes exit (with an exit-only safeguard solely for throttled background tabs).
        const rootEl = rootRef.current;
        const durationSec = rootEl
          ? parseFloat(window.getComputedStyle(rootEl).transitionDuration || '0')
          : 0;
        if (!Number.isFinite(durationSec) || durationSec <= 0.01) {
          const r3 = window.requestAnimationFrame(finalizeSplashExit);
          rafScheduleRef.current.push(r3);
        } else {
          const postTransitionSafety = window.setTimeout(
            finalizeSplashExit,
            Math.round(durationSec * 1000) + 220
          );
          cleanupTimersRef.current.push(postTransitionSafety);
        }
      });
      rafScheduleRef.current.push(r2);
    });
    rafScheduleRef.current.push(r1);
  }, [readyToDismiss, finalizeSplashExit]);

  const girihPatternId = `qalb-cinematic-girih-${uid}`;
  const goldGradId = `qalb-cinematic-gold-${uid}`;

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${brandName} — ${brandTagline}`}
      data-noor-splash="true"
      data-testid="noor-living-splash"
      onTransitionEnd={handleRootTransitionEnd}
      className={`fixed inset-0 z-50 h-[100dvh] w-full overflow-hidden flex flex-col items-center justify-between select-none pt-[max(1.25rem,env(safe-area-inset-top,0px))] pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)] transition-[opacity,transform] ${
        prefersReducedMotion ? 'duration-150' : 'duration-[460ms]'
      } ease-out ${
        fadingOut ? 'opacity-0 scale-[1.022] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{
        background:
          'radial-gradient(ellipse 84% 62% at 50% 42%, rgba(16, 130, 118, 0.34) 0%, rgba(5, 72, 58, 0.24) 45%, transparent 74%), linear-gradient(164deg, #01151A 0%, #032B32 36%, #05443E 68%, #011B20 100%)',
      }}
    >
      {/* Stage 1a: Drifting Soft Ambient Golden Light */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -inset-[18%] ${
          prefersReducedMotion ? 'opacity-35' : 'qalb-cinematic-ambient-light'
        }`}
        style={{
          background:
            'radial-gradient(circle at 46% 38%, rgba(245, 196, 81, 0.16) 0%, rgba(20, 184, 166, 0.1) 34%, transparent 64%)',
        }}
      />

      {/* Stage 1b: Subtle Golden Islamic Girih Lattice Background */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${
          prefersReducedMotion ? 'opacity-[0.1]' : 'qalb-cinematic-lattice-emerge'
        }`}
        style={{
          maskImage:
            'radial-gradient(ellipse 86% 80% at 50% 48%, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0.92) 55%, rgba(0,0,0,0.4) 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 86% 80% at 50% 48%, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0.92) 55%, rgba(0,0,0,0.4) 100%)',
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
                strokeOpacity="0.82"
              >
                <circle cx="48" cy="48" r="36" strokeOpacity="0.32" />
                <path d="M48 6 L58.5 37.5 L90 48 L58.5 58.5 L48 90 L37.5 58.5 L6 48 L37.5 37.5 Z" />
                <rect x="20" y="20" width="56" height="56" />
                <rect
                  x="20"
                  y="20"
                  width="56"
                  height="56"
                  transform="rotate(45 48 48)"
                />
                <circle cx="48" cy="48" r="6" strokeOpacity="0.52" />
              </g>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${girihPatternId})`} />
        </svg>
      </div>

      {/* Stage 1c: Centered Delicate Islamic Octagram Geometry */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <svg
          viewBox="0 0 320 320"
          className="w-[340px] h-[340px] sm:w-[430px] sm:h-[430px] opacity-30"
        >
          <g
            fill="none"
            stroke="#F5C451"
            strokeWidth="0.85"
            className={prefersReducedMotion ? '' : 'qalb-cinematic-mandala-draw'}
          >
            <circle cx="160" cy="160" r="144" strokeOpacity="0.45" />
            <circle cx="160" cy="160" r="126" strokeOpacity="0.28" />
            <rect x="64" y="64" width="192" height="192" />
            <rect
              x="64"
              y="64"
              width="192"
              height="192"
              transform="rotate(45 160 160)"
            />
          </g>
        </svg>
      </div>

      {/* Stage 1d & Stage 5: Gentle Floating Gold Particles + Exit Dissolve Bloom */}
      {!prefersReducedMotion && (
        <canvas
          ref={ambientCanvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1]"
        />
      )}

      {/* Stage 5 Subtle Golden Light Bloom Overlay on Exit */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-20 transition-opacity duration-[440ms] ease-out ${
          fadingOut ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(254, 240, 138, 0.26) 0%, rgba(245, 196, 81, 0.14) 38%, rgba(6, 78, 59, 0.08) 72%, transparent 100%)',
        }}
      />

      {/* Subtle Antique Gold Corner Architectural Filigree Framing */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-4 sm:inset-7 z-[2]">
        <span className="absolute top-0 left-0 h-8 w-8 sm:h-11 sm:w-11 border-t border-l border-[#F5C451]/30 rounded-tl-xl" />
        <span className="absolute top-0 right-0 h-8 w-8 sm:h-11 sm:w-11 border-t border-r border-[#F5C451]/30 rounded-tr-xl" />
        <span className="absolute bottom-0 left-0 h-8 w-8 sm:h-11 sm:w-11 border-b border-l border-[#F5C451]/30 rounded-bl-xl" />
        <span className="absolute bottom-0 right-0 h-8 w-8 sm:h-11 sm:w-11 border-b border-r border-[#F5C451]/30 rounded-br-xl" />
      </div>

      {/* Top Breathing Spacer */}
      <div aria-hidden="true" className="h-3 sm:h-5 shrink-0" />

      {/* Center Stage */}
      <main className="relative z-10 flex flex-col items-center justify-center px-5 text-center">
        <h1 className="sr-only">{brandName}</h1>

        <div className="relative flex items-center justify-center">
          {/* Stage 1e: Delicate Introductory Golden Crescent Moon above Stage */}
          {!prefersReducedMotion && (
            <div
              aria-hidden="true"
              className="qalb-cinematic-crescent pointer-events-none absolute -top-9 sm:-top-11 z-20 flex items-center justify-center"
            >
              <div
                className="absolute h-10 w-10 rounded-full blur-md"
                style={{
                  background:
                    'radial-gradient(circle, rgba(254, 240, 138, 0.52) 0%, transparent 72%)',
                }}
              />
              <svg
                viewBox="0 0 36 36"
                className="relative h-7 w-7 sm:h-8 sm:w-8 drop-shadow-[0_0_10px_rgba(245,196,81,0.7)]"
              >
                <path
                  d="M22.5 5.8C16.2 6.8 11.5 12.2 11.5 18.8C11.5 25.4 16.2 30.8 22.5 31.8C15.1 32.2 8.7 26.5 8.7 18.8C8.7 11.1 15.1 5.4 22.5 5.8Z"
                  fill="#FBE28A"
                />
              </svg>
            </div>
          )}

          {/* Stage 3: Ambient Golden Glow Halo Behind Crest */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-10 sm:-inset-12 rounded-full blur-2xl ${
              prefersReducedMotion ? 'opacity-65' : 'qalb-cinematic-halo'
            }`}
            style={{
              background:
                'radial-gradient(circle, rgba(245, 196, 81, 0.42) 0%, rgba(20, 184, 166, 0.22) 48%, transparent 74%)',
            }}
          />

          {/* Crest Container: Warm Pearl Backdrop + HiDPI Canvas Reveal (or Static Img in Reduced Motion) */}
          <div className="relative w-[236px] h-[236px] sm:w-[280px] sm:h-[280px] md:w-[300px] md:h-[300px] rounded-[36px] sm:rounded-[44px] overflow-hidden">
            {/* Pearl Ivory Medallion Backdrop */}
            <div
              ref={medallionRef}
              aria-hidden="true"
              className="absolute inset-0 rounded-[36px] sm:rounded-[44px] bg-[#FDFAF5] border border-[#F3D27A]/65 ring-1 ring-inset ring-[#D99B2B]/25 shadow-[0_26px_70px_-14px_rgba(1,14,18,0.88),0_0_40px_-12px_rgba(245,196,81,0.34)]"
              style={{
                opacity: prefersReducedMotion || bitmapFailedAll ? 1 : 0,
              }}
            />

            {bitmapFailedAll ? (
              <div className="relative z-10 h-full w-full flex flex-col items-center justify-center text-[#032B32]">
                <span className="font-display text-4xl font-semibold tracking-[0.14em]">
                  {brandName}
                </span>
              </div>
            ) : prefersReducedMotion ? (
              <img
                src={logoSrc}
                alt={brandName}
                referrerPolicy="no-referrer"
                loading="eager"
                decoding="sync"
                className="relative z-10 h-full w-full object-contain"
              />
            ) : (
              <>
                <canvas
                  ref={crestCanvasRef}
                  aria-label={brandName}
                  className="relative z-10 h-full w-full block"
                />

                {/* Stage 3: Diagonal Golden Light Sweep — mounts strictly after Arabic crest & wordmark finish drawing */}
                {crestRevealComplete && (
                  <div
                    ref={sweepRef}
                    aria-hidden="true"
                    onAnimationEnd={handleSweepAnimationEnd}
                    className="qalb-cinematic-sweep pointer-events-none absolute inset-y-[-20%] left-0 z-20 w-[56%]"
                    style={{
                      background:
                        'linear-gradient(90deg, transparent 0%, rgba(254, 243, 199, 0.16) 35%, rgba(254, 249, 219, 0.58) 50%, rgba(245, 196, 81, 0.24) 65%, transparent 100%)',
                    }}
                  />
                )}
              </>
            )}

            {/* Inner Soft Vignette Polish */}
            <div
              ref={vignetteRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 rounded-[36px] sm:rounded-[44px]"
              style={{
                opacity: prefersReducedMotion || bitmapFailedAll ? 1 : 0,
                boxShadow: 'inset 0 0 18px rgba(180, 130, 40, 0.12)',
              }}
            />
          </div>
        </div>

        {/* Stage 4: Refined Tagline Reveal — synchronizes strictly via onAnimationEnd after crest completion */}
        <div
          ref={taglineRef}
          onAnimationEnd={handleTaglineAnimationEnd}
          className={`mt-6 sm:mt-7 flex flex-col items-center max-w-sm ${
            prefersReducedMotion
              ? 'opacity-100'
              : crestRevealComplete
                ? 'qalb-cinematic-tagline'
                : 'opacity-0 translate-y-2.5'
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

      {/* Footer: Clean Quiet Attribution — synchronizes via onAnimationEnd */}
      <footer className="relative z-10 flex flex-col items-center px-6 pb-2 sm:pb-3 shrink-0">
        <p
          ref={attributionRef}
          onAnimationEnd={handleAttributionAnimationEnd}
          className={`text-[11px] sm:text-xs font-medium tracking-[0.09em] text-[#D7EAE5]/80 ${
            prefersReducedMotion
              ? 'opacity-100'
              : crestRevealComplete
                ? 'qalb-cinematic-attribution'
                : 'opacity-0 translate-y-2.5'
          }`}
        >
          {brandAttribution}
        </p>
      </footer>
    </div>
  );
}
