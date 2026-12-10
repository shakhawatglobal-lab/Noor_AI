import React from 'react';
import {
  AlertCircle,
  Loader2,
  Pause,
  Play,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { adhanPlayer } from '../../services/adhanPlayer';

function formatClockSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function AdhanPlayerBar() {
  const { adhanPlayerState, preferences, updateAdhanSettings } = useNoor();
  const lang = preferences.language ?? 'en';

  if (adhanPlayerState.status === 'idle') {
    return null;
  }

  const {
    status,
    activeTrack,
    contextLabel,
    currentTimeSec,
    durationSec,
    volume,
    muted,
    usedFallback,
    errorMessage,
  } = adhanPlayerState;

  const progressPct =
    durationSec > 0 ? Math.min(100, (currentTimeSec / durationSec) * 100) : 0;

  const isPremium3D = preferences.appTheme === 'premium-3d';

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      role="region"
      aria-label="Adhan playback controls"
      className={`sticky sticky-below-nav z-30 px-safe border-b text-white ${
        isPremium3D
          ? 'noor-p3d-adhan-bar'
          : 'border-sky-300/30 dark:border-sky-400/20 bg-gradient-to-r from-sky-600 via-teal-600 to-indigo-600 dark:from-[#0C2E54] dark:via-[#0F4C5C] dark:to-[#1E2E68] shadow-lg shadow-sky-900/15'
      }`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <div className="w-full sm:w-auto min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            {status === 'loading' && (
              <Loader2 className="h-4 w-4 animate-spin text-sky-100 shrink-0" />
            )}
            {(status === 'error' || status === 'autoplay_blocked') && (
              <AlertCircle className="h-4 w-4 text-amber-300 shrink-0" />
            )}
            <p className="text-xs font-semibold truncate">
              {contextLabel || activeTrack?.title || 'Adhan Audio'}
            </p>
            <span className="font-mono-num text-[11px] text-sky-100 shrink-0">
              {formatClockSec(currentTimeSec)} / {formatClockSec(durationSec)}
            </span>
          </div>

          <p className="text-[11px] text-white/85 truncate mt-0.5">
            {errorMessage
              ? errorMessage
              : `${activeTrack?.title ?? ''} · ${activeTrack?.reciter ?? ''}${usedFallback ? ' (fallback recording)' : ''}`}
          </p>

          <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-300 to-emerald-300 transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="w-full sm:w-auto flex flex-wrap items-center justify-end gap-2 shrink-0">
          {status === 'autoplay_blocked' && (
            <button
              type="button"
              onClick={() => void adhanPlayer.retryBlockedPlayback()}
              className="min-h-[44px] px-3.5 rounded-xl bg-amber-400 text-[#0C1E38] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Play Adhan</span>
            </button>
          )}

          {(status === 'playing' || status === 'paused') && (
            <button
              type="button"
              onClick={() =>
                status === 'playing'
                  ? adhanPlayer.pause()
                  : void adhanPlayer.resume()
              }
              aria-label={status === 'playing' ? 'Pause Adhan' : 'Resume Adhan'}
              className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-white/18 hover:bg-white/28 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer backdrop-blur-sm"
            >
              {status === 'playing' ? (
                <>
                  <Pause className="h-4 w-4" />
                  <span className="hidden sm:inline">Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span className="hidden sm:inline">Resume</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const nextMuted = !muted;
              adhanPlayer.setMuted(nextMuted);
              void updateAdhanSettings({ muted: nextMuted });
            }}
            aria-label={muted ? 'Unmute Adhan' : 'Mute Adhan'}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/18 hover:bg-white/28 text-white inline-flex items-center justify-center cursor-pointer"
          >
            {muted || volume === 0 ? (
              <VolumeX className="h-4 w-4 text-amber-200" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>

          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            aria-label="In-app Adhan volume"
            onChange={(e) => {
              const val = Number(e.target.value);
              adhanPlayer.setVolume(val);
              void updateAdhanSettings({ volume: val, muted: val === 0 });
            }}
            className="hidden md:block w-20 accent-amber-300 cursor-pointer"
          />

          <button
            type="button"
            onClick={() => adhanPlayer.stop()}
            aria-label="Stop Adhan"
            className="min-h-[44px] px-3.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            <span>Stop Adhan</span>
          </button>
        </div>
      </div>
    </div>
  );
}
