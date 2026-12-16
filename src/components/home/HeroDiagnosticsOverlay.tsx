import React, { useEffect, useState } from 'react';
import type { HeroAnimationState } from '../../utils/heroSceneTransition';
import type { WaterCanvasDiagnostics } from './HeroWaterReflectionCanvas';

interface HeroDiagnosticsOverlayProps {
  themeLabel: 'premium-3d' | 'classic';
  animState: HeroAnimationState;
  waterStats?: WaterCanvasDiagnostics | null;
}

function isHeroDebugExplicitlyEnabled(): boolean {
  if (!import.meta.env.DEV || typeof window === 'undefined') {
    return false;
  }
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('heroDebug') === '1') {
      return true;
    }
    return window.localStorage.getItem('qalb_hero_debug') === '1';
  } catch {
    return false;
  }
}

/**
 * Hidden developer diagnostics overlay for Hero Header animation verification.
 * Strictly disabled for all normal users and stripped completely from production builds;
 * only shown in dev mode when explicitly requested via `?heroDebug=1` or `localStorage.qalb_hero_debug = '1'`.
 */
export function HeroDiagnosticsOverlay({
  themeLabel,
  animState,
  waterStats,
}: HeroDiagnosticsOverlayProps) {
  const [visible, setVisible] = useState<boolean>(isHeroDebugExplicitlyEnabled);
  const [expanded, setExpanded] = useState(true);

  useEffect(() => {
    setVisible(isHeroDebugExplicitlyEnabled());
  }, []);

  if (!import.meta.env.DEV || !visible) {
    return null;
  }

  const ts =
    waterStats?.lastFrameTimestamp && waterStats.lastFrameTimestamp > 0
      ? new Date(waterStats.lastFrameTimestamp).toLocaleTimeString()
      : '—';

  return (
    <div
      data-testid="hero-animation-dev-diagnostics"
      className="fixed bottom-20 left-3 z-[60] max-w-[295px] rounded-xl border border-cyan-400/55 bg-[#051024]/92 px-2.5 py-2 text-[10px] leading-snug text-cyan-100 shadow-lg backdrop-blur-md font-mono"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold text-cyan-300">
          <span
            className={`h-2 w-2 rounded-full ${
              animState.active ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
            }`}
          />
          DEV · HERO MOTION ({themeLabel})
        </span>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[9px] text-cyan-200 hover:bg-cyan-500/35 cursor-pointer"
        >
          {expanded ? 'Hide' : 'Show'}
        </button>
      </div>

      {expanded && (
        <dl className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-0.5 text-[9.5px] text-sky-100/90">
          <dt className="text-sky-300/80">Pref Enabled:</dt>
          <dd>{String(animState.userEnabled)}</dd>
          <dt className="text-sky-300/80">Motion Active:</dt>
          <dd className={animState.active ? 'text-emerald-300 font-bold' : 'text-amber-300 font-bold'}>
            {String(animState.active)}
          </dd>
          <dt className="text-sky-300/80">Pause Reason:</dt>
          <dd>{animState.pauseReason}</dd>
          <dt className="text-sky-300/80">Reduced Motion:</dt>
          <dd>{String(animState.prefersReducedMotion)}</dd>
          <dt className="text-sky-300/80">Viewport Visible:</dt>
          <dd>{String(animState.isInViewport && animState.isDocumentVisible)}</dd>
          {waterStats !== undefined && (
            <>
              <dt className="text-sky-300/80">Water Renderer:</dt>
              <dd>{waterStats?.renderer ?? 'none'}</dd>
              <dt className="text-sky-300/80">Water Canvas:</dt>
              <dd>{waterStats?.mounted ? 'mounted' : 'unmounted'}</dd>
              <dt className="text-sky-300/80">RAF Loop:</dt>
              <dd>{waterStats?.running ? 'running' : 'stopped'}</dd>
              <dt className="text-sky-300/80">Canvas Size:</dt>
              <dd>
                {waterStats ? `${waterStats.cssWidth}×${waterStats.cssHeight}px` : '—'}
              </dd>
              <dt className="text-sky-300/80">Frames / Time:</dt>
              <dd>
                {waterStats ? `${waterStats.frameCount} @ ${ts}` : '—'}
              </dd>
            </>
          )}
        </dl>
      )}
    </div>
  );
}
