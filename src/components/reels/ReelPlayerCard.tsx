import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  ExternalLink,
  Flag,
  Play,
  RefreshCw,
  Share2,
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

export function ReelPlayerCard({
  reel,
  isActive,
  isPageVisible,
  isOnline,
  isSaved,
  categoryLabel,
  lang,
  onToggleSave,
  onShare,
  onReport,
}: {
  reel: PublicReelItem;
  isActive: boolean;
  isPageVisible: boolean;
  isOnline: boolean;
  isSaved: boolean;
  categoryLabel: string;
  lang: AppLanguage;
  onToggleSave: (reel: PublicReelItem) => void;
  onShare: (reel: PublicReelItem) => void;
  onReport: (reel: PublicReelItem) => void;
}) {
  const [userRequestedPlay, setUserRequestedPlay] = useState(false);
  const [playerLoading, setPlayerLoading] = useState(false);
  const [embedError, setEmbedError] = useState<{
    labelEn: string;
    labelBn: string;
    labelAr: string;
  } | null>(null);

  const ytContainerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);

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

  const canAttemptEmbed =
    reel.embedSupported &&
    isOnline &&
    !embedError &&
    (isYouTube ? Boolean(youtubeVideoId) : Boolean(safeEmbedSrc));

  const shouldMountPlayer = isActive && isPageVisible && canAttemptEmbed && userRequestedPlay;

  // Pause and release player state whenever this card leaves view or app goes to background.
  useEffect(() => {
    if (!isActive || !isPageVisible) {
      setUserRequestedPlay(false);
      setPlayerLoading(false);
      if (isYouTube) {
        releaseActiveYouTubePlayer(reel.id);
        ytPlayerRef.current = null;
      }
    }
  }, [isActive, isPageVisible, isYouTube, reel.id]);

  // Official YouTube IFrame Player API lifecycle — strictly initialized only on active + play tap.
  useEffect(() => {
    if (!isYouTube || !shouldMountPlayer || !youtubeVideoId) return;
    const mountEl = ytContainerRef.current;
    if (!mountEl) return;

    let cancelled = false;
    setPlayerLoading(true);
    setEmbedError(null);

    // Create a fresh inner mount node so YT.Player.destroy() never clobbers React's container div.
    mountEl.textContent = '';
    const inner = document.createElement('div');
    inner.style.width = '100%';
    inner.style.height = '100%';
    mountEl.appendChild(inner);

    void loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled) return;
        const player = new YT.Player(inner, {
          width: '100%',
          height: '100%',
          videoId: youtubeVideoId,
          // Preserve official YouTube branding, advertisements, and playback controls.
          host: 'https://www.youtube.com',
          playerVars: {
            autoplay: 1,
            controls: 1,
            playsinline: 1,
            rel: 0,
            fs: 1,
            enablejsapi: 1,
            origin: typeof window !== 'undefined' ? window.location.origin : undefined,
          },
          events: {
            onReady: () => {
              if (!cancelled) setPlayerLoading(false);
            },
            onError: (evt) => {
              if (cancelled) return;
              const info = describeYouTubePlayerError(Number(evt?.data ?? 0));
              setPlayerLoading(false);
              setUserRequestedPlay(false);
              releaseActiveYouTubePlayer(reel.id);
              ytPlayerRef.current = null;
              setEmbedError({
                labelEn: info.labelEn,
                labelBn: info.labelBn,
                labelAr: info.labelAr,
              });
            },
          },
        });
        ytPlayerRef.current = player;
        registerActiveYouTubePlayer(reel.id, player);
      })
      .catch(() => {
        if (cancelled) return;
        setPlayerLoading(false);
        setUserRequestedPlay(false);
        setEmbedError({
          labelEn: 'YouTube player could not be loaded. Open the video directly on YouTube.',
          labelBn: 'YouTube প্লেয়ার লোড করা যায়নি। সরাসরি YouTube-এ খুলুন।',
          labelAr: 'تعذر تحميل مشغل YouTube. افتح الفيديو مباشرة على YouTube.',
        });
      });

    return () => {
      cancelled = true;
      releaseActiveYouTubePlayer(reel.id);
      ytPlayerRef.current = null;
      if (mountEl) mountEl.textContent = '';
    };
  }, [isYouTube, shouldMountPlayer, youtubeVideoId, reel.id]);

  // Ensure unmount always releases any lingering player instance.
  useEffect(() => {
    return () => {
      if (isYouTube) {
        releaseActiveYouTubePlayer(reel.id);
        ytPlayerRef.current = null;
      }
    };
  }, [isYouTube, reel.id]);

  const durationLabel = formatReelDuration(reel.durationSeconds);
  const platformName = isYouTube ? 'YouTube' : 'Facebook';
  const showShortBadge =
    isYouTube &&
    isLikelyYouTubeShort({
      durationSeconds: reel.durationSeconds,
      title: reel.title,
      description: reel.description,
    });
  const platformBadgeClass = isYouTube
    ? 'bg-red-600/90 text-white'
    : 'bg-[#1877F2]/90 text-white';

  const openExternalLabel =
    lang === 'bn'
      ? `${platformName}-এ খুলুন`
      : lang === 'ar'
        ? `افتح على ${platformName}`
        : `Open on ${platformName}`;

  const tapToPlayLabel =
    lang === 'bn'
      ? 'ভিডিও চালাতে ট্যাপ করুন'
      : lang === 'ar'
        ? 'اضغط لتشغيل الفيديو'
        : 'Tap to play';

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

  return (
    <article
      data-testid={`reel-card-${reel.id}`}
      className="relative h-full w-full snap-start snap-always shrink-0 overflow-hidden bg-[#061523] text-white flex flex-col justify-between"
    >
      {/* Background / Official Embedded Player Area */}
      <div className="relative flex-1 min-h-0 w-full flex items-center justify-center bg-gradient-to-b from-[#072638] via-[#061523] to-[#040E18]">
        {shouldMountPlayer ? (
          isYouTube ? (
            <div className="relative h-full w-full bg-black">
              <div ref={ytContainerRef} className="h-full w-full" />
              {playerLoading && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/70 pointer-events-none">
                  <RefreshCw className="h-7 w-7 animate-spin text-teal-300" />
                </div>
              )}
            </div>
          ) : (
            safeEmbedSrc && (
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
            )
          )
        ) : (
          <div className="relative h-full w-full flex items-center justify-center">
            {safeThumbnailUrl ? (
              <img
                src={safeThumbnailUrl}
                alt={reel.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover opacity-80"
              />
            ) : (
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(13,148,136,0.38),transparent_62%)]"
              />
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-[#040E18]/92 via-[#040E18]/28 to-[#040E18]/55 pointer-events-none" />

            <div className="relative z-10 flex flex-col items-center gap-3 px-6 text-center">
              {!isOnline ? (
                <>
                  <div className="h-14 w-14 rounded-full bg-white/12 border border-white/25 flex items-center justify-center">
                    <WifiOff className="h-6 w-6 text-amber-300" />
                  </div>
                  <p className="text-xs font-medium text-teal-100/90 max-w-xs">
                    {lang === 'bn'
                      ? 'ইন্টারনেট সংযোগ নেই। অনলাইনে এসে ভিডিওটি দেখুন।'
                      : lang === 'ar'
                        ? 'لا يوجد اتصال بالإنترنت. اتصل بالشبكة لمشاهدة الفيديو.'
                        : 'You are offline. Connect to the internet to stream this video.'}
                  </p>
                </>
              ) : canAttemptEmbed ? (
                <button
                  type="button"
                  onClick={() => setUserRequestedPlay(true)}
                  aria-label={tapToPlayLabel}
                  className="group flex flex-col items-center gap-2.5 cursor-pointer"
                >
                  <span className="h-16 w-16 rounded-full bg-teal-500/90 group-hover:bg-teal-400 border-2 border-white/80 shadow-xl flex items-center justify-center transition-transform group-hover:scale-105">
                    <Play className="h-7 w-7 text-white fill-white ltr:ml-0.5 rtl:mr-0.5" />
                  </span>
                  <span className="text-xs font-semibold tracking-wide text-white/95 drop-shadow">
                    {tapToPlayLabel}
                  </span>
                </button>
              ) : (
                <div className="rounded-2xl border border-white/20 bg-black/55 backdrop-blur-md px-5 py-4 max-w-xs space-y-2.5">
                  <p className="text-xs font-medium text-white/95 leading-relaxed">
                    {fallbackMessage}
                  </p>
                  {safeExternalUrl && (
                    <a
                      href={safeExternalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-4 rounded-xl bg-white text-[#072638] text-xs font-bold hover:bg-teal-50 transition-colors"
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      <span>{openExternalLabel}</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Top Source Platform & Category Indicators */}
        <div className="absolute top-3 inset-x-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide shadow ${platformBadgeClass}`}
            >
              <span>{platformName}</span>
            </span>
            {showShortBadge && (
              <span className="rounded-full bg-black/65 backdrop-blur-sm border border-white/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200 shrink-0">
                Short
              </span>
            )}
            <span className="rounded-full bg-black/55 backdrop-blur-sm border border-white/20 px-2.5 py-1 text-[10px] font-semibold text-white/95 truncate">
              {categoryLabel}
            </span>
          </div>
          {durationLabel && (
            <span className="rounded-full bg-black/60 backdrop-blur-sm px-2 py-0.5 text-[10px] font-mono-num font-semibold text-white/90 shrink-0">
              {durationLabel}
            </span>
          )}
        </div>
      </div>

      {/* Bottom Metadata & Action Bar (kept outside player so official controls remain unobstructed) */}
      <div className="shrink-0 bg-[#05121F] border-t border-white/10 px-4 py-3 flex items-end justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="text-sm font-bold text-white leading-snug line-clamp-2">
            {reel.title}
          </h3>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-teal-100/80">
            {reel.creatorName && (
              safeCreatorUrl ? (
                <a
                  href={safeCreatorUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-amber-200/95 hover:underline truncate max-w-[180px]"
                >
                  {reel.creatorName}
                </a>
              ) : (
                <span className="font-semibold text-amber-200/95 truncate max-w-[180px]">
                  {reel.creatorName}
                </span>
              )
            )}
            {safeExternalUrl && (
              <a
                href={safeExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-teal-200/90 hover:text-white underline-offset-2 hover:underline"
              >
                <ExternalLink className="h-3 w-3 shrink-0" />
                <span>{openExternalLabel}</span>
              </a>
            )}
          </div>
        </div>

        {/* Save, Share, Report Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onToggleSave(reel)}
            aria-label={isSaved ? 'Remove from saved' : 'Save reel'}
            aria-pressed={isSaved}
            className={`h-10 w-10 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
              isSaved
                ? 'border-amber-300/70 bg-amber-400/20 text-amber-300'
                : 'border-white/18 bg-white/8 text-white/90 hover:bg-white/16'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-amber-300' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => onShare(reel)}
            aria-label="Share reel"
            className="h-10 w-10 rounded-full border border-white/18 bg-white/8 text-white/90 hover:bg-white/16 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Share2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onReport(reel)}
            aria-label="Report reel"
            className="h-10 w-10 rounded-full border border-white/18 bg-white/8 text-white/90 hover:bg-rose-500/25 hover:border-rose-400/50 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Flag className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
