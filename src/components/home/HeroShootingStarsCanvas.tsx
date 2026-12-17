import React, { useEffect, useRef } from 'react';
import type { CoverBoxRect } from './HeroWaterReflectionCanvas';

export interface SkyObstacleRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface HeroShootingStarsCanvasProps {
  /** Whether animation should run right now (false when hidden, offscreen, paused, or non-Isha) */
  active: boolean;
  /** Master enable switch (Settings heroAnimationEnabled && !prefersReducedMotion) */
  enabled?: boolean;
  /** Mapping from 1200x896 background artwork into hero section coordinates */
  coverRect?: CoverBoxRect;
  /** Hero section CSS pixel dimensions */
  sectionSize: { width: number; height: number };
  /** UI element rectangles in section-local coordinates to strictly avoid crossing */
  obstacleRects?: readonly SkyObstacleRect[];
  /** Scene variant ('premium-3d' photographic night sky vs 'classic' SVG night sky) */
  variant?: 'premium-3d' | 'classic';
}

interface ActiveMeteor {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  startTimeMs: number;
  durationMs: number;
  tailMaxPx: number;
  headRadiusPx: number;
  peakOpacity: number;
  zoneId: string;
  directionSign: 1 | -1;
}

interface SkyCorridor {
  id: string;
  nxMin: number;
  nxMax: number;
  nyMin: number;
  nyMax: number;
}

// Open starry sky corridors of noor-premium-mosque-night.webp (1200x896),
// strictly avoiding outer palm crowns, cypress trees, all 4 minarets, main dome, and crescent moon.
const NIGHT_PHOTO_CORRIDORS: readonly SkyCorridor[] = [
  { id: 'left-flank', nxMin: 0.135, nxMax: 0.286, nyMin: 0.12, nyMax: 0.392 },
  { id: 'upper-left-moon', nxMin: 0.348, nxMax: 0.434, nyMin: 0.1, nyMax: 0.322 },
  { id: 'upper-right-moon', nxMin: 0.566, nxMax: 0.652, nyMin: 0.1, nyMax: 0.322 },
  { id: 'right-flank', nxMin: 0.712, nxMax: 0.86, nyMin: 0.12, nyMax: 0.386 },
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Checks whether a normalized image coordinate (nx, ny in [0..1]) of
 * noor-premium-mosque-night.webp lies strictly in clear starry night sky,
 * with generous clearance around palms, minarets, domes, horizon trees, and crescent moon.
 */
export function isNightPhotoPointClearSky(nx: number, ny: number): boolean {
  if (nx < 0.122 || nx > 0.866 || ny < 0.03 || ny > 0.395) {
    return false;
  }

  // Crescent moon exclusion zone (cx ~0.50, y ~0.11..0.235)
  if (nx >= 0.436 && nx <= 0.564 && ny >= 0.095 && ny <= 0.248) {
    return false;
  }

  // Tall outer left minaret + spire (x ~0.305..0.340, top y ~0.262)
  if (nx >= 0.29 && nx <= 0.348 && ny >= 0.244) {
    return false;
  }

  // Inner left minaret + spire (x ~0.357..0.382, top y ~0.338)
  if (nx >= 0.348 && nx <= 0.392 && ny >= 0.32) {
    return false;
  }

  // Central grand dome + flanking domes (top finial y ~0.346)
  if (nx >= 0.392 && nx <= 0.608 && ny >= 0.326) {
    return false;
  }

  // Inner right minaret + spire (x ~0.616..0.642, top y ~0.338)
  if (nx >= 0.608 && nx <= 0.652 && ny >= 0.32) {
    return false;
  }

  // Tall outer right minaret + spire (x ~0.660..0.695, top y ~0.262)
  if (nx >= 0.652 && nx <= 0.71 && ny >= 0.244) {
    return false;
  }

  // Right flank inner palm fronds (top y ~0.415)
  if (nx > 0.71 && ny >= 0.388) {
    return false;
  }

  // Left flank inner palm fronds (top y ~0.422)
  if (nx < 0.29 && ny >= 0.394) {
    return false;
  }

  return true;
}

function isClassicPointClearSky(
  sx: number,
  sy: number,
  width: number,
  height: number
): boolean {
  if (width <= 0 || height <= 0) return false;
  const nx = sx / width;
  const ny = sy / height;
  // Classic SVG sky backdrop places crescent moon on upper-right (~0.74..0.84)
  // and mosque finials/minarets in the lower half. Keep meteors strictly in clear upper-left/mid sky.
  if (nx < 0.05 || nx > 0.69 || ny < 0.06 || ny > 0.42) {
    return false;
  }
  return true;
}

function isSectionPointClearOfObstacles(
  sx: number,
  sy: number,
  width: number,
  height: number,
  topBoundaryY: number,
  obstacles: readonly SkyObstacleRect[]
): boolean {
  const edgePad = 8;
  if (
    sx < edgePad ||
    sx > width - edgePad ||
    sy < topBoundaryY ||
    sy > height - edgePad
  ) {
    return false;
  }

  const uiPad = 7;
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (
      sx >= o.left - uiPad &&
      sx <= o.right + uiPad &&
      sy >= o.top - uiPad &&
      sy <= o.bottom + uiPad
    ) {
      return false;
    }
  }
  return true;
}

