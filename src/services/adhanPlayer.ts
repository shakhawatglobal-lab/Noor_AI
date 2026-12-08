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

export interface AdhanDownloadProgress {
  trackId: string;
  status: 'downloading' | 'error';
  receivedBytes: number;
  totalBytes: number;
  percent: number;
  errorMessage: string | null;
}

const OFFLINE_CACHE_NAME = 'noor-adhan-offline-v1';

type Listener = (state: AdhanPlayerState) => void;
type DownloadListener = (states: Record<string, AdhanDownloadProgress>) => void;

const downloadControllers = new Map<string, AbortController>();
const downloadStates = new Map<string, AdhanDownloadProgress>();
const downloadListeners = new Set<DownloadListener>();

function emitDownloadStates(): void {
  const snapshot: Record<string, AdhanDownloadProgress> = {};
  for (const [id, entry] of downloadStates.entries()) {
    snapshot[id] = entry;
  }
  for (const listener of downloadListeners) {
    listener(snapshot);
  }
}

export function subscribeAdhanDownloadStates(listener: DownloadListener): () => void {
  downloadListeners.add(listener);
  const initial: Record<string, AdhanDownloadProgress> = {};
  for (const [id, entry] of downloadStates.entries()) {
    initial[id] = entry;
  }
  listener(initial);
  return () => {
    downloadListeners.delete(listener);
  };
}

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

  private async resolveAudioSource(url: string): Promise<{ src: string; fromOfflineCache: boolean }> {
    if (typeof window === 'undefined' || !('caches' in window)) {
      return { src: url, fromOfflineCache: false };
    }
    try {
      const cache = await window.caches.open(OFFLINE_CACHE_NAME);
      const cached = await cache.match(url);
      if (cached) {
        const blob = await cached.blob();
        if (blob.size > 0) {
          this.revokeObjectUrl();
          const objUrl = URL.createObjectURL(blob);
          this.activeObjectUrl = objUrl;
          return { src: objUrl, fromOfflineCache: true };
        }
      }
    } catch {
      // fallback to network URL
    }
    return { src: url, fromOfflineCache: false };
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

    // Only one playback runs at a time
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
      const resolved = await this.resolveAudioSource(params.track.url);
      if (token !== this.playToken) return;

      if (!resolved.fromOfflineCache && typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error(`"${params.track.title}" is not downloaded for offline playback yet.`);
      }

      el.src = resolved.src;
      el.volume = clampedVol / 100;
      el.muted = params.muted;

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

  async togglePreviewTrack(params: {
    track: AdhanTrack;
    volume: number;
    muted: boolean;
    fallbackTrack?: AdhanTrack;
  }): Promise<void> {
    const isSameTrack = this.state.activeTrack?.id === params.track.id;
    if (isSameTrack) {
      if (this.state.status === 'playing' || this.state.status === 'loading') {
        this.pause();
        return;
      }
      if (this.state.status === 'paused') {
        await this.resume();
        return;
      }
      if (this.state.status === 'autoplay_blocked') {
        await this.retryBlockedPlayback();
        return;
      }
    }

    await this.playTrack({
      track: params.track,
      volume: params.volume,
      muted: params.muted,
      contextLabel: `Preview · ${params.track.title}`,
      kind: 'preview',
      fallbackTrack: params.fallbackTrack,
    });
  }

  seekTo(seconds: number): void {
    if (!this.audio || !Number.isFinite(seconds)) return;
    const maxDur = Number.isFinite(this.audio.duration) && this.audio.duration > 0
      ? this.audio.duration
      : this.state.durationSec;
    const clamped = Math.max(0, Math.min(maxDur || 0, seconds));
    try {
      this.audio.currentTime = clamped;
      this.emit({ currentTimeSec: clamped });
    } catch {
      // ignore unseekable state
    }
  }

  async retryBlockedPlayback(): Promise<void> {
    if (!this.lastBlockedRequest) return;
    await this.playTrack(this.lastBlockedRequest);
  }

  pause(): void {
    if (!this.audio || (this.state.status !== 'playing' && this.state.status !== 'loading')) return;
    this.playToken++;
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

export async function getCachedAdhanStorageStats(): Promise<{
  cachedIds: string[];
  totalBytes: number;
}> {
  if (!isOfflineAudioStorageSupported()) {
    return { cachedIds: [], totalBytes: 0 };
  }
  try {
    const cache = await window.caches.open(OFFLINE_CACHE_NAME);
    const results = await Promise.all(
      ADHAN_TRACKS.map(async (track) => {
        const match = await cache.match(track.url);
        if (!match) return null;
        const cl = Number(match.headers.get('content-length') || 0);
        return {
          id: track.id,
          bytes: cl > 0 ? cl : track.fileSizeBytes,
        };
      })
    );
    let totalBytes = 0;
    const cachedIds: string[] = [];
    for (const r of results) {
      if (r) {
        cachedIds.push(r.id);
        totalBytes += r.bytes;
      }
    }
    return { cachedIds, totalBytes };
  } catch {
    return { cachedIds: [], totalBytes: 0 };
  }
}

function formatAdhanDownloadError(err: unknown, trackTitle: string): string {
  if (err && typeof err === 'object' && 'name' in err) {
    const name = String((err as { name?: string }).name);
    if (name === 'QuotaExceededError') {
      return `Storage quota exceeded while saving "${trackTitle}". Delete an unused downloaded Adhan or offline PDF and retry.`;
    }
  }
  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  return `Unable to download "${trackTitle}". Check your connection and retry.`;
}

export function cancelAdhanDownload(trackId: string): void {
  const controller = downloadControllers.get(trackId);
  if (controller) {
    controller.abort();
    downloadControllers.delete(trackId);
  }
  downloadStates.delete(trackId);
  emitDownloadStates();
}

export function clearAdhanDownloadError(trackId: string): void {
  const existing = downloadStates.get(trackId);
  if (existing && existing.status === 'error') {
    downloadStates.delete(trackId);
    emitDownloadStates();
  }
}

export async function cacheAdhanTrackOffline(track: AdhanTrack): Promise<boolean> {
  if (!isOfflineAudioStorageSupported()) {
    throw new Error('Offline audio storage (Cache Storage) is unavailable in this browser.');
  }

  // Prevent duplicate simultaneous downloads of the same track
  if (downloadControllers.has(track.id)) {
    return false;
  }

  const cache = await window.caches.open(OFFLINE_CACHE_NAME);
  // Prevent redundant download if already stored offline
  const existingMatch = await cache.match(track.url);
  if (existingMatch) {
    downloadStates.delete(track.id);
    emitDownloadStates();
    return true;
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const msg = `Internet connection required to download "${track.title}".`;
    downloadStates.set(track.id, {
      trackId: track.id,
      status: 'error',
      receivedBytes: 0,
      totalBytes: track.fileSizeBytes,
      percent: 0,
      errorMessage: msg,
    });
    emitDownloadStates();
    throw new Error(msg);
  }

  const controller = new AbortController();
  downloadControllers.set(track.id, controller);
  downloadStates.set(track.id, {
    trackId: track.id,
    status: 'downloading',
    receivedBytes: 0,
    totalBytes: track.fileSizeBytes,
    percent: 0,
    errorMessage: null,
  });
  emitDownloadStates();

  try {
    const res = await fetch(track.url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`Download failed for "${track.title}" (HTTP ${res.status}).`);
    }

    const headerLen = Number(res.headers.get('content-length') || 0);
    const expectedTotal = headerLen > 0 ? headerLen : track.fileSizeBytes;
    const contentType = res.headers.get('content-type') || 'audio/mpeg';

    if (res.body) {
      const reader = res.body.getReader();
      const chunks: BlobPart[] = [];
      let receivedBytes = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.byteLength > 0) {
          chunks.push(new Uint8Array(value));
          receivedBytes += value.byteLength;
          const totalForPct = Math.max(expectedTotal, receivedBytes);
          const percent = totalForPct > 0
            ? Math.min(99, Math.round((receivedBytes / totalForPct) * 100))
            : 0;
          downloadStates.set(track.id, {
            trackId: track.id,
            status: 'downloading',
            receivedBytes,
            totalBytes: totalForPct,
            percent,
            errorMessage: null,
          });
          emitDownloadStates();
        }
      }

      if (receivedBytes <= 0) {
        throw new Error(`Received empty audio stream for "${track.title}".`);
      }
      if (headerLen > 0 && receivedBytes < headerLen) {
        throw new Error(`Incomplete download (${receivedBytes} of ${headerLen} bytes). Tap Retry.`);
      }

      const blob = new Blob(chunks, { type: contentType });
      const cachedResponse = new Response(blob, {
        status: 200,
        statusText: 'OK',
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(blob.size),
        },
      });
      await cache.put(track.url, cachedResponse);
    } else {
      const buf = await res.arrayBuffer();
      if (buf.byteLength <= 0) {
        throw new Error(`Received empty audio file for "${track.title}".`);
      }
      const cachedResponse = new Response(buf, {
        status: 200,
        statusText: 'OK',
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(buf.byteLength),
        },
      });
      await cache.put(track.url, cachedResponse);
    }

    downloadStates.delete(track.id);
    emitDownloadStates();
    return true;
  } catch (err) {
    const isAborted =
      (err instanceof DOMException && err.name === 'AbortError') ||
      controller.signal.aborted;
    if (isAborted) {
      downloadStates.delete(track.id);
      emitDownloadStates();
      return false;
    }

    const msg = formatAdhanDownloadError(err, track.title);
    downloadStates.set(track.id, {
      trackId: track.id,
      status: 'error',
      receivedBytes: 0,
      totalBytes: track.fileSizeBytes,
      percent: 0,
      errorMessage: msg,
    });
    emitDownloadStates();
    throw new Error(msg);
  } finally {
    downloadControllers.delete(track.id);
  }
}

export async function removeAdhanTrackOffline(track: AdhanTrack): Promise<void> {
  cancelAdhanDownload(track.id);
  if (!isOfflineAudioStorageSupported()) return;
  const cache = await window.caches.open(OFFLINE_CACHE_NAME);
  await cache.delete(track.url);
}
