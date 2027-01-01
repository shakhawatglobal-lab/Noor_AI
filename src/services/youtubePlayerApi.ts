/**
 * Official YouTube IFrame Player API loader & single-active-player coordinator.
 *
 * Guarantees:
 * - Loads https://www.youtube.com/iframe_api lazily ONLY when a user taps play.
 * - Strictly allows ONE active YT.Player instance across the entire app at any time.
 * - Pauses and destroys the previous player immediately when another reel activates.
 * - Preserves YouTube branding, ads, and required player controls.
 */

export interface YTPlayerInstance {
  playVideo?: () => void;
  pauseVideo?: () => void;
  stopVideo?: () => void;
  mute?: () => void;
  unMute?: () => void;
  isMuted?: () => boolean;
  getPlayerState?: () => number;
  destroy?: () => void;
}

export interface YTPlayerErrorEvent {
  data: number;
}

export interface YTPlayerStateEvent {
  data: number;
}

export interface YTPlayerOptions {
  height?: string | number;
  width?: string | number;
  videoId: string;
  host?: string;
  playerVars?: {
    autoplay?: 0 | 1;
    mute?: 0 | 1;
    controls?: 0 | 1;
    playsinline?: 0 | 1;
    rel?: 0 | 1;
    enablejsapi?: 0 | 1;
    origin?: string;
    fs?: 0 | 1;
  };
  events?: {
    onReady?: (event: { target: YTPlayerInstance }) => void;
    onStateChange?: (event: YTPlayerStateEvent) => void;
    onError?: (event: YTPlayerErrorEvent) => void;
  };
}

export interface YTNamespace {
  Player: new (element: HTMLElement | string, options: YTPlayerOptions) => YTPlayerInstance;
  PlayerState?: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const YT_IFRAME_API_SRC = 'https://www.youtube.com/iframe_api';
const API_LOAD_TIMEOUT_MS = 10_000;

let apiPromise: Promise<YTNamespace> | null = null;
let activePlayerId: string | null = null;
let activePlayerRef: YTPlayerInstance | null = null;

/**
 * Maps official YouTube IFrame Player error codes to clear, honest user messages.
 */
export function describeYouTubePlayerError(code: number): {
  kind: 'embed_disabled' | 'unavailable' | 'playback';
  labelEn: string;
  labelBn: string;
  labelAr: string;
} {
  if (code === 101 || code === 150) {
    return {
      kind: 'embed_disabled',
      labelEn: 'Embedding is disabled by the video owner. Watch it directly on YouTube.',
      labelBn: 'এই ভিডিওর মালিক এমবেড বন্ধ রেখেছেন। সরাসরি YouTube-এ দেখুন।',
      labelAr: 'تم تعطيل التضمين من قبل مالك الفيديو. شاهده مباشرة على YouTube.',
    };
  }
  if (code === 100) {
    return {
      kind: 'unavailable',
      labelEn: 'This video is unavailable, deleted, or set to private on YouTube.',
      labelBn: 'এই ভিডিওটি YouTube-এ পাওয়া যাচ্ছে না, মুছে ফেলা হয়েছে বা প্রাইভেট।',
      labelAr: 'هذا الفيديو غير متاح أو محذوف أو خاص على YouTube.',
    };
  }
  return {
    kind: 'playback',
    labelEn: 'Could not play this video inside the app. Open it on YouTube instead.',
    labelBn: 'অ্যাপের ভেতরে ভিডিওটি চালানো যায়নি। YouTube-এ খুলুন।',
    labelAr: 'تعذر تشغيل هذا الفيديو داخل التطبيق. افتحه على YouTube.',
  };
}

export function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('YouTube IFrame API requires a browser environment.'));
  }

  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }

  if (apiPromise) {
    return apiPromise;
  }

  apiPromise = new Promise<YTNamespace>((resolve, reject) => {
    let settled = false;
    const finishResolve = (yt: YTNamespace) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      resolve(yt);
    };
    const finishReject = (err: Error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      apiPromise = null;
      reject(err);
    };

    const timeoutId = window.setTimeout(() => {
      finishReject(new Error('Timed out loading YouTube IFrame Player API.'));
    }, API_LOAD_TIMEOUT_MS);

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === 'function') {
        try {
          prevReady();
        } catch {
          // Ignore errors from unrelated listeners
        }
      }
      if (window.YT && typeof window.YT.Player === 'function') {
        finishResolve(window.YT);
      } else {
        finishReject(new Error('YouTube IFrame API initialized without Player constructor.'));
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${YT_IFRAME_API_SRC}"]`
    );
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = YT_IFRAME_API_SRC;
      script.async = true;
      script.onerror = () => {
        finishReject(new Error('Failed to load YouTube IFrame Player API script.'));
      };
      document.head.appendChild(script);
    }
  });

  return apiPromise;
}

function safelyDestroyPlayer(player: YTPlayerInstance | null): void {
  if (!player) return;
  try {
    player.pauseVideo?.();
  } catch {
    // Player may not be ready yet
  }
  try {
    player.stopVideo?.();
  } catch {
    // Player may not support stop before ready
  }
  try {
    player.destroy?.();
  } catch {
    // Player DOM may already be detached
  }
}

/**
 * Registers a newly created player as the sole active player, pausing & destroying any previous one.
 */
export function registerActiveYouTubePlayer(reelId: string, player: YTPlayerInstance): void {
  if (activePlayerRef && activePlayerRef !== player) {
    safelyDestroyPlayer(activePlayerRef);
  }
  activePlayerId = reelId;
  activePlayerRef = player;
}

/**
 * Releases and destroys the player belonging to `reelId` if it is currently active.
 */
export function releaseActiveYouTubePlayer(reelId: string): void {
  if (activePlayerId === reelId) {
    safelyDestroyPlayer(activePlayerRef);
    activePlayerId = null;
    activePlayerRef = null;
  }
}

/**
 * Immediately pauses and destroys whichever YouTube player is active (used on unmount / hide).
 */
export function destroyAllYouTubePlayers(): void {
  safelyDestroyPlayer(activePlayerRef);
  activePlayerId = null;
  activePlayerRef = null;
}

/**
 * Debug/test helper returning the ID of the currently registered active player, if any.
 */
export function getActiveYouTubePlayerId(): string | null {
  return activePlayerId;
}
