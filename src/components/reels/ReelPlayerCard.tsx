import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Flag,
  Heart,
  RefreshCw,
  Share2,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import type { AppLanguage } from '../../types/noor';
import type { PublicReelItem } from '../../types/reels';
import {
  buildSafeEmbedSrc,
  extractYouTubeVideoId,
  isLikelyYouTubeShort,
  sanitizeExternalHttpsUrl,
} from '../../utils/reelUrl';
import { formatReelDuration } from '../../services/reelsService';
import {
  describeYouTubePlayerError,
  loadYouTubeIframeApi,
  registerActiveYouTubePlayer,
  releaseActiveYouTubePlayer,
  type YTPlayerInstance,
} from '../../services/youtubePlayerApi';

const YT_STATE_PLAYING = 1;
const YT_STATE_BUFFERING = 3;
const AUTOPLAY_MUTE_FALLBACK_MS = 2200;

export function ReelPlayerCard({
  reel,
  isActive,
  isPageVisible,
  isOnline,
  isLiked,
  isSaved,
  isMuted,
  categoryLabel,
  lang,
  onToggleLike,
  onToggleSave,
  onToggleMute,
  onForceMute,
  onShare,
  onReport,
  onPlaybackStarted,
  onPlaybackError,
}: {
  reel: PublicReelItem;
  isActive: boolean;
  isPageVisible: boolean;
  isOnline: boolean;
  isLiked: boolean;
  isSaved: boolean;
  isMuted: boolean;
  categoryLabel: string;
  lang: AppLanguage;
  onToggleLike: (reel: PublicReelItem) => void;
  onToggleSave: (reel: PublicReelItem) => void;
  onToggleMute: () => void;
  onForceMute?: () => void;
  onShare: (reel: PublicReelItem) => void;
  onReport: (reel: PublicReelItem) => void;
  onPlaybackStarted?: (reelId: string) => void;
  onPlaybackError?: (reelId: string) => void;
}) {
  const [playerLoading, setPlayerLoading] = useState(false);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [thumbIsLandscape, setThumbIsLandscape] = useState(false);
  const [embedError, setEmbedError] = useState<{
    labelEn: string;
    labelBn: string;
    labelAr: string;
  } | null>(null);

  const ytContainerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const isMutedRef = useRef(isMuted);
  const onForceMuteRef = useRef(onForceMute);
  const onPlaybackStartedRef = useRef(onPlaybackStarted);
  const onPlaybackErrorRef = useRef(onPlaybackError);
  const hasStartedPlayingRef = useRef(false);
  const autoplayFallbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);
  useEffect(() => {
    onForceMuteRef.current = onForceMute;
  }, [onForceMute]);
  useEffect(() => {
    onPlaybackStartedRef.current = onPlaybackStarted;
  }, [onPlaybackStarted]);
  useEffect(() => {
    onPlaybackErrorRef.current = onPlaybackError;
  }, [onPlaybackError]);

  const isYouTube = reel.provider === 'youtube';
  const youtubeVideoId = useMemo(
    () => (isYouTube ? extractYouTubeVideoId(reel.providerVideoId || reel.canonicalUrl) : null),
    [isYouTube, reel.providerVideoId, reel.canonicalUrl]
  );
  const safeEmbedSrc = useMemo(
    () => buildSafeEmbedSrc(reel.provider, reel.embedUrl),
    [reel.provider, reel.embedUrl]
  );
  const safeExternalUrl = useMemo(
    () => sanitizeExternalHttpsUrl(reel.canonicalUrl),
    [reel.canonicalUrl]
  );
  const safeCreatorUrl = useMemo(
    () => sanitizeExternalHttpsUrl(reel.creatorUrl),
    [reel.creatorUrl]
  );
  const safeThumbnailUrl = useMemo(
    () => sanitizeExternalHttpsUrl(reel.thumbnailUrl),
    [reel.thumbnailUrl]
  );

  const isLikelyShort = useMemo(
    () =>
      isYouTube &&
      isLikelyYouTubeShort({
        durationSeconds: reel.durationSeconds,
        title: reel.title,
        description: reel.description,
      }),
    [isYouTube, reel.durationSeconds, reel.title, reel.description]
  );

  const canAttemptEmbed =
    reel.embedSupported &&
    isOnline &&
    !embedError &&
    (isYouTube ? Boolean(youtubeVideoId) : Boolean(safeEmbedSrc));

  // Auto-play the active reel immediately (no manual Play tap required).
  const shouldMountPlayer = isActive && isPageVisible && canAttemptEmbed;

  useEffect(() => {
    setThumbFailed(false);
    setThumbIsLandscape(false);
  }, [safeThumbnailUrl]);

  // Keep live YouTube player mute state synchronized without destroying/remounting the iframe.
  useEffect(() => {
    const player = ytPlayerRef.current;
    if (!player || !isYouTube || !shouldMountPlayer) return;
    try {
      if (isMuted) {
        player.mute?.();
      } else {
        player.unMute?.();
        player.playVideo?.();
      }
    } catch {
      // Ignore if player is still initializing
    }
  }, [isMuted, isYouTube, shouldMountPlayer]);

  // Pause, stop, and release player state whenever this card leaves view or app goes to background.
  useEffect(() => {
    if (!isActive || !isPageVisible) {
      if (autoplayFallbackTimerRef.current !== null) {
        window.clearTimeout(autoplayFallbackTimerRef.current);
        autoplayFallbackTimerRef.current = null;
      }
      hasStartedPlayingRef.current = false;
      setPlayerLoading(false);
      setDescriptionExpanded(false);
      if (isYouTube) {
        releaseActiveYouTubePlayer(reel.id);
        ytPlayerRef.current = null;
      }
    }
  }, [isActive, isPageVisible, isYouTube, reel.id]);

  // Official YouTube IFrame Player API lifecycle — auto-initializes & autoplays ONLY the active reel.
  useEffect(() => {
    if (!isYouTube || !shouldMountPlayer || !youtubeVideoId) return;
    const mountEl = ytContainerRef.current;
    if (!mountEl) return;

    let cancelled = false;
    hasStartedPlayingRef.current = false;
    setPlayerLoading(true);
    setEmbedError(null);

    // Fresh inner mount node so YT.Player.destroy() never clobbers React's container div.
    mountEl.textContent = '';
    const inner = document.createElement('div');
    inner.style.width = '100%';
    inner.style.height = '100%';
    mountEl.appendChild(inner);

    void loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled) return;
        const startMuted = isMutedRef.current;
        const player = new YT.Player(inner, {
          width: '100%',
          height: '100%',
          videoId: youtubeVideoId,
          // Preserve official YouTube branding, advertisements, and playback controls.
          host: 'https://www.youtube.com',
          playerVars: {
            autoplay: 1,
            mute: startMuted ? 1 : 0,
            controls: 1,
            playsinline: 1,
            rel: 0,
            fs: 1,
            enablejsapi: 1,
            origin: typeof window !== 'undefined' ? window.location.origin : undefined,
          },
          events: {
            onReady: (evt) => {
              if (cancelled) return;
              const target = evt.target;
              try {
                if (isMutedRef.current) {
                  target.mute?.();
                } else {
                  target.unMute?.();
                }
                target.playVideo?.();
              } catch {
                // Ignore transient readiness errors
              }
              // Safety fallback: if a browser/WebView blocks unmuted autoplay on swipe,
              // drop back to muted autoplay so the video begins playing smoothly.
              if (autoplayFallbackTimerRef.current !== null) {
                window.clearTimeout(autoplayFallbackTimerRef.current);
              }
              if (!isMutedRef.current) {
                autoplayFallbackTimerRef.current = window.setTimeout(() => {
                  if (cancelled || hasStartedPlayingRef.current) return;
                  const state = target.getPlayerState?.() ?? -1;
                  if (state !== YT_STATE_PLAYING && state !== YT_STATE_BUFFERING) {
                    onForceMuteRef.current?.();
                    try {
                      target.mute?.();
                      target.playVideo?.();
                    } catch {
                      // Ignore
                    }
                  }
                }, AUTOPLAY_MUTE_FALLBACK_MS);
              }
            },
            onStateChange: (evt) => {
              if (cancelled) return;
              const state = Number(evt?.data ?? -1);
              if (state === YT_STATE_PLAYING) {
                hasStartedPlayingRef.current = true;
                if (autoplayFallbackTimerRef.current !== null) {
                  window.clearTimeout(autoplayFallbackTimerRef.current);
                  autoplayFallbackTimerRef.current = null;
                }
                setPlayerLoading(false);
                onPlaybackStartedRef.current?.(reel.id);
              } else if (state === YT_STATE_BUFFERING) {
                setPlayerLoading(true);
              } else if (state === 2 || state === 0 || state === 5) {
                setPlayerLoading(false);
              }
            },
            onError: (evt) => {
              if (cancelled) return;
              if (autoplayFallbackTimerRef.current !== null) {
                window.clearTimeout(autoplayFallbackTimerRef.current);
                autoplayFallbackTimerRef.current = null;
              }
              const info = describeYouTubePlayerError(Number(evt?.data ?? 0));
              setPlayerLoading(false);
              releaseActiveYouTubePlayer(reel.id);
              ytPlayerRef.current = null;
              setEmbedError({
                labelEn: info.labelEn,
                labelBn: info.labelBn,
                labelAr: info.labelAr,
              });
              onPlaybackErrorRef.current?.(reel.id);
            },
          },
        });
        ytPlayerRef.current = player;
        registerActiveYouTubePlayer(reel.id, player);
      })
      .catch(() => {
        if (cancelled) return;
        setPlayerLoading(false);
        setEmbedError({
          labelEn: 'YouTube player could not be loaded. Open the video directly on YouTube.',
          labelBn: 'YouTube প্লেয়ার লোড করা যায়নি। সরাসরি YouTube-এ খুলুন।',
          labelAr: 'تعذر تحميل مشغل YouTube. افتح الفيديو مباشرة على YouTube.',
        });
        onPlaybackErrorRef.current?.(reel.id);
      });

    return () => {
      cancelled = true;
      if (autoplayFallbackTimerRef.current !== null) {
        window.clearTimeout(autoplayFallbackTimerRef.current);
        autoplayFallbackTimerRef.current = null;
      }
      releaseActiveYouTubePlayer(reel.id);
      ytPlayerRef.current = null;
      if (mountEl) mountEl.textContent = '';
    };
  }, [isYouTube, shouldMountPlayer, youtubeVideoId, reel.id]);

  // Ensure unmount always releases any lingering player instance.
  useEffect(() => {
    return () => {
      if (autoplayFallbackTimerRef.current !== null) {
        window.clearTimeout(autoplayFallbackTimerRef.current);
        autoplayFallbackTimerRef.current = null;
      }
      if (isYouTube) {
        releaseActiveYouTubePlayer(reel.id);
        ytPlayerRef.current = null;
      }
    };
  }, [isYouTube, reel.id]);

  const durationLabel = formatReelDuration(reel.durationSeconds);
  const platformName = isYouTube ? 'YouTube' : 'Facebook';
  const trimmedDescription = typeof reel.description === 'string' ? reel.description.trim() : '';
  const hasLongDescription = trimmedDescription.length > 0;

  const openExternalLabel =
    lang === 'bn'
      ? `${platformName}-এ দেখুন`
      : lang === 'ar'
        ? `شاهد على ${platformName}`
        : `Watch on ${platformName}`;

  const muteToggleLabel = isMuted
    ? lang === 'bn'
      ? 'আনমিউট'
      : lang === 'ar'
        ? 'إلغاء الكتم'
        : 'Unmute'
    : lang === 'bn'
      ? 'মিউট'
      : lang === 'ar'
        ? 'كتم الصوت'
        : 'Mute';

  const likeLabel = isLiked
    ? lang === 'bn'
      ? 'পছন্দ'
      : lang === 'ar'
        ? 'أعجبني'
        : 'Liked'
    : lang === 'bn'
      ? 'লাইক'
      : lang === 'ar'
        ? 'إعجاب'
        : 'Like';

  const saveLabel = isSaved
    ? lang === 'bn'
      ? 'সংরক্ষিত'
      : lang === 'ar'
        ? 'محفوظ'
        : 'Saved'
    : lang === 'bn'
      ? 'সেভ'
      : lang === 'ar'
        ? 'حفظ'
        : 'Save';

  const shareLabel = lang === 'bn' ? 'শেয়ার' : lang === 'ar' ? 'مشاركة' : 'Share';
  const reportLabel = lang === 'bn' ? 'রিপোর্ট' : lang === 'ar' ? 'إبلاغ' : 'Report';
  const moreLabel = lang === 'bn' ? 'আরও' : lang === 'ar' ? 'المزيد' : 'More';
  const lessLabel = lang === 'bn' ? 'কম' : lang === 'ar' ? 'أقل' : 'Less';

  const fallbackMessage = embedError
    ? lang === 'bn'
      ? embedError.labelBn
      : lang === 'ar'
        ? embedError.labelAr
        : embedError.labelEn
    : lang === 'bn'
      ? `এই ভিডিওটি সরাসরি অ্যাপে এমবেড করা যায় না। ${platformName}-এ দেখুন।`
      : lang === 'ar'
        ? `لا يمكن تضمين هذا الفيديو داخل التطبيق. يمكنك مشاهدته على ${platformName}.`
        : `This video cannot be embedded here. Watch it directly on ${platformName}.`;

  // Use ambient blur + natural aspect-video when a standard landscape video is active
  // so video content is never stretched, cropped, or distorted.
  const useVerticalFrame = isLikelyShort && !thumbIsLandscape;

  return (
    <article
      data-testid={`reel-card-${reel.id}`}
      className="relative h-full w-full snap-start snap-always shrink-0 overflow-hidden bg-[#030811] text-white flex flex-col"
    >
      {/* Subtle Ambient Thumbnail Backdrop (prevents hard black bars on non-9:16 videos) */}
      {safeThumbnailUrl && !thumbFailed && (
        <img
          src={safeThumbnailUrl}
          alt=""
          aria-hidden="true"
          loading="lazy"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover scale-110 blur-2xl opacity-30"
        />
      )}

      {/* Subtle Emerald-Teal Atmospheric Wash when thumbnail is absent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(13,148,136,0.22),transparent_62%)]"
      />

      {/* Primary Video Stage */}
      {shouldMountPlayer ? (
        <>
          {/* Leave breathing room for floating top header so player controls stay unobstructed */}
          <div className="relative z-10 flex-1 min-h-0 w-full flex flex-col pt-[calc(max(0.75rem,env(safe-area-inset-top,0px))+5.5rem)]">
            <div className="relative flex-1 min-h-0 w-full flex items-center justify-center bg-black/40">
              {isYouTube ? (
                <div
                  className={
                    useVerticalFrame
                      ? 'relative h-full w-full bg-black'
                      : 'relative w-full aspect-video max-h-full bg-black'
                  }
                >
                  <div ref={ytContainerRef} className="h-full w-full" />
                  {playerLoading && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-black/75 pointer-events-none">
                      <RefreshCw className="h-8 w-8 animate-spin text-teal-300" />
                      <span className="text-xs font-medium text-white/85">
                        {lang === 'bn'
                          ? 'YouTube লোড হচ্ছে...'
                          : lang === 'ar'
                            ? 'جارٍ تحميل YouTube...'
                            : 'Loading YouTube...'}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                safeEmbedSrc && (
                  <div className="relative h-full w-full bg-black">
                    <iframe
                      key={reel.id}
                      src={safeEmbedSrc}
                      title={`${reel.title} — ${platformName}`}
                      className="h-full w-full border-0 bg-black"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      referrerPolicy="strict-origin-when-cross-origin"
                      loading="lazy"
                      onError={() =>
                        setEmbedError({
                          labelEn: 'This video could not be embedded here. Watch it on Facebook.',
                          labelBn: 'এই ভিডিওটি এখানে চালানো যায়নি। Facebook-এ দেখুন।',
                          labelAr: 'تعذر تضمين هذا الفيديو هنا. يمكنك مشاهدته على Facebook.',
                        })
                      }
                    />
                  </div>
                )
              )}
            </div>

            {/* Docked Bottom Info + Actions Strip when player is active (keeps YouTube controls 100% clear) */}
            <div className="relative z-20 shrink-0 bg-gradient-to-t from-[#030811] via-[#030811]/96 to-[#030811]/88 border-t border-white/10 pt-3 pb-[max(0.9rem,env(safe-area-inset-bottom,0px))] pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))]">
              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-teal-200/90">
                    <span>{platformName}</span>
                    <span aria-hidden="true" className="text-white/40">
                      ·
                    </span>
                    <span className="truncate">{categoryLabel}</span>
                    {durationLabel && (
                      <>
                        <span aria-hidden="true" className="text-white/40">
                          ·
                        </span>
                        <span className="tabular-nums text-white/75">{durationLabel}</span>
                      </>
                    )}
                  </div>

                  <h2 className="text-[14px] font-semibold text-white leading-snug line-clamp-2">
                    {reel.title}
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                    {reel.creatorName &&
                      (safeCreatorUrl ? (
                        <a
                          href={safeCreatorUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-emerald-300 hover:text-emerald-200 hover:underline truncate max-w-[200px]"
                        >
                          {reel.creatorName}
                        </a>
                      ) : (
                        <span className="font-semibold text-emerald-300 truncate max-w-[200px]">
                          {reel.creatorName}
                        </span>
                      ))}
                    {hasLongDescription && (
                      <button
                        type="button"
                        onClick={() => setDescriptionExpanded((v) => !v)}
                        aria-expanded={descriptionExpanded}
                        className="inline-flex items-center gap-0.5 text-white/75 hover:text-white font-medium cursor-pointer"
                      >
                        <span>{descriptionExpanded ? lessLabel : moreLabel}</span>
                        {descriptionExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronUp className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  {descriptionExpanded && hasLongDescription && (
                    <p className="max-h-28 overflow-y-auto pr-1 text-xs text-white/80 leading-relaxed whitespace-pre-line">
                      {trimmedDescription}
                    </p>
                  )}

                  {safeExternalUrl && (
                    <a
                      href={safeExternalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[11px] font-medium text-teal-200/85 hover:text-white pt-0.5"
                    >
                      <ExternalLink className="h-3 w-3 shrink-0" />
                      <span>{openExternalLabel}</span>
                    </a>
                  )}
                </div>

                {/* Horizontal Compact Action Cluster while player is active */}
                <div className="flex items-center gap-1 shrink-0">
                  {isYouTube && (
                    <button
                      type="button"
                      onClick={() => {
                        const player = ytPlayerRef.current;
                        if (player) {
                          try {
                            if (isMuted) {
                              player.unMute?.();
                              player.playVideo?.();
                            } else {
                              player.mute?.();
                            }
                          } catch {
                            // Ignore transient API errors
                          }
                        }
                        onToggleMute();
                      }}
                      aria-label={muteToggleLabel}
                      aria-pressed={!isMuted}
                      className={`min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center transition-transform active:scale-90 cursor-pointer ${
                        isMuted
                          ? 'bg-white/15 text-amber-300 hover:bg-white/22'
                          : 'bg-teal-500/25 text-teal-200 hover:bg-teal-500/35'
                      }`}
                    >
                      {isMuted ? (
                        <VolumeX className="h-5 w-5" />
                      ) : (
                        <Volume2 className="h-5 w-5" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleLike(reel)}
                    aria-label={likeLabel}
                    aria-pressed={isLiked}
                    className={`min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center transition-transform active:scale-90 cursor-pointer ${
                      isLiked
                        ? 'bg-rose-500/20 text-rose-400'
                        : 'bg-white/10 text-white hover:bg-white/18'
                    }`}
                  >
                    <Heart className={`h-5 w-5 ${isLiked ? 'fill-rose-400' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSave(reel)}
                    aria-label={saveLabel}
                    aria-pressed={isSaved}
                    className={`min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center transition-transform active:scale-90 cursor-pointer ${
                      isSaved
                        ? 'bg-teal-500/25 text-teal-300'
                        : 'bg-white/10 text-white hover:bg-white/18'
                    }`}
                  >
                    <Bookmark className={`h-5 w-5 ${isSaved ? 'fill-teal-300' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onShare(reel)}
                    aria-label={shareLabel}
                    className="min-h-[44px] min-w-[44px] rounded-full bg-white/10 text-white hover:bg-white/18 flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
                  >
                    <Share2 className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onReport(reel)}
                    aria-label={reportLabel}
                    className="min-h-[44px] min-w-[44px] rounded-full bg-white/10 text-white hover:bg-rose-500/25 flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
                  >
                    <Flag className="h-4.5 w-4.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : (
        /* Full-Bleed Vertical 9:16 Immersive Preview Stage */
        <div className="relative flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden">
          {safeThumbnailUrl && !thumbFailed ? (
            <img
              src={safeThumbnailUrl}
              alt={reel.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              onLoad={(e) => {
                const img = e.currentTarget;
                if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                  setThumbIsLandscape(img.naturalWidth > img.naturalHeight * 1.15);
                }
              }}
              onError={() => setThumbFailed(true)}
              className={
                thumbIsLandscape
                  ? 'relative z-0 max-h-full w-full object-contain'
                  : 'relative z-0 h-full w-full object-cover'
              }
            />
          ) : (
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(20,184,166,0.28),rgba(3,8,17,0.96)_68%)]"
            />
          )}

          {/* Measured Dark Scrim for High Contrast Over Any Video Frame */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/92 via-black/22 to-black/62"
          />

          {/* Center Offline / Auto-Initializing / Fallback State (no manual Play tap needed) */}
          <div className="relative z-10 flex flex-col items-center gap-3 px-6 text-center">
            {!isOnline ? (
              <div className="max-w-xs space-y-2.5 px-5 py-4 rounded-2xl bg-black/55 backdrop-blur-md">
                <WifiOff className="h-7 w-7 text-amber-300 mx-auto" />
                <p className="text-xs font-medium text-white/90 leading-relaxed">
                  {lang === 'bn'
                    ? 'ইন্টারনেট সংযোগ নেই। অনলাইনে এসে ভিডিওটি দেখুন।'
                    : lang === 'ar'
                      ? 'لا يوجد اتصال بالإنترنت. اتصل بالشبكة لمشاهدة الفيديو.'
                      : 'You are offline. Connect to the internet to stream this video.'}
                </p>
              </div>
            ) : canAttemptEmbed ? (
              isActive && (
                <div className="flex flex-col items-center gap-2 rounded-2xl bg-black/45 backdrop-blur-md px-5 py-3.5">
                  <RefreshCw className="h-6 w-6 animate-spin text-teal-300" />
                  <span className="text-xs font-medium text-white/85">
                    {lang === 'bn'
                      ? 'ভিডিও চালু হচ্ছে...'
                      : lang === 'ar'
                        ? 'جارٍ تشغيل الفيديو...'
                        : 'Starting video...'}
                  </span>
                </div>
              )
            ) : (
              <div className="max-w-xs space-y-3 rounded-2xl bg-black/65 backdrop-blur-md px-5 py-4 border border-white/15">
                <p className="text-xs font-medium text-white/95 leading-relaxed">
                  {fallbackMessage}
                </p>
                {safeExternalUrl && (
                  <a
                    href={safeExternalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#031214] text-xs font-bold transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    <span>{openExternalLabel}</span>
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Right-Side Vertical Action Bar (Instagram Reels / YouTube Shorts style) */}
          <div className="absolute z-20 ltr:right-[max(0.65rem,env(safe-area-inset-right,0px))] rtl:left-[max(0.65rem,env(safe-area-inset-left,0px))] bottom-[max(1.25rem,env(safe-area-inset-bottom,0px))] flex flex-col items-center gap-3.5">
            <button
              type="button"
              onClick={() => onToggleLike(reel)}
              aria-label={likeLabel}
              aria-pressed={isLiked}
              className="group flex flex-col items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded-xl"
            >
              <span
                className={`h-12 w-12 rounded-full backdrop-blur-md flex items-center justify-center transition-all duration-150 group-active:scale-90 ${
                  isLiked
                    ? 'bg-rose-500/30 text-rose-400 ring-1 ring-rose-400/60'
                    : 'bg-black/40 text-white hover:bg-black/60'
                }`}
              >
                <Heart className={`h-6 w-6 ${isLiked ? 'fill-rose-400' : ''}`} />
              </span>
              <span className="text-[11px] font-medium text-white/95 drop-shadow">
                {likeLabel}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSave(reel)}
              aria-label={saveLabel}
              aria-pressed={isSaved}
              className="group flex flex-col items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded-xl"
            >
              <span
                className={`h-12 w-12 rounded-full backdrop-blur-md flex items-center justify-center transition-all duration-150 group-active:scale-90 ${
                  isSaved
                    ? 'bg-teal-500/35 text-teal-200 ring-1 ring-teal-300/70'
                    : 'bg-black/40 text-white hover:bg-black/60'
                }`}
              >
                <Bookmark className={`h-6 w-6 ${isSaved ? 'fill-teal-200' : ''}`} />
              </span>
              <span className="text-[11px] font-medium text-white/95 drop-shadow">
                {saveLabel}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onShare(reel)}
              aria-label={shareLabel}
              className="group flex flex-col items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded-xl"
            >
              <span className="h-12 w-12 rounded-full bg-black/40 text-white hover:bg-black/60 backdrop-blur-md flex items-center justify-center transition-all duration-150 group-active:scale-90">
                <Share2 className="h-6 w-6" />
              </span>
              <span className="text-[11px] font-medium text-white/95 drop-shadow">
                {shareLabel}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onReport(reel)}
              aria-label={reportLabel}
              className="group flex flex-col items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded-xl"
            >
              <span className="h-12 w-12 rounded-full bg-black/40 text-white hover:bg-rose-500/30 backdrop-blur-md flex items-center justify-center transition-all duration-150 group-active:scale-90">
                <Flag className="h-5 w-5" />
              </span>
              <span className="text-[11px] font-medium text-white/95 drop-shadow">
                {reportLabel}
              </span>
            </button>

            {safeExternalUrl && (
              <a
                href={safeExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={openExternalLabel}
                className="group flex flex-col items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded-xl"
              >
                <span className="h-11 w-11 rounded-full bg-black/40 text-teal-200 hover:bg-black/60 backdrop-blur-md flex items-center justify-center transition-all duration-150 group-active:scale-90">
                  <ExternalLink className="h-5 w-5" />
                </span>
                <span className="text-[10px] font-medium text-teal-100/90 drop-shadow">
                  {platformName}
                </span>
              </a>
            )}
          </div>

          {/* Bottom Information Overlay */}
          <div className="absolute z-20 bottom-0 inset-x-0 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] ltr:pl-[max(1rem,env(safe-area-inset-left,0px))] ltr:pr-[4.75rem] rtl:pr-[max(1rem,env(safe-area-inset-right,0px))] rtl:pl-[4.75rem] pointer-events-none">
            <div className="pointer-events-auto space-y-2 max-w-[34rem]">
              {/* Clean Unboxed Metadata Line */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-teal-200/95 drop-shadow">
                <span>{platformName}</span>
                <span aria-hidden="true" className="text-white/45">
                  ·
                </span>
                <span>{categoryLabel}</span>
                {durationLabel && (
                  <>
                    <span aria-hidden="true" className="text-white/45">
                      ·
                    </span>
                    <span className="tabular-nums text-white/85">{durationLabel}</span>
                  </>
                )}
              </div>

              {/* Channel Name */}
              {reel.creatorName && (
                <div className="flex items-center gap-2 min-w-0">
                  {safeCreatorUrl ? (
                    <a
                      href={safeCreatorUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-semibold text-white hover:text-emerald-200 hover:underline truncate drop-shadow"
                    >
                      {reel.creatorName}
                    </a>
                  ) : (
                    <span className="text-sm font-semibold text-white truncate drop-shadow">
                      {reel.creatorName}
                    </span>
                  )}
                </div>
              )}

              {/* Video Title */}
              <h2 className="text-[15px] font-semibold text-white leading-snug line-clamp-2 drop-shadow">
                {reel.title}
              </h2>

              {/* Expandable Description */}
              {hasLongDescription && (
                <div className="space-y-1.5">
                  {descriptionExpanded ? (
                    <div className="max-h-36 overflow-y-auto rounded-2xl bg-black/65 backdrop-blur-md p-3 border border-white/12">
                      <p className="text-xs text-white/90 leading-relaxed whitespace-pre-line">
                        {trimmedDescription}
                      </p>
                      <button
                        type="button"
                        onClick={() => setDescriptionExpanded(false)}
                        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-teal-300 hover:text-teal-200 cursor-pointer"
                      >
                        <span>{lessLabel}</span>
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDescriptionExpanded(true)}
                      aria-expanded={false}
                      className="flex items-end gap-1.5 text-start text-xs text-white/80 hover:text-white cursor-pointer group"
                    >
                      <span className="line-clamp-2 leading-relaxed">{trimmedDescription}</span>
                      <span className="shrink-0 font-semibold text-teal-300 group-hover:text-teal-200">
                        {moreLabel}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {/* Clear Platform Attribution Link */}
              {safeExternalUrl && (
                <a
                  href={safeExternalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white/80 hover:text-teal-200 transition-colors"
                >
                  <ExternalLink className="h-3 w-3 shrink-0" />
                  <span>{openExternalLabel}</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
