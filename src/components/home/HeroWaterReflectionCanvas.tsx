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

export interface WaterCanvasDiagnostics {
  mounted: boolean;
  running: boolean;
  renderer: 'webgl' | '2d' | 'none';
  cssWidth: number;
  cssHeight: number;
  bufferWidth: number;
  bufferHeight: number;
  frameCount: number;
  lastFrameTimestamp: number;
}

interface HeroWaterReflectionCanvasProps {
  assetUrl: string;
  coverRect: CoverBoxRect;
  poolConfig: WaterPoolConfig;
  active: boolean;
  filterCss?: string;
  onDiagnostics?: (stats: WaterCanvasDiagnostics) => void;
}

const TARGET_FRAME_INTERVAL_MS = 33; // ~30fps calm natural water ripples with low mobile battery draw
const MAX_BUFFER_WIDTH = 720;
const EDGE_SOURCE_PAD_PX = 16;

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  v_uv.y = 1.0 - v_uv.y;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision mediump float;
uniform sampler2D u_tex;
uniform float u_time;
uniform float u_poolTop;
uniform float u_sideMargin;
uniform vec3 u_highlightColor;
uniform float u_highlightOpacity;
varying vec2 v_uv;

void main() {
  vec2 p = v_uv;

  // Keep stone coping edge at top of pool crisp & stationary
  float topEdgeFade = smoothstep(0.0, 0.08, p.y);
  float topWaveRamp = smoothstep(0.02, 0.24, p.y);
  float sideMask = 1.0;
  if (u_sideMargin > 0.001) {
    sideMask = smoothstep(0.0, u_sideMargin, p.x) * smoothstep(0.0, u_sideMargin, 1.0 - p.x);
  }
  float ampMask = (0.34 + 0.66 * topWaveRamp) * smoothstep(0.0, 0.045, p.y) * sideMask;

  float t = u_time;

  // Multi-directional calm traveling surface ripples (2D horizontal & vertical refraction)
  float w1 = sin(p.x * 16.5 + p.y * 36.0 - t * 1.55);
  float w2 = sin(p.x * -23.0 + p.y * 56.0 - t * 1.18);
  float w3 = cos(p.x * 35.0 + p.y * 86.0 + t * 1.85);
  float w4 = sin(p.x * -10.5 + p.y * 24.0 + t * 0.92);

  float waveX = w1 * 0.42 + w2 * 0.28 + w3 * 0.16 + w4 * 0.14;
  float waveY = cos(p.x * 13.5 + p.y * 44.0 - t * 1.38) * 0.56
              + sin(p.x * -29.0 + p.y * 74.0 + t * 1.68) * 0.44;

  float du = waveX * 0.0115 * ampMask;
  float dv = waveY * 0.0195 * ampMask;

  float texX = clamp(p.x + du, 0.001, 0.999);
  float texY = clamp(mix(u_poolTop, 1.0, p.y) + dv * (1.0 - u_poolTop), u_poolTop, 0.9985);

  vec4 color = texture2D(u_tex, vec2(texX, texY));

  // Subtle surface contrast modulation + sunlit/moonlit wave-crest highlights
  float slopeContrast = (w1 * 0.55 + w2 * 0.45) * 0.055 * ampMask;
  float crest = max(0.0, w1 * 0.48 + w2 * 0.34 + w3 * 0.18);
  float shimmer = pow(crest, 2.1) * u_highlightOpacity * 0.32 * ampMask;

  vec3 lit = color.rgb * (1.0 + slopeContrast) + u_highlightColor * shimmer;
  float outAlpha = color.a * topEdgeFade * sideMask;
  gl_FragColor = vec4(clamp(lit, 0.0, 1.0) * outAlpha, outAlpha);
}
`;

function parseRgbaColor(cssColor: string): [number, number, number] {
  const match = /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(cssColor);
  if (!match) return [0.85, 0.94, 1.0];
  return [
    Math.min(1, Math.max(0, Number(match[1]) / 255)),
    Math.min(1, Math.max(0, Number(match[2]) / 255)),
    Math.min(1, Math.max(0, Number(match[3]) / 255)),
  ];
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/**
 * Renders genuine, calm 2D optical water ripples directly over the mosque hero's
 * reflecting pool region using a zero-dependency WebGL fragment displacement shader
 * (with a 2D Canvas strip fallback if WebGL is unavailable).
 */
export function HeroWaterReflectionCanvas({
  assetUrl,
  coverRect,
  poolConfig,
  active,
  filterCss,
  onDiagnostics,
}: HeroWaterReflectionCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bitmapRef = useRef<HTMLImageElement | null>(null);
  const loadedUrlRef = useRef<string>('');
  const poolBufferRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(active);
  const configRef = useRef(poolConfig);
  const rectRef = useRef(coverRect);
  const onDiagnosticsRef = useRef(onDiagnostics);

  activeRef.current = active;
  configRef.current = poolConfig;
  rectRef.current = coverRect;
  onDiagnosticsRef.current = onDiagnostics;

  const { offsetX, offsetY, drawW, drawH } = coverRect;
  const { poolTopRatio, featherSideMarginRatio = 0, highlightColor, highlightOpacity } = poolConfig;

  const poolTopPx = offsetY + drawH * poolTopRatio;
  const poolHeightPx = Math.max(0, offsetY + drawH - poolTopPx);

  // Helper to ensure canvas backing resolution tracks visible layout smoothly
  const syncCanvasDimensions = () => {
    const canvas = canvasRef.current;
    if (!canvas) return { visW: 0, visH: 0 };
    const currentRect = rectRef.current;
    const cfg = configRef.current;
    const cWidth = Math.max(1, Math.round(currentRect.drawW));
    const cHeight = Math.max(1, Math.round(currentRect.drawH * (1 - cfg.poolTopRatio)));
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const visW = Math.min(Math.round(cWidth * dpr), 1200);
    const visH = Math.max(24, Math.round(cHeight * (visW / cWidth)));
    if (canvas.width !== visW || canvas.height !== visH) {
      canvas.width = visW;
      canvas.height = visH;
    }
    return { visW, visH };
  };

  // Fallback 2D buffer builder (only used when WebGL is unavailable)
  const rebuild2DPoolBuffer = () => {
    const img = bitmapRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas || img.naturalWidth <= 0 || img.naturalHeight <= 0) return;

    const currentRect = rectRef.current;
    const cfg = configRef.current;
    const cWidth = Math.max(1, Math.round(currentRect.drawW));
    const cHeight = Math.max(1, Math.round(currentRect.drawH * (1 - cfg.poolTopRatio)));
    if (cWidth <= 2 || cHeight <= 2) return;

    syncCanvasDimensions();

    const bufScale = Math.min(1, MAX_BUFFER_WIDTH / cWidth);
    const bufW = Math.max(64, Math.round(cWidth * bufScale));
    const bufH = Math.max(24, Math.round(cHeight * bufScale));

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
    bctx.drawImage(img, 0, srcY, natW, srcH, EDGE_SOURCE_PAD_PX, 0, bufW, bufH);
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

    const featherH = Math.max(6, Math.round(bufH * 0.08));
    bctx.globalCompositeOperation = 'destination-in';
    const topMask = bctx.createLinearGradient(0, 0, 0, featherH);
    topMask.addColorStop(0, 'rgba(255,255,255,0)');
    topMask.addColorStop(1, 'rgba(255,255,255,1)');
    bctx.fillStyle = topMask;
    bctx.fillRect(0, 0, buf.width, featherH);
    bctx.fillStyle = 'rgba(255,255,255,1)';
    bctx.fillRect(0, featherH, buf.width, bufH);
    bctx.globalCompositeOperation = 'source-over';
    poolBufferRef.current = buf;
  };

  // Load/decode active mosque bitmap
  useEffect(() => {
    if (!assetUrl) return;
    if (loadedUrlRef.current === assetUrl && bitmapRef.current) {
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
    };
    img.src = assetUrl;
    if (img.complete && img.naturalWidth > 0) {
      bitmapRef.current = img;
      loadedUrlRef.current = assetUrl;
    }

    return () => {
      cancelled = true;
    };
  }, [assetUrl]);

  const hasCanvas = active && poolHeightPx > 2 && drawW > 2;

  // Main render lifecycle: WebGL 2D water displacement shader + 2D Canvas fallback
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !hasCanvas) {
      onDiagnosticsRef.current?.({
        mounted: Boolean(canvas && hasCanvas),
        running: false,
        renderer: 'none',
        cssWidth: Math.round(rectRef.current.drawW),
        cssHeight: Math.round(rectRef.current.drawH * (1 - configRef.current.poolTopRatio)),
        bufferWidth: canvas?.width ?? 0,
        bufferHeight: canvas?.height ?? 0,
        frameCount: 0,
        lastFrameTimestamp: 0,
      });
      return;
    }

    syncCanvasDimensions();

    // Try WebGL shader first for true 2D per-pixel wave distortion & surface shimmer
    const gl =
      (canvas.getContext('webgl', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        powerPreference: 'low-power',
      }) as WebGLRenderingContext | null) ??
      (canvas.getContext('experimental-webgl', {
        alpha: true,
        premultipliedAlpha: true,
      }) as WebGLRenderingContext | null);

    if (gl) {
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      const program = vs && fs ? gl.createProgram() : null;

      if (vs && fs && program) {
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);

        if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
          gl.useProgram(program);

          const quadBuf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
          gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
            gl.STATIC_DRAW
          );

          const aPos = gl.getAttribLocation(program, 'a_pos');
          gl.enableVertexAttribArray(aPos);
          gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

          const tex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

          const uTex = gl.getUniformLocation(program, 'u_tex');
          const uTime = gl.getUniformLocation(program, 'u_time');
          const uPoolTop = gl.getUniformLocation(program, 'u_poolTop');
          const uSideMargin = gl.getUniformLocation(program, 'u_sideMargin');
          const uHighlightColor = gl.getUniformLocation(program, 'u_highlightColor');
          const uHighlightOpacity = gl.getUniformLocation(program, 'u_highlightOpacity');

          gl.uniform1i(uTex, 0);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

          let uploadedImg: HTMLImageElement | null = null;
          let rafId = 0;
          let lastDrawNow = 0;
          let simTimeSec = 0;
          let frameCount = 0;
          let lastReportAt = 0;

          const renderWebGL = (now: number) => {
            if (!activeRef.current) return;

            if (lastDrawNow !== 0 && now - lastDrawNow < TARGET_FRAME_INTERVAL_MS) {
              rafId = window.requestAnimationFrame(renderWebGL);
              return;
            }

            const rawDt =
              lastDrawNow === 0 ? 0.033 : Math.min(0.06, (now - lastDrawNow) / 1000);
            lastDrawNow = now;
            simTimeSec += rawDt;

            const img = bitmapRef.current;
            if (
              !img ||
              loadedUrlRef.current !== assetUrl ||
              !img.complete ||
              img.naturalWidth <= 0
            ) {
              rafId = window.requestAnimationFrame(renderWebGL);
              return;
            }

            if (uploadedImg !== img) {
              gl.bindTexture(gl.TEXTURE_2D, tex);
              gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
              uploadedImg = img;
            }

            const { visW, visH } = syncCanvasDimensions();
            gl.viewport(0, 0, visW, visH);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);

            const cfg = configRef.current;
            const rgb = parseRgbaColor(cfg.highlightColor);

            gl.uniform1f(uTime, simTimeSec);
            gl.uniform1f(uPoolTop, cfg.poolTopRatio);
            gl.uniform1f(uSideMargin, cfg.featherSideMarginRatio ?? 0);
            gl.uniform3f(uHighlightColor, rgb[0], rgb[1], rgb[2]);
            gl.uniform1f(uHighlightOpacity, cfg.highlightOpacity);

            gl.drawArrays(gl.TRIANGLES, 0, 6);
            frameCount += 1;

            if (onDiagnosticsRef.current && now - lastReportAt >= 450) {
              lastReportAt = now;
              onDiagnosticsRef.current({
                mounted: true,
                running: true,
                renderer: 'webgl',
                cssWidth: Math.round(rectRef.current.drawW),
                cssHeight: Math.round(rectRef.current.drawH * (1 - cfg.poolTopRatio)),
                bufferWidth: visW,
                bufferHeight: visH,
                frameCount,
                lastFrameTimestamp: Date.now(),
              });
            }

            rafId = window.requestAnimationFrame(renderWebGL);
          };

          rafId = window.requestAnimationFrame(renderWebGL);
          return () => {
            window.cancelAnimationFrame(rafId);
            if (tex) gl.deleteTexture(tex);
            if (quadBuf) gl.deleteBuffer(quadBuf);
            gl.deleteProgram(program);
            gl.deleteShader(vs);
            gl.deleteShader(fs);
          };
        }
      }
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      if (program) gl.deleteProgram(program);
    }

    // 2D Canvas fallback (if WebGL context is unavailable)
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    rebuild2DPoolBuffer();

    let rafId = 0;
    let lastDrawNow = 0;
    let simTimeSec = 0;
    let frameCount = 0;
    let lastReportAt = 0;

    const render2D = (now: number) => {
      if (!activeRef.current) return;

      if (lastDrawNow !== 0 && now - lastDrawNow < TARGET_FRAME_INTERVAL_MS) {
        rafId = window.requestAnimationFrame(render2D);
        return;
      }

      const rawDt = lastDrawNow === 0 ? 0.033 : Math.min(0.06, (now - lastDrawNow) / 1000);
      lastDrawNow = now;
      simTimeSec += rawDt;

      if (!poolBufferRef.current || poolBufferRef.current.width <= EDGE_SOURCE_PAD_PX * 2) {
        rebuild2DPoolBuffer();
      }

      const buf = poolBufferRef.current;
      const visW = canvas.width;
      const visH = canvas.height;
      if (!buf || visW <= 2 || visH <= 2) {
        rafId = window.requestAnimationFrame(render2D);
        return;
      }

      frameCount += 1;
      const bufActiveW = buf.width - EDGE_SOURCE_PAD_PX * 2;
      const bufH = buf.height;

      ctx.clearRect(0, 0, visW, visH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'medium';

      const stripCount = Math.min(96, Math.max(52, Math.floor(visH / 2)));
      const srcStripH = bufH / stripCount;
      const destStripH = visH / stripCount;

      for (let i = 0; i < stripCount; i++) {
        const depth = (i + 0.5) / stripCount;
        const ramp = 0.25 + 0.75 * Math.pow(depth, 0.7);
        const w1 = Math.sin(depth * 24 - simTimeSec * 1.55);
        const w2 = Math.sin(depth * 42 + simTimeSec * 1.15);
        const maxShift = Math.min(13, Math.max(6, visW * 0.014));
        const dx = (w1 * 0.62 + w2 * 0.38) * maxShift * ramp * Math.min(1, depth * 12);
        const syOffset = Math.cos(depth * 30 - simTimeSec * 1.35) * 1.6 * ramp;
        const sy = Math.max(0, Math.min(bufH - srcStripH, i * srcStripH + syOffset));
        const sx = EDGE_SOURCE_PAD_PX - (dx / visW) * bufActiveW;

        ctx.drawImage(
          buf,
          sx,
          sy,
          bufActiveW,
          Math.max(1, srcStripH + 0.5),
          0,
          i * destStripH,
          visW,
          destStripH + 0.9
        );
      }

      const cfg = configRef.current;
      if (cfg.highlightOpacity > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const shimmerBands = [0.16, 0.32, 0.48, 0.66, 0.84];
        for (let b = 0; b < shimmerBands.length; b++) {
          const bandY = visH * shimmerBands[b];
          const phase = simTimeSec * (1.05 + b * 0.19) + b * 1.65;
          const driftX = Math.sin(phase) * (visW * 0.06);
          const bandAlpha = cfg.highlightOpacity * (0.14 + 0.12 * (0.5 + 0.5 * Math.sin(phase)));
          const bandHalfW = visW * (0.26 - b * 0.014);
          const cx = visW * 0.5 + driftX;

          const grad = ctx.createLinearGradient(cx - bandHalfW, bandY, cx + bandHalfW, bandY);
          grad.addColorStop(0, 'rgba(255,255,255,0)');
          grad.addColorStop(0.5, cfg.highlightColor);
          grad.addColorStop(1, 'rgba(255,255,255,0)');

          ctx.globalAlpha = clamp01(bandAlpha);
          ctx.fillStyle = grad;
          ctx.fillRect(cx - bandHalfW, bandY - 1.8, bandHalfW * 2, 3.6);
        }
        ctx.restore();
      }

      if (onDiagnosticsRef.current && now - lastReportAt >= 450) {
        lastReportAt = now;
        onDiagnosticsRef.current({
          mounted: true,
          running: true,
          renderer: '2d',
          cssWidth: Math.round(rectRef.current.drawW),
          cssHeight: Math.round(rectRef.current.drawH * (1 - cfg.poolTopRatio)),
          bufferWidth: visW,
          bufferHeight: visH,
          frameCount,
          lastFrameTimestamp: Date.now(),
        });
      }

      rafId = window.requestAnimationFrame(render2D);
    };

    rafId = window.requestAnimationFrame(render2D);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasCanvas, assetUrl]);

  if (!active || poolHeightPx <= 2 || drawW <= 2) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="hero-water-reflection-canvas"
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
