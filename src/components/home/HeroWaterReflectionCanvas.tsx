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
  /** Optional left/right edge inset feather to keep foreground flowers/coping crisp */
  featherSideMarginRatio?: number;
  /** Optional bottom-corner guard to keep foreground roses (day theme) 100% static */
  maskBottomCorners?: boolean;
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
  /** Whether RAF water motion is currently active (pauses cleanly offscreen without unmounting GL) */
  active: boolean;
  /** Whether water animation is enabled in Settings / OS reduced-motion */
  enabled?: boolean;
  filterCss?: string;
  onDiagnostics?: (stats: WaterCanvasDiagnostics) => void;
}

const TARGET_FRAME_INTERVAL_MS = 33; // ~30fps calm natural water ripples
const MAX_BUFFER_WIDTH = 720;
const EDGE_SOURCE_PAD_PX = 16;

interface ParsedColorFilter {
  brightness: number;
  contrast: number;
  saturate: number;
  sepia: number;
  hueRad: number;
}

function parseCssFilter(filterCss?: string): ParsedColorFilter {
  const result: ParsedColorFilter = {
    brightness: 1,
    contrast: 1,
    saturate: 1,
    sepia: 0,
    hueRad: 0,
  };
  if (!filterCss) return result;

  const b = /brightness\(\s*([\d.]+)\s*\)/i.exec(filterCss);
  if (b) result.brightness = Number(b[1]) || 1;

  const c = /contrast\(\s*([\d.]+)\s*\)/i.exec(filterCss);
  if (c) result.contrast = Number(c[1]) || 1;

  const s = /saturate\(\s*([\d.]+)\s*\)/i.exec(filterCss);
  if (s) result.saturate = Number(s[1]) || 1;

  const sep = /sepia\(\s*([\d.]+)\s*\)/i.exec(filterCss);
  if (sep) result.sepia = Math.min(1, Math.max(0, Number(sep[1]) || 0));

  const hue = /hue-rotate\(\s*([-\d.]+)\s*deg\s*\)/i.exec(filterCss);
  if (hue) result.hueRad = ((Number(hue[1]) || 0) * Math.PI) / 180;

  return result;
}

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
uniform float u_maskBottomCorners;
uniform vec3 u_highlightColor;
uniform float u_highlightOpacity;
uniform float u_brightness;
uniform float u_contrast;
uniform float u_saturate;
uniform float u_sepia;
uniform float u_hueCos;
uniform float u_hueSin;
varying vec2 v_uv;

vec3 applyCssFilter(vec3 rgb) {
  rgb *= u_brightness;
  rgb = (rgb - 0.5) * u_contrast + 0.5;

  float luma = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
  rgb = mix(vec3(luma), rgb, u_saturate);

  if (u_sepia > 0.001) {
    vec3 sep = vec3(
      dot(rgb, vec3(0.393, 0.769, 0.189)),
      dot(rgb, vec3(0.349, 0.686, 0.168)),
      dot(rgb, vec3(0.272, 0.534, 0.131))
    );
    rgb = mix(rgb, sep, u_sepia);
  }

  if (abs(u_hueSin) > 0.001 || u_hueCos < 0.9999) {
    mat3 hueMat = mat3(
      0.213 + u_hueCos * 0.787 - u_hueSin * 0.213, 0.213 - u_hueCos * 0.213 + u_hueSin * 0.143, 0.213 - u_hueCos * 0.213 - u_hueSin * 0.787,
      0.715 - u_hueCos * 0.715 - u_hueSin * 0.715, 0.715 + u_hueCos * 0.285 + u_hueSin * 0.140, 0.715 - u_hueCos * 0.715 + u_hueSin * 0.715,
      0.072 - u_hueCos * 0.072 + u_hueSin * 0.928, 0.072 - u_hueCos * 0.072 - u_hueSin * 0.283, 0.072 + u_hueCos * 0.928 + u_hueSin * 0.072
    );
    rgb = hueMat * rgb;
  }

  return clamp(rgb, 0.0, 1.0);
}

