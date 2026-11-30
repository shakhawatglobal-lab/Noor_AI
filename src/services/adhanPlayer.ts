import { ADHAN_TRACKS } from '../data/adhanCatalog';
import type { AdhanTrack } from '../types/noor';

export type AdhanPlaybackStatus =
  | 'idle'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'autoplay_blocked'
  | 'error';

export type AdhanPlaybackKind = 'prayer' | 'preview' | 'test';

export interface AdhanPlayerState {
  status: AdhanPlaybackStatus;
  activeTrack: AdhanTrack | null;
  contextLabel: string;
  kind: AdhanPlaybackKind | null;
  currentTimeSec: number;
  durationSec: number;
  volume: number; // 0..100
  muted: boolean;
  usedFallback: boolean;
  errorMessage: string | null;
}

const OFFLINE_CACHE_NAME = 'noor-adhan-offline-v1';

type Listener = (state: AdhanPlayerState) => void;

class AdhanAudioController {
  private audio: HTMLAudioElement | null = null;
  private listeners = new Set<Listener>();
  private activeObjectUrl: string | null = null;
  private playToken = 0;
  private lastBlockedRequest: {
    track: AdhanTrack;
    volume: number;
    muted: boolean;
    contextLabel: string;
    kind: AdhanPlaybackKind;
    fallbackTrack?: AdhanTrack;
  } | null = null;

  private state: AdhanPlayerState = {
    status: 'idle',
    activeTrack: null,
    contextLabel: '',
    kind: null,
    currentTimeSec: 0,
    durationSec: 0,
    volume: 85,
    muted: false,
    usedFallback: false,
    errorMessage: null,
  };

  getState(): AdhanPlayerState {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(patch: Partial<AdhanPlayerState>): void {
    this.state = { ...this.state, ...patch };
    for (const l of this.listeners) {
      l(this.state);
    }
  }

  private revokeObjectUrl(): void {
    if (this.activeObjectUrl && typeof URL !== 'undefined') {
      try {
        URL.revokeObjectURL(this.activeObjectUrl);
      } catch {
        // ignore
      }
      this.activeObjectUrl = null;
    }
  }

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      return null;
    }
    if (this.audio) return this.audio;

    const el = new Audio();
    el.preload = 'auto';

    el.addEventListener('loadedmetadata', () => {
      this.emit({
        durationSec:
          Number.isFinite(el.duration) && el.duration > 0
            ? el.duration
            : this.state.activeTrack?.durationSec ?? 0,
      });
    });

    el.addEventListener('timeupdate', () => {
      this.emit({ currentTimeSec: el.currentTime || 0 });
    });

    el.addEventListener('ended', () => {
      this.revokeObjectUrl();
      this.clearMediaSession();
      this.emit({
        status: 'idle',
        currentTimeSec: 0,
        errorMessage: null,
      });
    });

    el.addEventListener('pause', () => {
      if (this.state.status === 'playing' && !el.ended) {
        this.emit({ status: 'paused' });
        this.updateMediaSessionState('paused');
      }
    });

    el.addEventListener('play', () => {
      this.emit({ status: 'playing', errorMessage: null });
      this.updateMediaSessionState('playing');
    });