function isTrajectoryClear(params: {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  variant: 'premium-3d' | 'classic';
  coverRect?: CoverBoxRect;
  canvasWidth: number;
  canvasHeight: number;
  topBoundaryY: number;
  obstacles: readonly SkyObstacleRect[];
}): boolean {
  const {
    x0,
    y0,
    x1,
    y1,
    variant,
    coverRect,
    canvasWidth,
    canvasHeight,
    topBoundaryY,
    obstacles,
  } = params;

  const samples = 14;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const sx = x0 + (x1 - x0) * t;
    const sy = y0 + (y1 - y0) * t;

    if (
      !isSectionPointClearOfObstacles(
        sx,
        sy,
        canvasWidth,
        canvasHeight,
        topBoundaryY,
        obstacles
      )
    ) {
      return false;
    }

    if (variant === 'classic') {
      if (!isClassicPointClearSky(sx, sy, canvasWidth, canvasHeight)) {
        return false;
      }
    } else if (coverRect && coverRect.drawW > 0 && coverRect.drawH > 0) {
      const nx = (sx - coverRect.offsetX) / coverRect.drawW;
      const ny = (sy - coverRect.offsetY) / coverRect.drawH;
      if (!isNightPhotoPointClearSky(nx, ny)) {
        return false;
      }
    }
  }

  return true;
}

function pickNextMeteor(params: {
  nowMs: number;
  variant: 'premium-3d' | 'classic';
  coverRect?: CoverBoxRect;
  canvasWidth: number;
  canvasHeight: number;
  obstacles: readonly SkyObstacleRect[];
  lastZoneId: string | null;
  lastDirectionSign: 1 | -1 | null;
}): ActiveMeteor | null {
  const {
    nowMs,
    variant,
    coverRect,
    canvasWidth,
    canvasHeight,
    obstacles,
    lastZoneId,
    lastDirectionSign,
  } = params;

  if (canvasWidth < 120 || canvasHeight < 60) return null;

  const isCompact = canvasWidth < 640;
  const topBoundaryY = variant === 'premium-3d' ? (canvasWidth >= 1024 ? 76 : 62) : 10;

  const shuffledZones = [...NIGHT_PHOTO_CORRIDORS].sort(() => Math.random() - 0.5);
  if (lastZoneId && shuffledZones.length > 1 && shuffledZones[0].id === lastZoneId) {
    const first = shuffledZones.shift()!;
    shuffledZones.push(first);
  }

  const lengthScales = isCompact ? [1, 0.78, 0.62] : [1, 0.82];

  for (const scaleFactor of lengthScales) {
    for (let attempt = 0; attempt < 56; attempt++) {
      let x0 = 0;
      let y0 = 0;
      let zoneId = 'classic-sky';

      if (variant === 'classic') {
        x0 = canvasWidth * (0.09 + Math.random() * 0.52);
        y0 = canvasHeight * (0.09 + Math.random() * 0.22);
      } else if (coverRect && coverRect.drawW > 0 && coverRect.drawH > 0) {
        const zone = shuffledZones[attempt % shuffledZones.length];
        zoneId = zone.id;
        const nx = zone.nxMin + Math.random() * (zone.nxMax - zone.nxMin);
        const ny = zone.nyMin + Math.random() * (zone.nyMax - zone.nyMin);
        x0 = coverRect.offsetX + nx * coverRect.drawW;
        y0 = coverRect.offsetY + ny * coverRect.drawH;
      } else {
        continue;
      }

      if (
        !isSectionPointClearOfObstacles(
          x0,
          y0,
          canvasWidth,
          canvasHeight,
          topBoundaryY,
          obstacles
        )
      ) {
        continue;
      }

      const preferredSign: 1 | -1 =
        lastDirectionSign !== null && attempt < 28
          ? (lastDirectionSign === 1 ? -1 : 1)
          : Math.random() < 0.5
            ? 1
            : -1;

      const angleDeg = 17 + Math.random() * 19; // subtle natural downward diagonal (17°–36°)
      const angleRad = (angleDeg * Math.PI) / 180;
      const baseDist = isCompact ? 34 + Math.random() * 20 : 48 + Math.random() * 32;
      const travelDist = Math.max(26, baseDist * scaleFactor);

      const x1 = x0 + preferredSign * Math.cos(angleRad) * travelDist;
      const y1 = y0 + Math.sin(angleRad) * travelDist;

      if (
        isTrajectoryClear({
          x0,
          y0,
          x1,
          y1,
          variant,
          coverRect,
          canvasWidth,
          canvasHeight,
          topBoundaryY,
          obstacles,
        })
      ) {
        return {
          startX: x0,
          startY: y0,
          endX: x1,
          endY: y1,
          startTimeMs: nowMs,
          durationMs: 600 + Math.random() * 320,
          tailMaxPx: Math.min(travelDist * 0.68, isCompact ? 34 : 52),
          headRadiusPx: isCompact ? 1.15 + Math.random() * 0.25 : 1.25 + Math.random() * 0.35,
          peakOpacity: 0.72 + Math.random() * 0.2,
          zoneId,
          directionSign: preferredSign,
        };
      }
    }
  }

  return null;
}