void main() {
  vec2 p = v_uv;

  // Keep top stone coping strictly sharp & stationary
  float topEdgeFade = smoothstep(0.0, 0.065, p.y);
  float topWaveRamp = smoothstep(0.02, 0.28, p.y);

  // Guard diagonal side coping & foreground flowers/roses cleanly
  float sideMask = 1.0;
  if (u_sideMargin > 0.001) {
    sideMask = smoothstep(0.0, u_sideMargin, p.x) * smoothstep(0.0, u_sideMargin, 1.0 - p.x);
  } else {
    float diagLeft = smoothstep(0.0, 0.075, p.x + p.y * 0.14);
    float diagRight = smoothstep(0.0, 0.075, (1.0 - p.x) + p.y * 0.14);
    sideMask = diagLeft * diagRight;
  }

  if (u_maskBottomCorners > 0.5) {
    float bl = length(vec2((p.x) / 0.22, (1.0 - p.y) / 0.76));
    float br = length(vec2((1.0 - p.x) / 0.20, (1.0 - p.y) / 0.78));
    sideMask *= smoothstep(0.85, 1.15, bl) * smoothstep(0.85, 1.15, br);
  }

  float ampMask = (0.3 + 0.7 * topWaveRamp) * topEdgeFade * sideMask;

  float t = u_time;

  // Calm, gentle low-amplitude natural breeze ripples (never stormy/boiling)
  float w1 = sin(p.x * 14.0 + p.y * 30.0 - t * 1.15);
  float w2 = sin(p.x * -19.5 + p.y * 48.0 - t * 0.88);
  float w3 = cos(p.x * 28.0 + p.y * 72.0 + t * 1.32);
  float w4 = sin(p.x * -9.0 + p.y * 22.0 + t * 0.68);

  float waveX = w1 * 0.44 + w2 * 0.28 + w3 * 0.14 + w4 * 0.14;
  float waveY = cos(p.x * 11.5 + p.y * 36.0 - t * 0.98) * 0.58
              + sin(p.x * -24.0 + p.y * 62.0 + t * 1.24) * 0.42;

  float du = waveX * 0.0046 * ampMask;
  float dv = waveY * 0.0072 * ampMask;

  float texX = clamp(p.x + du, 0.001, 0.999);
  float texY = clamp(mix(u_poolTop, 1.0, p.y) + dv * (1.0 - u_poolTop), u_poolTop, 0.9985);

  vec4 raw = texture2D(u_tex, vec2(texX, texY));
  vec3 filteredRgb = applyCssFilter(raw.rgb);

  // Subtle surface contrast modulation + soft sunlit/moonlit highlights
  float slopeContrast = (w1 * 0.55 + w2 * 0.45) * 0.028 * ampMask;
  float crest = max(0.0, w1 * 0.5 + w2 * 0.34 + w3 * 0.16);
  float shimmer = pow(crest, 2.3) * u_highlightOpacity * 0.18 * ampMask;

  vec3 lit = filteredRgb * (1.0 + slopeContrast) + u_highlightColor * shimmer;
  float outAlpha = raw.a * topEdgeFade * sideMask;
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
 * Renders calm, low-amplitude 2D optical water ripples strictly inside the mosque
 * foreground reflecting pool. Preserves the WebGL framebuffer & sim time across
 * scroll pause/resume and bakes image color grading inside the shader (zero CSS filter)
 * to eliminate iOS/Android flicker and compositing lag.
 */
export const HeroWaterReflectionCanvas = React.memo(function HeroWaterReflectionCanvas({
  assetUrl,
  coverRect,
  poolConfig,
  active,
  enabled = true,
  filterCss,
  onDiagnostics,
}: HeroWaterReflectionCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bitmapRef = useRef<HTMLImageElement | null>(null);
  const loadedUrlRef = useRef<string>('');
  const poolBufferRef = useRef<HTMLCanvasElement | null>(null);
  const poolBufferKeyRef = useRef<string>('');
  const simTimeRef = useRef<number>(0);

  const activeRef = useRef(active);
  const configRef = useRef(poolConfig);
  const rectRef = useRef(coverRect);
  const filterCssRef = useRef(filterCss);
  const onDiagnosticsRef = useRef(onDiagnostics);
  const wakeRendererRef = useRef<(() => void) | null>(null);

  activeRef.current = active;
  configRef.current = poolConfig;
  rectRef.current = coverRect;
  filterCssRef.current = filterCss;
  onDiagnosticsRef.current = onDiagnostics;

  const { offsetX, offsetY, drawW, drawH } = coverRect;
  const { poolTopRatio } = poolConfig;

  const poolTopPx = offsetY + drawH * poolTopRatio;
  const poolHeightPx = Math.max(0, offsetY + drawH - poolTopPx);
  const shouldMountCanvas = enabled && poolHeightPx > 2 && drawW > 2;

  // Sync backing buffer dimensions ONLY when layout/pool box actually changes (never inside RAF)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !shouldMountCanvas) return;

    const cWidth = Math.max(1, Math.round(drawW));
    const cHeight = Math.max(1, Math.round(drawH * (1 - poolTopRatio)));
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const visW = Math.min(Math.round(cWidth * dpr), 1080);
    const visH = Math.max(24, Math.round(cHeight * (visW / cWidth)));

    if (canvas.width !== visW || canvas.height !== visH) {
      canvas.width = visW;
      canvas.height = visH;
      poolBufferKeyRef.current = '';
      wakeRendererRef.current?.();
    }
  }, [drawW, drawH, poolTopRatio, shouldMountCanvas]);

  // Wake renderer cleanly when paused->resumed or filter changes
  useEffect(() => {
    if (shouldMountCanvas) {
      wakeRendererRef.current?.();
    }
  }, [active, filterCss, poolConfig.highlightColor, poolConfig.highlightOpacity, shouldMountCanvas]);

  // Load/decode active mosque bitmap
  useEffect(() => {
    if (!assetUrl) return;
    if (loadedUrlRef.current === assetUrl && bitmapRef.current) {
      wakeRendererRef.current?.();
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    const onReady = () => {
      if (cancelled) return;
      bitmapRef.current = img;
      loadedUrlRef.current = assetUrl;
      poolBufferKeyRef.current = '';
      wakeRendererRef.current?.();
    };
    img.onload = onReady;
    img.src = assetUrl;
    if (img.complete && img.naturalWidth > 0) {
      onReady();
    }

    return () => {
      cancelled = true;
    };
  }, [assetUrl]);

  // Main render lifecycle: WebGL 2D water displacement shader + 2D Canvas fallback
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !shouldMountCanvas) {
      onDiagnosticsRef.current?.({
        mounted: false,
        running: false,
        renderer: 'none',
        cssWidth: Math.round(rectRef.current.drawW),
        cssHeight: Math.round(rectRef.current.drawH * (1 - configRef.current.poolTopRatio)),
        bufferWidth: 0,
        bufferHeight: 0,
        frameCount: 0,
        lastFrameTimestamp: 0,
      });
      return;
    }

    const rebuild2DPoolBuffer = () => {
      const img = bitmapRef.current;
      if (!img || img.naturalWidth <= 0 || img.naturalHeight <= 0) return;

      const currentRect = rectRef.current;
      const cfg = configRef.current;
      const cWidth = Math.max(1, Math.round(currentRect.drawW));
      const cHeight = Math.max(1, Math.round(currentRect.drawH * (1 - cfg.poolTopRatio)));
      if (cWidth <= 2 || cHeight <= 2) return;

      const bufScale = Math.min(1, MAX_BUFFER_WIDTH / cWidth);
      const bufW = Math.max(64, Math.round(cWidth * bufScale));
      const bufH = Math.max(24, Math.round(cHeight * bufScale));
      const nextKey = `${assetUrl}|${cfg.poolTopRatio}|${bufW}x${bufH}|${filterCssRef.current || ''}`;
      if (poolBufferKeyRef.current === nextKey && poolBufferRef.current) return;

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
      bctx.save();
      if ('filter' in bctx && filterCssRef.current) {
        bctx.filter = filterCssRef.current;
      }
      bctx.drawImage(img, 0, srcY, natW, srcH, EDGE_SOURCE_PAD_PX, 0, bufW, bufH);
      bctx.restore();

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

      const featherH = Math.max(6, Math.round(bufH * 0.065));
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
      poolBufferKeyRef.current = nextKey;
    };

    const gl =
      (canvas.getContext('webgl', {
        alpha: true,
        premultipliedAlpha: true,
        preserveDrawingBuffer: true,
        antialias: false,
        powerPreference: 'low-power',
      }) as WebGLRenderingContext | null) ??
      (canvas.getContext('experimental-webgl', {
        alpha: true,
        premultipliedAlpha: true,
        preserveDrawingBuffer: true,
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
          const uMaskBottomCorners = gl.getUniformLocation(program, 'u_maskBottomCorners');
          const uHighlightColor = gl.getUniformLocation(program, 'u_highlightColor');
          const uHighlightOpacity = gl.getUniformLocation(program, 'u_highlightOpacity');
          const uBrightness = gl.getUniformLocation(program, 'u_brightness');
          const uContrast = gl.getUniformLocation(program, 'u_contrast');
          const uSaturate = gl.getUniformLocation(program, 'u_saturate');
          const uSepia = gl.getUniformLocation(program, 'u_sepia');
          const uHueCos = gl.getUniformLocation(program, 'u_hueCos');
          const uHueSin = gl.getUniformLocation(program, 'u_hueSin');

          gl.uniform1i(uTex, 0);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

          let uploadedImg: HTMLImageElement | null = null;
          let rafId = 0;
          let lastDrawNow = 0;
          let frameCount = 0;
          let lastReportAt = 0;
          let disposed = false;

          const drawSingleWebGLFrame = (now: number, advanceTime: boolean) => {
            const img = bitmapRef.current;
            if (
              !img ||
              loadedUrlRef.current !== assetUrl ||
              !img.complete ||
              img.naturalWidth <= 0
            ) {
              return false;
            }

            if (advanceTime) {
              const rawDt =
                lastDrawNow === 0 ? 0.033 : Math.min(0.06, (now - lastDrawNow) / 1000);
              lastDrawNow = now;
              simTimeRef.current += rawDt;
            }

            if (uploadedImg !== img) {
              gl.bindTexture(gl.TEXTURE_2D, tex);
              gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
              uploadedImg = img;
            }

            const visW = canvas.width;
            const visH = canvas.height;
            if (visW <= 1 || visH <= 1) return false;

            gl.viewport(0, 0, visW, visH);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);

            const cfg = configRef.current;
            const rgb = parseRgbaColor(cfg.highlightColor);
            const flt = parseCssFilter(filterCssRef.current);

            gl.uniform1f(uTime, simTimeRef.current);
            gl.uniform1f(uPoolTop, cfg.poolTopRatio);
            gl.uniform1f(uSideMargin, cfg.featherSideMarginRatio ?? 0);
            gl.uniform1f(uMaskBottomCorners, cfg.maskBottomCorners ? 1 : 0);
            gl.uniform3f(uHighlightColor, rgb[0], rgb[1], rgb[2]);
            gl.uniform1f(uHighlightOpacity, cfg.highlightOpacity);
            gl.uniform1f(uBrightness, flt.brightness);
            gl.uniform1f(uContrast, flt.contrast);
            gl.uniform1f(uSaturate, flt.saturate);
            gl.uniform1f(uSepia, flt.sepia);
            gl.uniform1f(uHueCos, Math.cos(flt.hueRad));
            gl.uniform1f(uHueSin, Math.sin(flt.hueRad));

            gl.drawArrays(gl.TRIANGLES, 0, 6);
            frameCount += 1;

            if (onDiagnosticsRef.current && now - lastReportAt >= 450) {
              lastReportAt = now;
              onDiagnosticsRef.current({
                mounted: true,
                running: activeRef.current,
                renderer: 'webgl',
                cssWidth: Math.round(rectRef.current.drawW),
                cssHeight: Math.round(rectRef.current.drawH * (1 - cfg.poolTopRatio)),
                bufferWidth: visW,
                bufferHeight: visH,
                frameCount,
                lastFrameTimestamp: Date.now(),
              });
            }
            return true;
          };

          const renderWebGL = (now: number) => {
            if (disposed) return;

            if (!activeRef.current) {
              rafId = 0;
              lastDrawNow = 0;
              return;
            }

            if (lastDrawNow !== 0 && now - lastDrawNow < TARGET_FRAME_INTERVAL_MS) {
              rafId = window.requestAnimationFrame(renderWebGL);
              return;
            }

            drawSingleWebGLFrame(now, true);
            rafId = window.requestAnimationFrame(renderWebGL);
          };

          wakeRendererRef.current = () => {
            if (disposed) return;
            drawSingleWebGLFrame(performance.now(), false);
            if (activeRef.current && rafId === 0) {
              lastDrawNow = 0;
              rafId = window.requestAnimationFrame(renderWebGL);
            }
          };

          drawSingleWebGLFrame(performance.now(), false);
          if (activeRef.current) {
            rafId = window.requestAnimationFrame(renderWebGL);
          }

          return () => {
            disposed = true;
            wakeRendererRef.current = null;
            if (rafId) window.cancelAnimationFrame(rafId);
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
    let frameCount = 0;
    let lastReportAt = 0;
    let disposed = false;

    const drawSingle2DFrame = (now: number, advanceTime: boolean) => {
      if (advanceTime) {
        const rawDt =
          lastDrawNow === 0 ? 0.033 : Math.min(0.06, (now - lastDrawNow) / 1000);
        lastDrawNow = now;
        simTimeRef.current += rawDt;
      }

      rebuild2DPoolBuffer();
      const buf = poolBufferRef.current;
      const visW = canvas.width;
      const visH = canvas.height;
      if (!buf || visW <= 2 || visH <= 2) return;

      frameCount += 1;
      const bufActiveW = buf.width - EDGE_SOURCE_PAD_PX * 2;
      const bufH = buf.height;
      const t = simTimeRef.current;

      ctx.clearRect(0, 0, visW, visH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'medium';

      const stripCount = Math.min(72, Math.max(44, Math.floor(visH / 3)));
      const srcStripH = bufH / stripCount;
      const destStripH = visH / stripCount;

      for (let i = 0; i < stripCount; i++) {
        const depth = (i + 0.5) / stripCount;
        const ramp = 0.28 + 0.72 * Math.pow(depth, 0.75);
        const w1 = Math.sin(depth * 20 - t * 1.15);
        const w2 = Math.sin(depth * 36 + t * 0.88);
        const maxShift = Math.min(5.5, Math.max(2.5, visW * 0.0052));
        const dx = (w1 * 0.62 + w2 * 0.38) * maxShift * ramp * Math.min(1, depth * 12);
        const syOffset = Math.cos(depth * 26 - t * 0.98) * 0.9 * ramp;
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
        const shimmerBands = [0.22, 0.44, 0.66, 0.84];
        for (let b = 0; b < shimmerBands.length; b++) {
          const bandY = visH * shimmerBands[b];
          const phase = t * (0.85 + b * 0.14) + b * 1.65;
          const driftX = Math.sin(phase) * (visW * 0.045);
          const bandAlpha = cfg.highlightOpacity * (0.08 + 0.07 * (0.5 + 0.5 * Math.sin(phase)));
          const bandHalfW = visW * (0.24 - b * 0.015);
          const cx = visW * 0.5 + driftX;

          const grad = ctx.createLinearGradient(cx - bandHalfW, bandY, cx + bandHalfW, bandY);
          grad.addColorStop(0, 'rgba(255,255,255,0)');
          grad.addColorStop(0.5, cfg.highlightColor);
          grad.addColorStop(1, 'rgba(255,255,255,0)');

          ctx.globalAlpha = clamp01(bandAlpha);
          ctx.fillStyle = grad;
          ctx.fillRect(cx - bandHalfW, bandY - 1.5, bandHalfW * 2, 3);
        }
        ctx.restore();
      }

      if (onDiagnosticsRef.current && now - lastReportAt >= 450) {
        lastReportAt = now;
        onDiagnosticsRef.current({
          mounted: true,
          running: activeRef.current,
          renderer: '2d',
          cssWidth: Math.round(rectRef.current.drawW),
          cssHeight: Math.round(rectRef.current.drawH * (1 - cfg.poolTopRatio)),
          bufferWidth: visW,
          bufferHeight: visH,
          frameCount,
          lastFrameTimestamp: Date.now(),
        });
      }
    };

    const render2D = (now: number) => {
      if (disposed) return;

      if (!activeRef.current) {
        rafId = 0;
        lastDrawNow = 0;
        return;
      }

      if (lastDrawNow !== 0 && now - lastDrawNow < TARGET_FRAME_INTERVAL_MS) {
        rafId = window.requestAnimationFrame(render2D);
        return;
      }

      drawSingle2DFrame(now, true);
      rafId = window.requestAnimationFrame(render2D);
    };

    wakeRendererRef.current = () => {
      if (disposed) return;
      drawSingle2DFrame(performance.now(), false);
      if (activeRef.current && rafId === 0) {
        lastDrawNow = 0;
        rafId = window.requestAnimationFrame(render2D);
      }
    };

    drawSingle2DFrame(performance.now(), false);
    if (activeRef.current) {
      rafId = window.requestAnimationFrame(render2D);
    }

    return () => {
      disposed = true;
      wakeRendererRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [shouldMountCanvas, assetUrl]);

  if (!shouldMountCanvas) {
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
      }}
    />
  );
});
