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

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      role="region"
      aria-label="Adhan playback controls"
      className="sticky top-[52px] lg:top-16 z-30 border-b border-[#D7DDD7] dark:border-[#1D352B] bg-[#0D4A38] dark:bg-[#0B291F] text-white shadow-sm"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            {status === 'loading' && (
              <Loader2 className="h-4 w-4 animate-spin text-emerald-200 shrink-0" />
            )}
            {(status === 'error' || status === 'autoplay_blocked') && (
              <AlertCircle className="h-4 w-4 text-amber-300 shrink-0" />
            )}
            <p className="text-xs font-semibold truncate">
              {contextLabel || activeTrack?.title || 'Adhan Audio'}
            </p>
            <span className="font-mono-num text-[11px] text-emerald-200 shrink-0">
              {formatClockSec(currentTimeSec)} / {formatClockSec(durationSec)}
            </span>
          </div>

          <p className="text-[11px] text-emerald-100/85 truncate mt-0.5">
            {errorMessage
              ? errorMessage
              : `${activeTrack?.title ?? ''} · ${activeTrack?.reciter ?? ''}${usedFallback ? ' (fallback recording)' : ''}`}
          </p>

          <div className="mt-1.5 h-1 w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-emerald-300 transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {status === 'autoplay_blocked' && (
            <button
              type="button"
              onClick={() => void adhanPlayer.retryBlockedPlayback()}
              className="min-h-[44px] px-3.5 rounded-xl bg-amber-400 text-[#082017] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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
              className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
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
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center cursor-pointer"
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
            className="hidden md:block w-20 accent-emerald-300 cursor-pointer"
          />

          <button
            type="button"
            onClick={() => adhanPlayer.stop()}
            aria-label="Stop Adhan"
            className="min-h-[44px] px-3.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            <span>Stop Adhan</span>
          </button>
        </div>
      </div>
    </div>
  );
}