    this.audio = el;
    return el;
  }

  private updateMediaSession(track: AdhanTrack, contextLabel: string): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      const ms = navigator.mediaSession;
      if (typeof MediaMetadata !== 'undefined') {
        ms.metadata = new MediaMetadata({
          title: contextLabel || track.title,
          artist: track.reciter,
          album: 'Noor AI Adhan',
        });
      }
      ms.setActionHandler('play', () => {
        void this.resume();
      });
      ms.setActionHandler('pause', () => {
        this.pause();
      });
      ms.setActionHandler('stop', () => {
        this.stop();
      });
    } catch {
      // MediaSession not supported in this context
    }
  }

  private updateMediaSessionState(playbackState: 'playing' | 'paused' | 'none'): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = playbackState;
    } catch {
      // ignore
    }
  }

  private clearMediaSession(): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = 'none';
      navigator.mediaSession.metadata = null;
    } catch {
      // ignore
    }
  }

  private async resolveAudioSource(url: string): Promise<string> {
    if (typeof window === 'undefined' || !('caches' in window)) {
      return url;
    }
    try {
      const cache = await window.caches.open(OFFLINE_CACHE_NAME);
      const cached = await cache.match(url);
      if (cached) {
        const blob = await cached.blob();
        this.revokeObjectUrl();
        const objUrl = URL.createObjectURL(blob);
        this.activeObjectUrl = objUrl;
        return objUrl;
      }
    } catch {
      // fallback to network URL
    }
    return url;
  }

  async playTrack(params: {
    track: AdhanTrack;
    volume: number;
    muted: boolean;
    contextLabel: string;
    kind: AdhanPlaybackKind;
    fallbackTrack?: AdhanTrack;
  }): Promise<void> {
    const token = ++this.playToken;
    const clampedVol = Math.max(0, Math.min(100, Math.round(params.volume)));

    const el = this.ensureAudio();
    if (!el) {
      this.emit({
        status: 'error',
        activeTrack: params.track,
        contextLabel: params.contextLabel,
        kind: params.kind,
        errorMessage: 'HTML5 audio playback is not available in this environment.',
      });
      return;
    }

    // Stop any previous playback cleanly before loading next source
    el.pause();
    el.currentTime = 0;
    this.revokeObjectUrl();
    this.lastBlockedRequest = params;

    this.emit({
      status: 'loading',
      activeTrack: params.track,
      contextLabel: params.contextLabel,
      kind: params.kind,
      currentTimeSec: 0,
      durationSec: params.track.durationSec,
      volume: clampedVol,
      muted: params.muted,
      usedFallback: false,
      errorMessage: null,
    });

    try {
      const src = await this.resolveAudioSource(params.track.url);
      if (token !== this.playToken) return;

      el.src = src;
      el.volume = clampedVol / 100;
      el.muted = params.muted;

      // Wait for media error or successful play
      await new Promise<void>((resolve, reject) => {
        const onError = () => {
          cleanupListeners();
          reject(new Error(`Unable to load "${params.track.title}".`));
        };
        const cleanupListeners = () => {
          el.removeEventListener('error', onError);
        };
        el.addEventListener('error', onError, { once: true });

        el.play()
          .then(() => {
            cleanupListeners();
            resolve();
          })
          .catch((err) => {
            cleanupListeners();
            reject(err);
          });
      });

      if (token !== this.playToken) return;
      this.lastBlockedRequest = null;
      this.updateMediaSession(params.track, params.contextLabel);
      this.emit({ status: 'playing', errorMessage: null });
    } catch (err) {
      if (token !== this.playToken) return;
      const errName =
        err && typeof err === 'object' && 'name' in err
          ? String((err as { name?: string }).name)
          : '';

      if (errName === 'NotAllowedError') {
        this.emit({
          status: 'autoplay_blocked',
          errorMessage:
            'Browser blocked automatic audio playback. Tap "Play Adhan" to start.',
        });
        return;
      }

      // Single safe fallback to primary verified track if a different track failed to load
      if (
        params.fallbackTrack &&
        params.fallbackTrack.id !== params.track.id
      ) {
        await this.playTrack({
          ...params,
          track: params.fallbackTrack,
          fallbackTrack: undefined,
        });
        if (this.state.status === 'playing' || this.state.status === 'loading') {
          this.emit({ usedFallback: true });
        }
        return;
      }

      this.revokeObjectUrl();
      this.clearMediaSession();
      this.emit({
        status: 'error',
        errorMessage:
          err instanceof Error
            ? err.message
            : 'Unable to load or play the selected Adhan audio.',
      });
    }
  }

  async retryBlockedPlayback(): Promise<void> {
    if (!this.lastBlockedRequest) return;
    await this.playTrack(this.lastBlockedRequest);
  }

  pause(): void {
    if (!this.audio || this.state.status !== 'playing') return;
    this.audio.pause();
    this.emit({ status: 'paused' });
    this.updateMediaSessionState('paused');
  }

  async resume(): Promise<void> {
    if (!this.audio) return;
    if (this.state.status === 'autoplay_blocked') {
      await this.retryBlockedPlayback();
      return;
    }
    if (this.state.status !== 'paused') return;
    try {
      await this.audio.play();
      this.emit({ status: 'playing', errorMessage: null });
      this.updateMediaSessionState('playing');
    } catch (err) {
      this.emit({
        status: 'error',
        errorMessage:
          err instanceof Error ? err.message : 'Unable to resume Adhan playback.',
      });
    }
  }

  stop(): void {
    this.playToken++;
    this.lastBlockedRequest = null;
    if (this.audio) {
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.audio.load();
    }
    this.revokeObjectUrl();
    this.clearMediaSession();
    this.emit({
      status: 'idle',
      activeTrack: null,
      contextLabel: '',
      kind: null,
      currentTimeSec: 0,
      durationSec: 0,
      usedFallback: false,
      errorMessage: null,
    });
  }

  setVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(volume)));
    if (this.audio) {
      this.audio.volume = clamped / 100;
    }
    this.emit({ volume: clamped });
  }

  setMuted(muted: boolean): void {
    if (this.audio) {
      this.audio.muted = muted;
    }
    this.emit({ muted });
  }
}

export const adhanPlayer = new AdhanAudioController();

export function isOfflineAudioStorageSupported(): boolean {
  return typeof window !== 'undefined' && 'caches' in window;
}

export async function getCachedAdhanTrackIds(): Promise<string[]> {
  if (!isOfflineAudioStorageSupported()) return [];
  try {
    const cache = await window.caches.open(OFFLINE_CACHE_NAME);
    const matches = await Promise.all(
      ADHAN_TRACKS.map(async (t) => ((await cache.match(t.url)) ? t.id : null))
    );
    return matches.filter((id): id is string => id !== null);
  } catch {
    return [];
  }
}

export async function cacheAdhanTrackOffline(track: AdhanTrack): Promise<boolean> {
  if (!isOfflineAudioStorageSupported()) return false;
  const cache = await window.caches.open(OFFLINE_CACHE_NAME);
  const res = await fetch(track.url);
  if (!res.ok) {
    throw new Error(`Failed to download ${track.title} (${res.status})`);
  }
  await cache.put(track.url, res);
  return true;
}

export async function removeAdhanTrackOffline(track: AdhanTrack): Promise<void> {
  if (!isOfflineAudioStorageSupported()) return;
  const cache = await window.caches.open(OFFLINE_CACHE_NAME);
  await cache.delete(track.url);
}
