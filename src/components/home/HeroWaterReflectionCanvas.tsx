import React, { useEffect, useRef } from 'react';

export interface CoverBoxRect {
  offsetX: number;
  offsetY: number;
  drawW: number;
  drawH: number;
}

export interface WaterPoolConfig {
  /** Normalized top of the water pool relative to the 1200x896 natural image height */
  poolTopRatio: number;
  /** Optional left/right edge inset feather to keep foreground flowers crisp (e.g. day theme roses) */
  featherSideMarginRatio?: number;
  /** Period tint for subtle surface light highlights */
  highlightColor: string;
  /** Highlight intensity 0..1 */
  highlightOpacity: number;
}

interface HeroWaterReflectionCanvasProps {
  assetUrl: string;
  coverRect: CoverBoxRect;
  poolConfig: WaterPoolConfig;
  active: boolean;
  filterCss?: string;
}

const MAX_BUFFER_WIDTH = 720;
const TARGET_FRAME_INTERVAL_MS = 34; // ~29fps: silky calm water at half the mobile GPU/battery cost
const EDGE_SOURCE_PAD_PX = 8;

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

/**
 * Renders calm, low-amplitude optical water ripples and gentle specular highlights
 * directly from the active mosque hero image's actual reflecting pool region.
 * Aligned strictly inside the rendered object-cover image box so architecture above
 * the waterline never moves or distorts.
 */