/**
 * Renders occasional, restrained natural shooting stars exclusively in the Night (Isha)
 * Hero sky. Uses zero per-frame React state and runs RAF only during active streaks,
 * remaining 100% idle during quiet intervals and never crossing mosque/UI boundaries.
 */
export const HeroShootingStarsCanvas = React.memo(function HeroShootingStarsCanvas({
  active,
  enabled = true,
  coverRect,
  sectionSize,
  obstacleRects = [],
  variant = 'premium-3d',
}: HeroShootingStarsCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeMeteorRef = useRef<ActiveMeteor | null>(null);
  const lastZoneRef = useRef<string | null>(null);
  const lastDirRef = useRef<1 | -1 | null>(null);

  const activeRef = useRef(active && enabled);
  const coverRectRef = useRef(coverRect);
  const obstaclesRef = useRef(obstacleRects);
  const sizeRef = useRef(sectionSize);

  activeRef.current = active && enabled;
  coverRectRef.current = coverRect;
  obstaclesRef.current = obstacleRects;
  sizeRef.current = sectionSize;

  // Clip sky canvas height to upper atmospheric sky zone (~45% of hero or at least 260px)
  const skyHeight =
    variant === 'classic'
      ? Math.max(0, Math.round(sectionSize.height))
      : Math.max(0, Math.min(Math.round(sectionSize.height), Math.round(sectionSize.height * 0.48)));
  const cssWidth = Math.max(0, Math.round(sectionSize.width));
  const shouldMount = enabled && cssWidth > 20 && skyHeight > 20;

  // Sync crisp DPR canvas dimensions strictly on layout change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !shouldMount) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const nextW = Math.max(1, Math.round(cssWidth * dpr));
    const nextH = Math.max(1, Math.round(skyHeight * dpr));
    if (canvas.width !== nextW || canvas.height !== nextH) {
      canvas.width = nextW;
      canvas.height = nextH;
    }
  }, [cssWidth, skyHeight, shouldMount]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !shouldMount) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let timerId = 0;
    let rafId = 0;
    let disposed = false;

    const clearCanvas = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };

    const stopAll = () => {
      if (timerId) {
        window.clearTimeout(timerId);
        timerId = 0;
      }
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      activeMeteorRef.current = null;
      clearCanvas();
    };

    if (!active) {
      stopAll();
      return () => {
        disposed = true;
        stopAll();
      };
    }

    const drawFrame = (nowMs: number) => {
      if (disposed || !activeRef.current) {
        stopAll();
        return;
      }

      const meteor = activeMeteorRef.current;
      if (!meteor) {
        rafId = 0;
        clearCanvas();
        return;
      }

      const elapsed = nowMs - meteor.startTimeMs;
      const rawT = elapsed / meteor.durationMs;

      if (rawT >= 1) {
        activeMeteorRef.current = null;
        rafId = 0;
        clearCanvas();
        scheduleNext(false);
        return;
      }

      const u = Math.max(0, rawT);
      const travelEase = 1 - Math.pow(1 - u, 1.32);

      // Smooth fade-in and natural trailing fade-out
      const fadeIn = smoothstep(0, 0.16, u);
      const fadeOut = 1 - smoothstep(0.56, 1, u);
      const alpha = meteor.peakOpacity * fadeIn * fadeOut;

      const curX = meteor.startX + (meteor.endX - meteor.startX) * travelEase;
      const curY = meteor.startY + (meteor.endY - meteor.startY) * travelEase;

      const dx = meteor.endX - meteor.startX;
      const dy = meteor.endY - meteor.startY;
      const totalDist = Math.hypot(dx, dy) || 1;
      const traveled = totalDist * travelEase;
      const ux = dx / totalDist;
      const uy = dy / totalDist;

      // Tail extends gently behind head and collapses cleanly at fade-out
      const tailGrow = smoothstep(0, 0.24, u);
      const tailShrink = 1 - 0.55 * smoothstep(0.65, 1, u);
      const tailLen = Math.min(traveled, meteor.tailMaxPx * tailGrow * tailShrink);

      const tailX = curX - ux * tailLen;
      const tailY = curY - uy * tailLen;

      const dpr = canvas.width / Math.max(1, sizeRef.current.width);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, sizeRef.current.width, skyHeight);

      if (alpha > 0.01 && tailLen > 1) {
        // Subtle warm-white -> soft gold tapering streak
        const perpX = -uy;
        const perpY = ux;
        const headHalfW = meteor.headRadiusPx * 0.72;
        const tailHalfW = 0.12;

        const tailGrad = ctx.createLinearGradient(tailX, tailY, curX, curY);
        tailGrad.addColorStop(0, 'rgba(253, 224, 155, 0)');
        tailGrad.addColorStop(0.55, `rgba(253, 230, 170, ${(alpha * 0.34).toFixed(3)})`);
        tailGrad.addColorStop(0.88, `rgba(255, 248, 228, ${(alpha * 0.72).toFixed(3)})`);
        tailGrad.addColorStop(1, `rgba(255, 253, 246, ${(alpha * 0.94).toFixed(3)})`);

        ctx.beginPath();
        ctx.moveTo(curX + perpX * headHalfW, curY + perpY * headHalfW);
        ctx.lineTo(tailX + perpX * tailHalfW, tailY + perpY * tailHalfW);
        ctx.lineTo(tailX - perpX * tailHalfW, tailY - perpY * tailHalfW);
        ctx.lineTo(curX - perpX * headHalfW, curY - perpY * headHalfW);
        ctx.closePath();
        ctx.fillStyle = tailGrad;
        ctx.fill();

        // Restrained soft golden micro-aura around the head (no oversized flare)
        const auraR = meteor.headRadiusPx * 2.8;
        const auraGrad = ctx.createRadialGradient(curX, curY, 0, curX, curY, auraR);
        auraGrad.addColorStop(0, `rgba(255, 253, 244, ${(alpha * 0.85).toFixed(3)})`);
        auraGrad.addColorStop(0.42, `rgba(253, 230, 170, ${(alpha * 0.28).toFixed(3)})`);
        auraGrad.addColorStop(1, 'rgba(253, 230, 170, 0)');

        ctx.beginPath();
        ctx.arc(curX, curY, auraR, 0, Math.PI * 2);
        ctx.fillStyle = auraGrad;
        ctx.fill();

        // Crisp warm-white star head pinpoint
        ctx.beginPath();
        ctx.arc(curX, curY, meteor.headRadiusPx * 0.78, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 254, 249, ${Math.min(1, alpha * 1.05).toFixed(3)})`;
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(drawFrame);
    };

    const scheduleNext = (isInitial: boolean) => {
      if (disposed || !activeRef.current) return;
      if (timerId) {
        window.clearTimeout(timerId);
        timerId = 0;
      }

      const delayMs = isInitial
        ? 1600 + Math.random() * 1200
        : 4800 + Math.random() * 6800 + (Math.random() < 0.28 ? 2400 : 0);

      timerId = window.setTimeout(() => {
        timerId = 0;
        if (disposed || !activeRef.current) return;

        const nowMs = performance.now();
        const next = pickNextMeteor({
          nowMs,
          variant,
          coverRect: coverRectRef.current,
          canvasWidth: sizeRef.current.width,
          canvasHeight: skyHeight,
          obstacles: obstaclesRef.current,
          lastZoneId: lastZoneRef.current,
          lastDirectionSign: lastDirRef.current,
        });

        if (next) {
          lastZoneRef.current = next.zoneId;
          lastDirRef.current = next.directionSign;
          activeMeteorRef.current = next;
          rafId = window.requestAnimationFrame(drawFrame);
        } else {
          scheduleNext(false);
        }
      }, delayMs);
    };

    scheduleNext(true);

    return () => {
      disposed = true;
      stopAll();
    };
  }, [active, shouldMount, variant, skyHeight]);

  if (!shouldMount) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="hero-shooting-stars-canvas"
      data-shooting-stars-active={active ? 'true' : 'false'}
      className="pointer-events-none select-none absolute inset-x-0 top-0"
      style={{
        width: `${cssWidth}px`,
        height: `${skyHeight}px`,
      }}
    />
  );
});