export function HeroWaterReflectionCanvas({
  assetUrl,
  coverRect,
  poolConfig,
  active,
  filterCss,
}: HeroWaterReflectionCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bitmapRef = useRef<HTMLImageElement | null>(null);
  const loadedUrlRef = useRef<string>('');
  const poolBufferRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(active);
  const configRef = useRef(poolConfig);
  const rectRef = useRef(coverRect);

  activeRef.current = active;
  configRef.current = poolConfig;
  rectRef.current = coverRect;

  const { offsetX, offsetY, drawW, drawH } = coverRect;
  const { poolTopRatio, featherSideMarginRatio = 0, highlightColor, highlightOpacity } = poolConfig;

  const poolTopPx = offsetY + drawH * poolTopRatio;
  const poolHeightPx = Math.max(0, offsetY + drawH - poolTopPx);

  // Build or rebuild offscreen feathered pool buffer whenever bitmap or pool bounds change
  const rebuildPoolBuffer = () => {
    const img = bitmapRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas || img.naturalWidth <= 0 || img.naturalHeight <= 0) return;

    const currentRect = rectRef.current;
    const cfg = configRef.current;
    const cWidth = Math.max(1, Math.round(currentRect.drawW));
    const cHeight = Math.max(1, Math.round(currentRect.drawH * (1 - cfg.poolTopRatio)));
    if (cWidth <= 2 || cHeight <= 2) return;

    const bufScale = Math.min(1, MAX_BUFFER_WIDTH / cWidth);
    const bufW = Math.max(64, Math.round(cWidth * bufScale));
    const bufH = Math.max(24, Math.round(cHeight * bufScale));

    // Resize visible canvas (capped at 1.5 DPR for crisp Retina water without excessive fill-rate)
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const visW = Math.min(Math.round(cWidth * dpr), 1080);
    const visH = Math.max(24, Math.round(cHeight * (visW / cWidth)));
    if (canvas.width !== visW || canvas.height !== visH) {
      canvas.width = visW;
      canvas.height = visH;
    }

    const buf = poolBufferRef.current ?? document.createElement('canvas');
    buf.width = bufW + EDGE_SOURCE_PAD_PX * 2;
    buf.height = bufH;
    const bctx = buf.getContext('2d');
    if (!bctx) return;

    const natW = img.naturalWidth;
    const natH = img.naturalHeight;
    const srcY = Math.floor(natH * cfg.poolTopRatio);
    const srcH = Math.max(1, natH - srcY);

    bctx.globalCompositeOperation = 'source-over';
    bctx.clearRect(0, 0, buf.width, bufH);
    // Draw with small horizontal bleed margin so wave displacements never expose transparent seams
    bctx.drawImage(
      img,
      0,
      srcY,
      natW,
      srcH,
      EDGE_SOURCE_PAD_PX,
      0,
      bufW,
      bufH
    );

    // Fill left/right 8px pad cleanly by extending edge columns
    bctx.drawImage(buf, EDGE_SOURCE_PAD_PX, 0, 2, bufH, 0, 0, EDGE_SOURCE_PAD_PX, bufH);
    bctx.drawImage(
      buf,
      EDGE_SOURCE_PAD_PX + bufW - 2,
      0,
      2,
      bufH,
      EDGE_SOURCE_PAD_PX + bufW,
      0,
      EDGE_SOURCE_PAD_PX,
      bufH
    );

    // Feather the upper waterline rim (~14% of pool band height) so stone coping never wobbles
    bctx.globalCompositeOperation = 'destination-in';
    const topMask = bctx.createLinearGradient(0, 0, 0, Math.max(8, Math.round(bufH * 0.16)));
    topMask.addColorStop(0, 'rgba(255,255,255,0)');
    topMask.addColorStop(0.55, 'rgba(255,255,255,0.65)');
    topMask.addColorStop(1, 'rgba(255,255,255,1)');
    bctx.fillStyle = topMask;
    bctx.fillRect(0, 0, buf.width, Math.ceil(bufH * 0.16));

    // Fill bottom opaque under mask so only top rim & optional rose corners feather
    bctx.fillStyle = 'rgba(255,255,255,1)';
    bctx.fillRect(0, Math.ceil(bufH * 0.16), buf.width, bufH);

    // Optional side corner feather for foreground gardens (e.g. daytime pink/purple roses)
    const sideMargin = cfg.featherSideMarginRatio ?? 0;
    if (sideMargin > 0) {
      const marginW = Math.round(bufW * sideMargin);
      const leftGrad = bctx.createLinearGradient(EDGE_SOURCE_PAD_PX, 0, EDGE_SOURCE_PAD_PX + marginW, 0);
      leftGrad.addColorStop(0, 'rgba(255,255,255,0)');
      leftGrad.addColorStop(0.4, 'rgba(255,255,255,0.22)');
      leftGrad.addColorStop(1, 'rgba(255,255,255,1)');
      bctx.fillStyle = leftGrad;
      bctx.fillRect(0, 0, EDGE_SOURCE_PAD_PX + marginW, bufH);

      const rightStart = EDGE_SOURCE_PAD_PX + bufW - marginW;
      const rightGrad = bctx.createLinearGradient(rightStart, 0, EDGE_SOURCE_PAD_PX + bufW, 0);
      rightGrad.addColorStop(0, 'rgba(255,255,255,1)');
      rightGrad.addColorStop(0.6, 'rgba(255,255,255,0.22)');
      rightGrad.addColorStop(1, 'rgba(255,255,255,0)');
      bctx.fillStyle = rightGrad;
      bctx.fillRect(rightStart, 0, marginW + EDGE_SOURCE_PAD_PX, bufH);
    }

    bctx.globalCompositeOperation = 'source-over';
    poolBufferRef.current = buf;
  };

  // Load bitmap (reuses offline/preloaded browser cache)
  useEffect(() => {
    if (!assetUrl) return;
    if (loadedUrlRef.current === assetUrl && bitmapRef.current) {
      rebuildPoolBuffer();
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      if (cancelled) return;
      bitmapRef.current = img;
      loadedUrlRef.current = assetUrl;
      rebuildPoolBuffer();
    };
    img.src = assetUrl;
    if (img.complete && img.naturalWidth > 0) {
      bitmapRef.current = img;
      loadedUrlRef.current = assetUrl;
      rebuildPoolBuffer();
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assetUrl, poolTopRatio, featherSideMarginRatio]);

  // Rebuild scaled buffer smoothly when container aspect or size changes
  useEffect(() => {
    if (bitmapRef.current) {
      rebuildPoolBuffer();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawW, drawH]);

  // Calm optical wave scanline loop (~29fps when active & visible)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!active) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let rafId = 0;
    let lastDrawNow = 0;
    let simTimeSec = 0;

    const render = (now: number) => {
      if (!activeRef.current) return;

      if (lastDrawNow !== 0 && now - lastDrawNow < TARGET_FRAME_INTERVAL_MS) {
        rafId = window.requestAnimationFrame(render);
        return;
      }

      const rawDt = lastDrawNow === 0 ? 0.033 : Math.min(0.06, (now - lastDrawNow) / 1000);
      lastDrawNow = now;
      simTimeSec += rawDt;

      const buf = poolBufferRef.current;
      const visW = canvas.width;
      const visH = canvas.height;

      if (!buf || buf.width <= EDGE_SOURCE_PAD_PX * 2 || visW <= 2 || visH <= 2) {
        rafId = window.requestAnimationFrame(render);
        return;
      }

      const bufActiveW = buf.width - EDGE_SOURCE_PAD_PX * 2;
      const bufH = buf.height;

      ctx.clearRect(0, 0, visW, visH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'medium';

      const stripCount = Math.min(92, Math.max(48, Math.floor(visH / 2.2)));
      const srcStripH = bufH / stripCount;
      const destStripH = visH / stripCount;

      for (let i = 0; i < stripCount; i++) {
        const depth = (i + 0.5) / stripCount;
        // Perspective ramp: zero wave directly at the stone rim, gently expanding downward
        const ramp = Math.pow(depth, 0.92);

        // Irrational frequency ratios prevent visible looping or mechanical rhythm
        const w1 = Math.sin(depth * 24 - simTimeSec * 0.95);
        const w2 = Math.sin(depth * 43 + simTimeSec * 0.67);
        const w3 = Math.cos(depth * 69 - simTimeSec * 1.38);

        const maxShift = Math.min(5.2, visW * 0.0055);
        const dx = (w1 * 0.52 + w2 * 0.31 + w3 * 0.17) * maxShift * ramp;

        // Subtle vertical optical compression shimmer (< 1px amplitude)
        const syOffset = Math.cos(depth * 31 - simTimeSec * 0.85) * 0.65 * ramp;
        const sy = Math.max(0, Math.min(bufH - srcStripH, i * srcStripH + syOffset));

        // Sample slightly inside padded buffer so dx shifts never show transparent edges
        const sx = EDGE_SOURCE_PAD_PX - (dx / visW) * bufActiveW;

        ctx.drawImage(
          buf,
          sx,
          sy,
          bufActiveW,
          Math.max(1, srcStripH + 0.4),
          0,
          i * destStripH,
          visW,
          destStripH + 0.85
        );
      }

      // Gentle specular reflection highlight streaks across central dome/arch pool corridor
      const cfg = configRef.current;
      if (cfg.highlightOpacity > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const shimmerBands = [0.24, 0.44, 0.64, 0.82];
        for (let b = 0; b < shimmerBands.length; b++) {
          const bandY = visH * shimmerBands[b];
          const phase = simTimeSec * (0.55 + b * 0.13) + b * 1.9;
          const driftX = Math.sin(phase) * (visW * 0.035);
          const bandAlpha =
            cfg.highlightOpacity * (0.045 + 0.038 * (0.5 + 0.5 * Math.sin(phase * 1.3)));
          const bandHalfW = visW * (0.19 - b * 0.015);
          const cx = visW * 0.5 + driftX;

          const grad = ctx.createLinearGradient(cx - bandHalfW, bandY, cx + bandHalfW, bandY);
          grad.addColorStop(0, 'rgba(255,255,255,0)');
          grad.addColorStop(0.5, cfg.highlightColor);
          grad.addColorStop(1, 'rgba(255,255,255,0)');

          ctx.globalAlpha = clamp01(bandAlpha);
          ctx.fillStyle = grad;
          ctx.fillRect(cx - bandHalfW, bandY - 1.2, bandHalfW * 2, 2.4);
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [active, highlightColor, highlightOpacity]);

  if (!active || poolHeightPx <= 2 || drawW <= 2) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none select-none absolute"
      style={{
        left: `${offsetX}px`,
        top: `${poolTopPx}px`,
        width: `${drawW}px`,
        height: `${poolHeightPx}px`,
        filter: filterCss,
      }}
    />
  );
}
