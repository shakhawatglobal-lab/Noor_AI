import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Moon,
  RotateCcw,
  Sun,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PrintedQuranEdition } from '../../data/printedQuranEditions';
import {
  formatBytes,
  readPdfByteRange,
  saveReaderProgress,
  togglePdfBookmark,
  type PrintedQuranRecord,
} from '../../services/printedQuranStorage';
import { resolvePublicAsset } from '../../utils/assetUrl';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

class IndexedDbPdfRangeTransport extends pdfjsLib.PDFDataRangeTransport {
  private isAborted = false;

  constructor(
    private readonly editionId: string,
    private readonly chunkSize: number,
    totalBytes: number
  ) {
    super(totalBytes, null, false);
  }

  override requestDataRange(begin: number, end: number): void {
    if (this.isAborted) return;
    void readPdfByteRange(this.editionId, this.chunkSize, this.length, begin, end)
      .then((bytes) => {
        if (!this.isAborted) {
          this.onDataRange(begin, bytes);
        }
      })
      .catch(() => {
        if (!this.isAborted) {
          this.onDataRange(begin, new Uint8Array(0));
        }
      });
  }

  override abort(): void {
    this.isAborted = true;
    super.abort();
  }
}

interface PrintedQuranReaderProps {
  edition: PrintedQuranEdition;
  record: PrintedQuranRecord;
  language: 'en' | 'bn' | 'ar';
  initialDarkChrome: boolean;
  onClose: () => void;
}

interface CachedRenderedPage {
  pageNum: number;
  scaleKey: string;
  canvas: HTMLCanvasElement;
  cssWidth: number;
  cssHeight: number;
}

type FlipDirection = 'next' | 'prev';

interface ActiveFlipSession {
  direction: FlipDirection;
  fromPage: number;
  toPage: number;
  totalW: number;
  totalH: number;
  w1: number;
  w2: number;
  w3: number;
  initialProgress: number;
  reducedMotion: boolean;
}

interface DragTracker {
  source: 'pointer' | 'touch';
  pointerId: number | null;
  edge: 'left' | 'right';
  startX: number;
  startY: number;
  lastX: number;
  lastTime: number;
  velocityX: number;
  scrollLeft: number;
  scrollTop: number;
  maxScrollLeft: number;
  flipSpan: number;
  locked: boolean;
  aborted: boolean;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp(t, 0, 1), 3);
}

function prefersReducedMotionOrLowPower(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function PrintedQuranReader({
  edition,
  record,
  language,
  initialDarkChrome,
  onClose,
}: PrintedQuranReaderProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const bookWrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

  // Page cache & pre-render dedupe (preserves sharpness and avoids duplicate renders)
  const pageCacheRef = useRef<Map<number, CachedRenderedPage>>(new Map());
  const inFlightRenderRef = useRef<Map<number, Promise<CachedRenderedPage | null>>>(
    new Map()
  );

  // Pinch & scrub refs
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);
  const pinchOccurredRef = useRef<boolean>(false);
  const swipeToastTimerRef = useRef<number | null>(null);
  const savedCoverOnceRef = useRef<boolean>(Boolean(record.customCoverDataUrl));
  const isScrubbingRef = useRef<boolean>(false);
  const latestScrubPageRef = useRef<number | null>(null);

  // 3D Page-Flip Engine Refs (direct DOM style updates at 60fps, zero drag re-renders)
  const dragTrackerRef = useRef<DragTracker | null>(null);
  const activeFlipRef = useRef<ActiveFlipSession | null>(null);
  const flipProgressRef = useRef<number>(0);
  const flipAnimRafRef = useRef<number | null>(null);
  const dragRafRef = useRef<number | null>(null);
  const isAnimatingSettleRef = useRef<boolean>(false);
  const flipStartGuardRef = useRef<boolean>(false);

  const revealCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const underShadowRef = useRef<HTMLDivElement | null>(null);
  const fallbackSheetRef = useRef<HTMLDivElement | null>(null);
  const fallbackCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const panel1Ref = useRef<HTMLDivElement | null>(null);
  const panel2Ref = useRef<HTMLDivElement | null>(null);
  const panel3Ref = useRef<HTMLDivElement | null>(null);
  const frontStrip1Ref = useRef<HTMLCanvasElement | null>(null);
  const frontStrip2Ref = useRef<HTMLCanvasElement | null>(null);
  const frontStrip3Ref = useRef<HTMLCanvasElement | null>(null);
  const backStrip1Ref = useRef<HTMLCanvasElement | null>(null);
  const backStrip2Ref = useRef<HTMLCanvasElement | null>(null);
  const backStrip3Ref = useRef<HTMLCanvasElement | null>(null);
  const frontShade1Ref = useRef<HTMLDivElement | null>(null);
  const frontShade2Ref = useRef<HTMLDivElement | null>(null);
  const frontShade3Ref = useRef<HTMLDivElement | null>(null);
  const backShade1Ref = useRef<HTMLDivElement | null>(null);
  const backShade2Ref = useRef<HTMLDivElement | null>(null);
  const backShade3Ref = useRef<HTMLDivElement | null>(null);
  const sheetRootRef = useRef<HTMLDivElement | null>(null);

  const [numPages, setNumPages] = useState<number>(record.totalPages ?? 0);
  const [pageNumber, setPageNumber] = useState<number>(Math.max(1, record.lastPage || 1));
  const [pageInput, setPageInput] = useState<string>(String(Math.max(1, record.lastPage || 1)));
  const [scrubPage, setScrubPage] = useState<number | null>(null);
  const [activeFlip, setActiveFlip] = useState<ActiveFlipSession | null>(null);
  const [isDraggingFlip, setIsDraggingFlip] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(1);
  const [darkChrome, setDarkChrome] = useState<boolean>(initialDarkChrome);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [bookmarks, setBookmarks] = useState<number[]>(record.bookmarks ?? []);
  const [showBookmarksMenu, setShowBookmarksMenu] = useState<boolean>(false);
  const [loadingDoc, setLoadingDoc] = useState<boolean>(true);
  const [renderingPage, setRenderingPage] = useState<boolean>(false);
  const [swipeFeedback, setSwipeFeedback] = useState<string | null>(null);
  const [docError, setDocError] = useState<string | null>(null);
  const [stageWidth, setStageWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.min(window.innerWidth - 32, 920) : 820
  );

  const currentDpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2.25) : 1;
  const activeScaleKey = `${Math.round(stageWidth)}_${zoom.toFixed(2)}_${currentDpr.toFixed(2)}`;

  useEffect(() => {
    activeFlipRef.current = activeFlip;
  }, [activeFlip]);

  // Clear rendered canvas cache cleanly when scale/zoom/stageWidth changes
  useEffect(() => {
    pageCacheRef.current.clear();
    inFlightRenderRef.current.clear();
  }, [activeScaleKey]);

  // Open offline PDF document cleanly via IndexedDB range transport (no full 200 MB RAM copy)
  useEffect(() => {
    let cancelled = false;
    let activeTask: pdfjsLib.PDFDocumentLoadingTask | null = null;
    let activeTransport: IndexedDbPdfRangeTransport | null = null;

    setLoadingDoc(true);
    setDocError(null);
    pageCacheRef.current.clear();
    inFlightRenderRef.current.clear();

    (async () => {
      try {
        activeTransport = new IndexedDbPdfRangeTransport(
          edition.id,
          record.chunkSize,
          record.totalBytes
        );
        activeTask = pdfjsLib.getDocument({
          range: activeTransport,
          rangeChunkSize: 256 * 1024,
          disableAutoFetch: true,
          disableStream: true,
          wasmUrl: resolvePublicAsset('pdfjs/wasm/'),
          standardFontDataUrl: resolvePublicAsset('pdfjs/standard_fonts/'),
          cMapUrl: resolvePublicAsset('pdfjs/cmaps/'),
          cMapPacked: true,
        });
        const pdf = await activeTask.promise;
        if (cancelled) {
          await pdf.cleanup();
          return;
        }
        pdfDocRef.current = pdf;
        setNumPages(pdf.numPages);
        const clampedStart = Math.max(1, Math.min(pdf.numPages, record.lastPage || 1));
        setPageNumber(clampedStart);
        setPageInput(String(clampedStart));
        void saveReaderProgress(edition.id, clampedStart, pdf.numPages);
      } catch (err) {
        if (!cancelled) {
          setDocError(
            err instanceof Error
              ? err.message
              : 'Unable to open offline PDF file. The download may be incomplete.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingDoc(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }
      if (activeTransport) {
        activeTransport.abort();
      }
      if (activeTask) {
        void activeTask.destroy().catch(() => {});
      }
      if (pdfDocRef.current) {
        void pdfDocRef.current.cleanup().catch(() => {});
        pdfDocRef.current = null;
      }
      pageCacheRef.current.clear();
      inFlightRenderRef.current.clear();
    };
  }, [edition.id, record.chunkSize, record.totalBytes]);

  // Keep stageWidth responsive on resize / orientationchange / fullscreen toggle
  useEffect(() => {
    const updateWidth = () => {
      if (stageRef.current) {
        setStageWidth(Math.max(260, stageRef.current.clientWidth - 24));
      }
    };
    const onOrientationChange = () => {
      window.setTimeout(updateWidth, 120);
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);
    window.addEventListener('orientationchange', onOrientationChange);
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      setTimeout(updateWidth, 80);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('resize', updateWidth);
      window.removeEventListener('orientationchange', onOrientationChange);
      document.removeEventListener('fullscreenchange', onFsChange);
      if (swipeToastTimerRef.current) {
        window.clearTimeout(swipeToastTimerRef.current);
      }
      if (flipAnimRafRef.current !== null) {
        window.cancelAnimationFrame(flipAnimRafRef.current);
      }
      if (dragRafRef.current !== null) {
        window.cancelAnimationFrame(dragRafRef.current);
      }
    };
  }, []);

  const renderPageToCache = useCallback(
    async (
      targetPage: number,
      pdf: pdfjsLib.PDFDocumentProxy,
      scaleKey: string,
      anchorPage: number,
      trackRenderTask = false
    ): Promise<CachedRenderedPage | null> => {
      if (targetPage < 1 || targetPage > pdf.numPages) return null;

      const existing = pageCacheRef.current.get(targetPage);
      if (existing && existing.scaleKey === scaleKey) {
        return existing;
      }

      const inflight = inFlightRenderRef.current.get(targetPage);
      if (inflight) {
        return inflight;
      }

      const job = (async () => {
        try {
          const page = await pdf.getPage(targetPage);
          const baseViewport = page.getViewport({ scale: 1 });
          const maxFitWidth = Math.min(stageWidth, 920);
          const fitScale = Math.max(0.35, Math.min(2.4, maxFitWidth / baseViewport.width));
          const effectiveScale = fitScale * zoom;
          const viewport = page.getViewport({ scale: effectiveScale });
          const dpr = Math.min(window.devicePixelRatio || 1, 2.25);

          const offscreen = document.createElement('canvas');
          offscreen.width = Math.max(1, Math.floor(viewport.width * dpr));
          offscreen.height = Math.max(1, Math.floor(viewport.height * dpr));
          const ctx = offscreen.getContext('2d', { alpha: false });
          if (!ctx) return null;

          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, offscreen.width, offscreen.height);

          const task = page.render({
            canvasContext: ctx,
            viewport,
            canvas: offscreen,
            transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
          });
          if (trackRenderTask) {
            renderTaskRef.current = task;
          }
          await task.promise;
          if (trackRenderTask && renderTaskRef.current === task) {
            renderTaskRef.current = null;
          }

          const entry: CachedRenderedPage = {
            pageNum: targetPage,
            scaleKey,
            canvas: offscreen,
            cssWidth: Math.floor(viewport.width),
            cssHeight: Math.floor(viewport.height),
          };
          pageCacheRef.current.set(targetPage, entry);

          // Evict farthest pages if cache > 5 pages to keep mobile memory lean
          if (pageCacheRef.current.size > 5) {
            let farthestKey: number | null = null;
            let maxDist = -1;
            for (const key of pageCacheRef.current.keys()) {
              const dist = Math.abs(key - anchorPage);
              if (dist > maxDist) {
                maxDist = dist;
                farthestKey = key;
              }
            }
            if (farthestKey !== null && farthestKey !== anchorPage) {
              pageCacheRef.current.delete(farthestKey);
            }
          }

          return entry;
        } catch (err) {
          const errName =
            err && typeof err === 'object' && 'name' in err
              ? String((err as { name?: string }).name)
              : '';
          if (errName === 'RenderingCancelledException') {
            return null;
          }
          throw err;
        } finally {
          inFlightRenderRef.current.delete(targetPage);
        }
      })();

      inFlightRenderRef.current.set(targetPage, job);
      return job;
    },
    [stageWidth, zoom]
  );

  const blitCachedToVisibleCanvas = useCallback((cached: CachedRenderedPage) => {
    const canvas = canvasRef.current;
    if (!canvas) return false;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return false;
    if (canvas.width !== cached.canvas.width || canvas.height !== cached.canvas.height) {
      canvas.width = cached.canvas.width;
      canvas.height = cached.canvas.height;
    }
    canvas.style.width = `${cached.cssWidth}px`;
    canvas.style.height = `${cached.cssHeight}px`;
    ctx.drawImage(cached.canvas, 0, 0);
    return true;
  }, []);

  // Render active page crisply & pre-warm adjacent pages (+1, -1) for instant physical page-curl
  useEffect(() => {
    const pdf = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!pdf || !canvas || loadingDoc || numPages === 0) return;

    let cancelled = false;
    const cachedImmediate = pageCacheRef.current.get(pageNumber);
    if (cachedImmediate && cachedImmediate.scaleKey === activeScaleKey) {
      blitCachedToVisibleCanvas(cachedImmediate);
      setRenderingPage(false);
    } else {
      setRenderingPage(true);
    }

    const run = async () => {
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }

      try {
        const entry = await renderPageToCache(
          pageNumber,
          pdf,
          activeScaleKey,
          pageNumber,
          true
        );
        if (cancelled || !entry) return;

        blitCachedToVisibleCanvas(entry);

        // Capture a clean cover thumbnail for locally imported PDFs on first render of page 1
        let capturedCover: string | undefined;
        if (
          record.sourceKind === 'imported' &&
          pageNumber === 1 &&
          !savedCoverOnceRef.current
        ) {
          try {
            const thumbCanvas = document.createElement('canvas');
            const thumbW = 280;
            const thumbH = Math.max(
              180,
              Math.round((entry.canvas.height / entry.canvas.width) * thumbW)
            );
            thumbCanvas.width = thumbW;
            thumbCanvas.height = thumbH;
            const thumbCtx = thumbCanvas.getContext('2d');
            if (thumbCtx) {
              thumbCtx.fillStyle = '#ffffff';
              thumbCtx.fillRect(0, 0, thumbW, thumbH);
              thumbCtx.drawImage(entry.canvas, 0, 0, thumbW, thumbH);
              capturedCover = thumbCanvas.toDataURL('image/jpeg', 0.72);
              savedCoverOnceRef.current = true;
            }
          } catch {
            // ignore thumbnail export error
          }
        }

        void saveReaderProgress(edition.id, pageNumber, numPages, capturedCover);
        setRenderingPage(false);

        // Pre-warm adjacent pages sequentially in idle budget so page-curl reveals instantly
        if (!cancelled && pageNumber + 1 <= numPages) {
          await renderPageToCache(pageNumber + 1, pdf, activeScaleKey, pageNumber, false).catch(
            () => null
          );
        }
        if (!cancelled && pageNumber - 1 >= 1) {
          await renderPageToCache(pageNumber - 1, pdf, activeScaleKey, pageNumber, false).catch(
            () => null
          );
        }
      } catch (err) {
        if (!cancelled) {
          setDocError(
            err instanceof Error ? err.message : 'Unable to render this Mushaf page.'
          );
          setRenderingPage(false);
        }
      }
    };

    void run();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }
    };
  }, [
    edition.id,
    loadingDoc,
    numPages,
    pageNumber,
    activeScaleKey,
    record.sourceKind,
    renderPageToCache,
    blitCachedToVisibleCanvas,
  ]);

  const stopFlipAnimation = useCallback(() => {
    if (flipAnimRafRef.current !== null) {
      window.cancelAnimationFrame(flipAnimRafRef.current);
      flipAnimRafRef.current = null;
    }
    if (dragRafRef.current !== null) {
      window.cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }
    isAnimatingSettleRef.current = false;
  }, []);

  const showBriefPageToast = useCallback(
    (targetPage: number) => {
      if (numPages <= 0) return;
      setSwipeFeedback(`Page ${targetPage} / ${numPages}`);
      if (swipeToastTimerRef.current) {
        window.clearTimeout(swipeToastTimerRef.current);
      }
      swipeToastTimerRef.current = window.setTimeout(() => {
        setSwipeFeedback(null);
      }, 950);
    },
    [numPages]
  );

  const goToPage = useCallback(
    (target: number) => {
      if (numPages <= 0) return;
      stopFlipAnimation();
      setActiveFlip(null);
      setIsDraggingFlip(false);
      dragTrackerRef.current = null;
      const clamped = Math.max(1, Math.min(numPages, Math.round(target)));
      const cached = pageCacheRef.current.get(clamped);
      if (cached && cached.scaleKey === activeScaleKey) {
        blitCachedToVisibleCanvas(cached);
      }
      setPageNumber(clamped);
      setPageInput(String(clamped));
      if (stageRef.current) {
        stageRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [numPages, stopFlipAnimation, activeScaleKey, blitCachedToVisibleCanvas]
  );

  // Apply GPU-only 3D transforms & lighting for progress p in [0, 1] without touching React state
  const applyFlipVisualProgress = useCallback(
    (progress: number, session: ActiveFlipSession) => {
      const p = clamp(progress, 0, 1);
      flipProgressRef.current = p;

      if (session.reducedMotion) {
        const sheet = fallbackSheetRef.current;
        if (sheet) {
          if (session.direction === 'next') {
            sheet.style.transform = `translateX(${Math.round(p * 48)}px)`;
            sheet.style.opacity = String(1 - p);
          } else {
            sheet.style.transform = `translateX(${Math.round((1 - p) * -48)}px)`;
            sheet.style.opacity = String(p);
          }
        }
        if (underShadowRef.current) {
          underShadowRef.current.style.opacity = String(Math.sin(p * Math.PI) * 0.4);
        }
        return;
      }

      const panel1 = panel1Ref.current;
      const panel2 = panel2Ref.current;
      const panel3 = panel3Ref.current;
      const root = sheetRootRef.current;
      const underShadow = underShadowRef.current;
      if (!panel1 || !panel2 || !panel3 || !root) return;

      const liftWave = Math.sin(clamp(p, 0, 1) * Math.PI);

      let deg1 = 0;
      let deg2 = 0;
      let deg3 = 0;
      let sheetOpacity = 1;
      let liftZ = liftWave * 14;
      let archSkew = -liftWave * 1.4;

      if (session.direction === 'next') {
        // Left edge lifted and turned RIGHT around the RIGHT spine (+theta rotates free left edge toward +Z and right)
        deg1 = Math.max(0, (p - 0.12) / 0.88) * 168;
        deg2 = liftWave * 22;
        deg3 = liftWave * 34;
        if (p > 0.78) {
          sheetOpacity = clamp(1 - (p - 0.78) / 0.22, 0, 1);
        }
      } else {
        // Returning previous page lifted from RIGHT edge and unfolded toward LEFT
        const reverseT = 1 - p;
        deg1 = 132 * Math.pow(reverseT, 0.92);
        deg2 = liftWave * 18 + reverseT * 10;
        deg3 = liftWave * 26 + reverseT * 14;
        if (p < 0.14) {
          sheetOpacity = clamp(0.28 + (p / 0.14) * 0.72, 0.28, 1);
        }
        archSkew = liftWave * 1.2;
      }

      root.style.opacity = String(sheetOpacity);
      root.style.transform = `translate3d(0, 0, ${liftZ.toFixed(1)}px) skewY(${archSkew.toFixed(2)}deg)`;

      panel1.style.transform = `rotateY(${deg1.toFixed(2)}deg)`;
      panel2.style.transform = `rotateY(${deg2.toFixed(2)}deg)`;
      panel3.style.transform = `rotateY(${deg3.toFixed(2)}deg)`;

      // Dynamic cylindrical fold highlight + shadow across front & back strips
      const spineShadowAlpha = clamp(liftWave * 0.28, 0, 0.32);
      const curlHighlightAlpha = clamp(liftWave * 0.32, 0, 0.34);
      const foldShadowAlpha = clamp(liftWave * 0.24, 0, 0.26);

      if (frontShade1Ref.current) {
        frontShade1Ref.current.style.background = `linear-gradient(to left, rgba(7,16,34,${spineShadowAlpha.toFixed(
          3
        )}) 0%, rgba(255,255,255,${(curlHighlightAlpha * 0.35).toFixed(3)}) 68%, rgba(7,16,34,${(
          foldShadowAlpha * 0.45
        ).toFixed(3)}) 100%)`;
      }
      if (frontShade2Ref.current) {
        frontShade2Ref.current.style.background = `linear-gradient(to left, rgba(7,16,34,${(
          foldShadowAlpha * 0.55
        ).toFixed(3)}) 0%, rgba(255,255,255,${curlHighlightAlpha.toFixed(
          3
        )}) 46%, rgba(7,16,34,${(foldShadowAlpha * 0.75).toFixed(3)}) 100%)`;
      }
      if (frontShade3Ref.current) {
        frontShade3Ref.current.style.background = `linear-gradient(to left, rgba(7,16,34,${(
          foldShadowAlpha * 0.8
        ).toFixed(3)}) 0%, rgba(255,255,255,${(curlHighlightAlpha * 0.85).toFixed(
          3
        )}) 55%, rgba(7,16,34,0.06) 100%)`;
      }

      const backShadow = clamp(0.08 + liftWave * 0.26, 0.08, 0.36);
      if (backShade1Ref.current) {
        backShade1Ref.current.style.background = `linear-gradient(to right, rgba(15,23,42,${(
          backShadow * 0.9
        ).toFixed(3)}) 0%, rgba(255,250,240,0.22) 65%, rgba(15,23,42,0.08) 100%)`;
      }
      if (backShade2Ref.current) {
        backShade2Ref.current.style.background = `linear-gradient(to right, rgba(15,23,42,${(
          backShadow * 0.55
        ).toFixed(3)}) 0%, rgba(255,252,245,0.34) 50%, rgba(15,23,42,${(
          backShadow * 0.75
        ).toFixed(3)}) 100%)`;
      }
      if (backShade3Ref.current) {
        backShade3Ref.current.style.background = `linear-gradient(to right, rgba(15,23,42,${(
          backShadow * 0.65
        ).toFixed(3)}) 0%, rgba(255,252,245,0.28) 60%, rgba(15,23,42,0.12) 100%)`;
      }

      // Cast shadow across the revealed underneath page tracking the folding crease
      if (underShadow) {
        const shadowCoverage = session.direction === 'next' ? p : 1 - p;
        const seamPct = clamp(shadowCoverage * 100, 4, 96);
        underShadow.style.opacity = String(clamp(liftWave * 0.92, 0.08, 0.92));
        underShadow.style.background = `linear-gradient(to right, transparent ${Math.max(
          0,
          seamPct - 10
        ).toFixed(1)}%, rgba(6, 14, 30, 0.42) ${seamPct.toFixed(1)}%, rgba(6, 14, 30, 0.24) ${Math.min(
          100,
          seamPct + 20
        ).toFixed(1)}%, rgba(6, 14, 30, 0.08) 100%)`;
      }
    },
    []
  );

  const paintFlipSessionCanvases = useCallback((session: ActiveFlipSession) => {
    const cache = pageCacheRef.current;
    const fromCached = cache.get(session.fromPage);
    const toCached = cache.get(session.toPage);

    const underCached = session.direction === 'next' ? toCached : fromCached;
    const turningCached = session.direction === 'next' ? fromCached : toCached;

    // 1. Stationary underneath reveal canvas
    const revealCanvas = revealCanvasRef.current;
    if (revealCanvas) {
      const rCtx = revealCanvas.getContext('2d', { alpha: false });
      if (rCtx) {
        const refSrc = underCached?.canvas ?? turningCached?.canvas ?? canvasRef.current;
        if (refSrc) {
          revealCanvas.width = refSrc.width;
          revealCanvas.height = refSrc.height;
          if (underCached) {
            rCtx.drawImage(underCached.canvas, 0, 0);
          } else {
            rCtx.fillStyle = '#faf6ee';
            rCtx.fillRect(0, 0, revealCanvas.width, revealCanvas.height);
          }
        }
      }
    }

    if (!turningCached) return;

    if (session.reducedMotion) {
      const fbCanvas = fallbackCanvasRef.current;
      if (fbCanvas) {
        fbCanvas.width = turningCached.canvas.width;
        fbCanvas.height = turningCached.canvas.height;
        const fCtx = fbCanvas.getContext('2d', { alpha: false });
        fCtx?.drawImage(turningCached.canvas, 0, 0);
      }
      return;
    }

    // 2. Paint 3 exact non-overlapping vertical canvas strips (Right Spine w1 | Mid w2 | Left Edge w3)
    const src = turningCached.canvas;
    const srcW = src.width;
    const srcH = src.height;
    const ratio = srcW / Math.max(1, session.totalW);

    const s3 = Math.round(session.w3 * ratio);
    const s2 = Math.round(session.w2 * ratio);
    const s1 = Math.max(1, srcW - s3 - s2);

    const stripSpecs = [
      {
        sx: s3 + s2,
        sw: s1,
        front: frontStrip1Ref.current,
        back: backStrip1Ref.current,
      },
      {
        sx: s3,
        sw: s2,
        front: frontStrip2Ref.current,
        back: backStrip2Ref.current,
      },
      {
        sx: 0,
        sw: s3,
        front: frontStrip3Ref.current,
        back: backStrip3Ref.current,
      },
    ];

    for (const spec of stripSpecs) {
      if (spec.front && spec.sw > 0) {
        spec.front.width = spec.sw;
        spec.front.height = srcH;
        const ctx = spec.front.getContext('2d', { alpha: false });
        ctx?.drawImage(src, spec.sx, 0, spec.sw, srcH, 0, 0, spec.sw, srcH);
      }
      if (spec.back && spec.sw > 0) {
        spec.back.width = spec.sw;
        spec.back.height = srcH;
        const bCtx = spec.back.getContext('2d');
        if (bCtx) {
          bCtx.save();
          bCtx.clearRect(0, 0, spec.sw, srcH);
          bCtx.translate(spec.sw, 0);
          bCtx.scale(-1, 1);
          bCtx.drawImage(src, spec.sx, 0, spec.sw, srcH, 0, 0, spec.sw, srcH);
          bCtx.restore();
        }
      }
    }
  }, []);

  // Paint canvases & position initial curl frame BEFORE browser paints
  useLayoutEffect(() => {
    if (!activeFlip) return;
    paintFlipSessionCanvases(activeFlip);
    applyFlipVisualProgress(activeFlip.initialProgress, activeFlip);
  }, [activeFlip, paintFlipSessionCanvases, applyFlipVisualProgress]);

  const animateFlipTo = useCallback(
    (commit: boolean, durationMs?: number) => {
      const session = activeFlipRef.current;
      if (!session) return;

      stopFlipAnimation();
      isAnimatingSettleRef.current = true;
      setIsDraggingFlip(false);

      const startP = flipProgressRef.current;
      const targetP = commit ? 1 : 0;
      const delta = Math.abs(targetP - startP);
      const totalDuration =
        durationMs ??
        Math.max(150, Math.round((commit ? 320 : 230) * Math.max(0.45, delta)));
      const startTime = performance.now();

      const step = (now: number) => {
        const elapsed = now - startTime;
        const t = clamp(elapsed / totalDuration, 0, 1);
        const eased = easeOutCubic(t);
        const currentP = startP + (targetP - startP) * eased;
        applyFlipVisualProgress(currentP, session);

        if (t < 1) {
          flipAnimRafRef.current = window.requestAnimationFrame(step);
          return;
        }

        flipAnimRafRef.current = null;
        isAnimatingSettleRef.current = false;

        if (commit) {
          const cachedTarget = pageCacheRef.current.get(session.toPage);
          if (cachedTarget && cachedTarget.scaleKey === activeScaleKey) {
            blitCachedToVisibleCanvas(cachedTarget);
          }
          setPageNumber(session.toPage);
          setPageInput(String(session.toPage));
          showBriefPageToast(session.toPage);
          if (stageRef.current) {
            stageRef.current.scrollTo({ top: 0, behavior: 'auto' });
          }
        }
        setActiveFlip(null);
      };

      flipAnimRafRef.current = window.requestAnimationFrame(step);
    },
    [
      stopFlipAnimation,
      applyFlipVisualProgress,
      activeScaleKey,
      blitCachedToVisibleCanvas,
      showBriefPageToast,
    ]
  );

  const beginFlipSession = useCallback(
    (direction: FlipDirection, initialProgress = 0): ActiveFlipSession | null => {
      const targetPage = direction === 'next' ? pageNumber + 1 : pageNumber - 1;
      if (targetPage < 1 || targetPage > numPages) return null;
      if (flipStartGuardRef.current) return null;

      const wrapper = bookWrapperRef.current;
      const canvas = canvasRef.current;
      const totalW = Math.max(
        120,
        Math.floor(wrapper?.clientWidth || canvas?.clientWidth || 320)
      );
      const totalH = Math.max(
        160,
        Math.floor(wrapper?.clientHeight || canvas?.clientHeight || 460)
      );

      const w1 = Math.round(totalW * 0.48);
      const w2 = Math.round(totalW * 0.28);
      const w3 = Math.max(1, totalW - w1 - w2);

      const session: ActiveFlipSession = {
        direction,
        fromPage: pageNumber,
        toPage: targetPage,
        totalW,
        totalH,
        w1,
        w2,
        w3,
        initialProgress,
        reducedMotion: prefersReducedMotionOrLowPower(),
      };

      flipProgressRef.current = initialProgress;
      activeFlipRef.current = session;
      setActiveFlip(session);

      // Ensure target page is rendered into cache/reveal canvas if pre-warm didn't finish yet
      const pdf = pdfDocRef.current;
      if (pdf && !pageCacheRef.current.has(targetPage)) {
        flipStartGuardRef.current = true;
        void renderPageToCache(targetPage, pdf, activeScaleKey, pageNumber, false)
          .then((loaded) => {
            if (loaded && activeFlipRef.current?.toPage === targetPage) {
              paintFlipSessionCanvases(activeFlipRef.current);
            }
          })
          .catch(() => null)
          .finally(() => {
            flipStartGuardRef.current = false;
          });
      }

      return session;
    },
    [
      pageNumber,
      numPages,
      activeScaleKey,
      renderPageToCache,
      paintFlipSessionCanvases,
    ]
  );

  const triggerButtonPageTurn = useCallback(
    (direction: FlipDirection) => {
      if (loadingDoc || Boolean(docError) || numPages <= 0) return;
      const target = direction === 'next' ? pageNumber + 1 : pageNumber - 1;
      if (target < 1 || target > numPages) return;

      // Prevent overlapping animations: if already animating a turn, finish jump crisply
      if (activeFlipRef.current || isAnimatingSettleRef.current || dragTrackerRef.current?.locked) {
        goToPage(target);
        return;
      }

      if (prefersReducedMotionOrLowPower()) {
        goToPage(target);
        showBriefPageToast(target);
        return;
      }

      const session = beginFlipSession(direction, direction === 'next' ? 0.04 : 0.06);
      if (!session) {
        goToPage(target);
        return;
      }
      window.requestAnimationFrame(() => {
        if (activeFlipRef.current?.toPage === target) {
          animateFlipTo(true, 310);
        }
      });
    },
    [
      loadingDoc,
      docError,
      numPages,
      pageNumber,
      goToPage,
      showBriefPageToast,
      beginFlipSession,
      animateFlipTo,
    ]
  );

  // Keyboard navigation aligned with Left-to-Right page progression
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') {
        triggerButtonPageTurn('next');
      } else if (e.key === 'ArrowLeft') {
        triggerButtonPageTurn('prev');
      } else if (e.key === '+' || e.key === '=') {
        setZoom((z) => Math.min(2.8, Number((z + 0.15).toFixed(2))));
      } else if (e.key === '-') {
        setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerButtonPageTurn]);

  const handleToggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else {
        setIsFullscreen((v) => !v);
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  };

  const handleToggleBookmark = async () => {
    const updated = await togglePdfBookmark(edition.id, pageNumber);
    setBookmarks(updated);
  };

  const evaluateDragEdgeStart = useCallback(
    (clientX: number, target: EventTarget | null): 'left' | 'right' | null => {
      if (loadingDoc || Boolean(docError) || numPages <= 0) return null;
      if (isAnimatingSettleRef.current || activeFlipRef.current) return null;

      const targetEl = target as HTMLElement | null;
      if (
        targetEl?.closest(
          'button, input, select, textarea, a, form, [role="button"], [data-no-swipe="true"], .annotationLayer'
        )
      ) {
        return null;
      }

      const selectedText =
        typeof window !== 'undefined' ? window.getSelection()?.toString()?.trim() : '';
      if (selectedText) return null;

      const bookRect = bookWrapperRef.current?.getBoundingClientRect();
      const stageRect = stageRef.current?.getBoundingClientRect();
      if (!bookRect || !stageRect) return null;

      const edgeZonePx = Math.min(Math.max(84, bookRect.width * 0.34), bookRect.width * 0.45);
      const leftZoneEnd = bookRect.left + edgeZonePx;
      const rightZoneStart = bookRect.right - edgeZonePx;

      if (clientX <= leftZoneEnd) return 'left';
      if (clientX >= rightZoneStart) return 'right';
      return null;
    },
    [loadingDoc, docError, numPages]
  );

  const handleDragMove = useCallback(
    (clientX: number, clientY: number, preventDefaultFn?: () => void) => {
      const tracker = dragTrackerRef.current;
      if (!tracker || tracker.aborted || pinchOccurredRef.current) return;

      const stage = stageRef.current;
      const dx = clientX - tracker.startX;
      const dy = clientY - tracker.startY;

      if (!tracker.locked) {
        const horizScrolled = Math.abs((stage?.scrollLeft ?? 0) - tracker.scrollLeft) > 6;
        const vertScrolled = Math.abs((stage?.scrollTop ?? 0) - tracker.scrollTop) > 10;
        if (horizScrolled || vertScrolled) {
          tracker.aborted = true;
          return;
        }

        // Prioritize vertical scrolling & text selection cleanly
        if (Math.abs(dy) > 12 && Math.abs(dy) >= Math.abs(dx) * 1.1) {
          tracker.aborted = true;
          return;
        }

        const selectedText =
          typeof window !== 'undefined' ? window.getSelection()?.toString()?.trim() : '';
        if (selectedText) {
          tracker.aborted = true;
          return;
        }

        // Wait for crisp horizontal movement from the touched edge
        if (Math.abs(dx) < 10) return;

        // Enforce LEFT edge -> drag RIGHT = Next Page; RIGHT edge -> drag LEFT = Prev Page
        const direction: FlipDirection | null =
          tracker.edge === 'left' && dx > 0
            ? 'next'
            : tracker.edge === 'right' && dx < 0
              ? 'prev'
              : null;

        if (!direction) {
          tracker.aborted = true;
          return;
        }

        // When zoomed in and scrollable horizontally, respect panning unless at scroll edge
        if (zoom > 1.05 && tracker.maxScrollLeft > 8) {
          if (direction === 'next' && tracker.scrollLeft > 4) {
            tracker.aborted = true;
            return;
          }
          if (direction === 'prev' && tracker.scrollLeft < tracker.maxScrollLeft - 4) {
            tracker.aborted = true;
            return;
          }
        }

        // Respect first and last page boundaries
        if (direction === 'next' && pageNumber >= numPages) {
          tracker.aborted = true;
          return;
        }
        if (direction === 'prev' && pageNumber <= 1) {
          tracker.aborted = true;
          return;
        }

        const initialP = clamp(Math.abs(dx) / tracker.flipSpan, 0, 1);
        const session = beginFlipSession(direction, initialP);
        if (!session) {
          tracker.aborted = true;
          return;
        }

        tracker.locked = true;
        setIsDraggingFlip(true);
        preventDefaultFn?.();
        return;
      }

      // Locked interactive drag: update progress smoothly via rAF
      preventDefaultFn?.();
      const session = activeFlipRef.current;
      if (!session) return;

      const now = performance.now();
      const dt = Math.max(1, now - tracker.lastTime);
      tracker.velocityX = (clientX - tracker.lastX) / dt;
      tracker.lastX = clientX;
      tracker.lastTime = now;

      const directionalDx = session.direction === 'next' ? dx : -dx;
      const nextP = clamp(directionalDx / tracker.flipSpan, 0, 1);

      if (dragRafRef.current !== null) {
        window.cancelAnimationFrame(dragRafRef.current);
      }
      dragRafRef.current = window.requestAnimationFrame(() => {
        dragRafRef.current = null;
        if (activeFlipRef.current) {
          applyFlipVisualProgress(nextP, activeFlipRef.current);
        }
      });
    },
    [zoom, pageNumber, numPages, beginFlipSession, applyFlipVisualProgress]
  );

  const handleDragEnd = useCallback(
    (clientX?: number) => {
      const tracker = dragTrackerRef.current;
      dragTrackerRef.current = null;

      if (dragRafRef.current !== null) {
        window.cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = null;
      }

      if (!tracker || !tracker.locked || !activeFlipRef.current) {
        setIsDraggingFlip(false);
        return;
      }

      const session = activeFlipRef.current;
      const finalP =
        typeof clientX === 'number'
          ? clamp(
              (session.direction === 'next'
                ? clientX - tracker.startX
                : tracker.startX - clientX) / tracker.flipSpan,
              0,
              1
            )
          : flipProgressRef.current;

      const signedVel =
        session.direction === 'next' ? tracker.velocityX : -tracker.velocityX;
      const movedPx = Math.abs(
        typeof clientX === 'number' ? clientX - tracker.startX : finalP * tracker.flipSpan
      );

      const shouldCommit =
        finalP >= 0.28 || (signedVel >= 0.42 && movedPx >= 44 && finalP >= 0.08);
      animateFlipTo(shouldCommit);
    },
    [animateFlipTo]
  );

  // Unified Window Pointer Tracking during active desktop/touch drag (cleans up reliably)
  useEffect(() => {
    const onWindowPointerMove = (e: PointerEvent) => {
      const tracker = dragTrackerRef.current;
      if (!tracker || tracker.source !== 'pointer' || tracker.pointerId !== e.pointerId) return;
      handleDragMove(e.clientX, e.clientY, () => {
        if (e.cancelable) e.preventDefault();
      });
    };
    const onWindowPointerUp = (e: PointerEvent) => {
      const tracker = dragTrackerRef.current;
      if (!tracker || tracker.source !== 'pointer' || tracker.pointerId !== e.pointerId) return;
      handleDragEnd(e.clientX);
    };
    const onWindowPointerCancel = (e: PointerEvent) => {
      const tracker = dragTrackerRef.current;
      if (!tracker || tracker.source !== 'pointer' || tracker.pointerId !== e.pointerId) return;
      if (tracker.locked && activeFlipRef.current) {
        animateFlipTo(false);
      }
      dragTrackerRef.current = null;
      setIsDraggingFlip(false);
    };

    window.addEventListener('pointermove', onWindowPointerMove, { passive: false });
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('pointercancel', onWindowPointerCancel);
    return () => {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerCancel);
    };
  }, [handleDragMove, handleDragEnd, animateFlipTo]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (pinchOccurredRef.current) return;

    const edge = evaluateDragEdgeStart(e.clientX, e.target);
    if (!edge) return;

    const stage = stageRef.current;
    const bookRect = bookWrapperRef.current?.getBoundingClientRect();
    const flipSpan = Math.max(200, Math.round((bookRect?.width ?? 320) * 0.72));

    dragTrackerRef.current = {
      source: 'pointer',
      pointerId: e.pointerId,
      edge,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastTime: performance.now(),
      velocityX: 0,
      scrollLeft: stage?.scrollLeft ?? 0,
      scrollTop: stage?.scrollTop ?? 0,
      maxScrollLeft: stage ? Math.max(0, stage.scrollWidth - stage.clientWidth) : 0,
      flipSpan,
      locked: false,
      aborted: false,
    };
  };

  // Multi-touch Pinch-to-Zoom + TouchEvent-only fallback (when PointerEvents are not fired)
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length >= 2) {
      pinchOccurredRef.current = true;
      if (dragTrackerRef.current?.locked && activeFlipRef.current) {
        animateFlipTo(false, 160);
      }
      dragTrackerRef.current = null;
      setIsDraggingFlip(false);
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchStartDistRef.current = Math.hypot(dx, dy);
        pinchStartZoomRef.current = zoom;
      }
      return;
    }

    if (e.touches.length !== 1) return;
    pinchOccurredRef.current = false;

    // Fallback ONLY if a touch environment didn't already start a pointer tracker
    if (dragTrackerRef.current) return;

    const touch = e.touches[0];
    const edge = evaluateDragEdgeStart(touch.clientX, e.target);
    if (!edge) return;

    const stage = stageRef.current;
    const bookRect = bookWrapperRef.current?.getBoundingClientRect();
    const flipSpan = Math.max(200, Math.round((bookRect?.width ?? 320) * 0.72));

    dragTrackerRef.current = {
      source: 'touch',
      pointerId: null,
      edge,
      startX: touch.clientX,
      startY: touch.clientY,
      lastX: touch.clientX,
      lastTime: performance.now(),
      velocityX: 0,
      scrollLeft: stage?.scrollLeft ?? 0,
      scrollTop: stage?.scrollTop ?? 0,
      maxScrollLeft: stage ? Math.max(0, stage.scrollWidth - stage.clientWidth) : 0,
      flipSpan,
      locked: false,
      aborted: false,
    };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length >= 2) {
      pinchOccurredRef.current = true;
      if (dragTrackerRef.current?.locked && activeFlipRef.current) {
        animateFlipTo(false, 160);
      }
      dragTrackerRef.current = null;
      setIsDraggingFlip(false);

      if (e.touches.length === 2 && pinchStartDistRef.current) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const ratio = dist / pinchStartDistRef.current;
        const nextZoom = Math.max(
          0.6,
          Math.min(2.8, Number((pinchStartZoomRef.current * ratio).toFixed(2)))
        );
        setZoom(nextZoom);
      }
      return;
    }

    const tracker = dragTrackerRef.current;
    if (!tracker || tracker.source !== 'touch' || e.touches.length !== 1) return;
    handleDragMove(e.touches[0].clientX, e.touches[0].clientY);
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    pinchStartDistRef.current = null;
    if (pinchOccurredRef.current) {
      if (e.touches.length === 0) {
        pinchOccurredRef.current = false;
      }
      return;
    }

    const tracker = dragTrackerRef.current;
    if (!tracker || tracker.source !== 'touch') return;
    const touch = e.changedTouches[0];
    handleDragEnd(touch?.clientX);
  };

  const isCurrentBookmarked = bookmarks.includes(pageNumber);
  const displayTitle = language === 'bn' ? edition.titleBengali : edition.titleEnglish;
  const activeDisplayPage = scrubPage ?? pageNumber;
  const sliderMax = Math.max(1, numPages);
  const sliderPercent =
    sliderMax > 1
      ? Math.min(100, Math.max(0, ((activeDisplayPage - 1) / (sliderMax - 1)) * 100))
      : 0;

  const commitSliderScrub = useCallback(() => {
    const target = latestScrubPageRef.current;
    isScrubbingRef.current = false;
    latestScrubPageRef.current = null;
    setScrubPage(null);
    if (target !== null && Number.isFinite(target)) {
      goToPage(target);
      showBriefPageToast(Math.max(1, Math.min(numPages || 1, Math.round(target))));
    }
  }, [goToPage, numPages, showBriefPageToast]);

  const readerUi = (
    <div
      ref={containerRef}
      className={`fixed inset-0 z-50 h-[100dvh] flex flex-col overflow-hidden ${
        darkChrome
          ? 'bg-[#071022] text-[#F0F7FF]'
          : 'bg-[#F3F8FD] text-[#0C1E38]'
      }`}
    >
      {/* Top Reader Chrome Toolbar (Never alters PDF page typography/colors) */}
      <header
        className={`pt-safe px-safe border-b shrink-0 ${
          darkChrome
            ? 'bg-[#0B172F] border-sky-400/20'
            : 'bg-white border-sky-200/80'
        }`}
      >
        <div className="px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back to Printed Quran Library"
              className={`min-h-[40px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer border ${
                darkChrome
                  ? 'border-sky-400/25 bg-[#102246] text-sky-200 hover:bg-sky-500/15'
                  : 'border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100'
              }`}
            >
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              <span className="hidden sm:inline">Library</span>
            </button>

            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-semibold truncate">{displayTitle}</h2>
              <p
                className={`text-[11px] truncate ${
                  darkChrome ? 'text-sky-200/75' : 'text-[#496584]'
                }`}
              >
                {edition.publisher} · {formatBytes(record.totalBytes)} Offline PDF
              </p>
            </div>
          </div>

          {/* Zoom, Bookmarks & Viewer Shell Controls */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <div
              className={`inline-flex items-center rounded-xl border p-0.5 ${
                darkChrome
                  ? 'border-sky-400/20 bg-[#071022]'
                  : 'border-sky-200 bg-sky-50/70'
              }`}
            >
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
                aria-label="Zoom out"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg hover:bg-sky-500/15 cursor-pointer"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                title="Reset zoom to fit width"
                className="min-h-[34px] px-2 text-xs font-mono-num font-semibold cursor-pointer"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.8, Number((z + 0.15).toFixed(2))))}
                aria-label="Zoom in"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg hover:bg-sky-500/15 cursor-pointer"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => void handleToggleBookmark()}
                title={isCurrentBookmarked ? 'Remove page bookmark' : 'Bookmark this page'}
                className={`min-h-[38px] px-2.5 rounded-xl border inline-flex items-center gap-1 text-xs font-medium cursor-pointer ${
                  isCurrentBookmarked
                    ? 'border-amber-500 bg-amber-500 text-white'
                    : darkChrome
                      ? 'border-sky-400/25 bg-[#102246] text-sky-100'
                      : 'border-sky-200 bg-white text-[#0C1E38]'
                }`}
              >
                {isCurrentBookmarked ? (
                  <BookmarkCheck className="h-4 w-4" />
                ) : (
                  <Bookmark className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">
                  {isCurrentBookmarked ? 'Bookmarked' : 'Bookmark'}
                </span>
              </button>

              {bookmarks.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowBookmarksMenu((v) => !v)}
                  className={`ml-1 min-h-[38px] px-2.5 rounded-xl border text-xs font-mono-num font-semibold cursor-pointer ${
                    darkChrome
                      ? 'border-sky-400/25 bg-[#102246] text-sky-200'
                      : 'border-sky-200 bg-white text-[#0C1E38]'
                  }`}
                  title="View bookmarked pages"
                >
                  {bookmarks.length}
                </button>
              )}

              {showBookmarksMenu && bookmarks.length > 0 && (
                <div
                  className={`absolute right-0 mt-2 w-52 rounded-2xl border p-2 shadow-2xl z-30 max-h-64 overflow-y-auto ${
                    darkChrome
                      ? 'bg-[#0B172F] border-sky-400/30 text-sky-50'
                      : 'bg-white border-sky-200 text-[#0C1E38]'
                  }`}
                >
                  <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider opacity-70">
                    Saved Pages
                  </p>
                  <div className="space-y-1 mt-1">
                    {bookmarks.map((bmPage) => (
                      <button
                        key={bmPage}
                        type="button"
                        onClick={() => {
                          goToPage(bmPage);
                          setShowBookmarksMenu(false);
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-mono-num flex items-center justify-between cursor-pointer ${
                          bmPage === pageNumber
                            ? 'bg-sky-600 text-white'
                            : 'hover:bg-sky-500/15'
                        }`}
                      >
                        <span>Page {bmPage}</span>
                        <BookmarkCheck className="h-3.5 w-3.5" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setDarkChrome((d) => !d)}
              title="Toggle reader toolbar light/dark frame (preserves original Quran page colors)"
              className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border cursor-pointer ${
                darkChrome
                  ? 'border-sky-400/25 bg-[#102246] text-amber-300'
                  : 'border-sky-200 bg-white text-sky-700'
              }`}
            >
              {darkChrome ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border cursor-pointer ${
                darkChrome
                  ? 'border-sky-400/25 bg-[#102246] text-sky-200'
                  : 'border-sky-200 bg-white text-sky-700'
              }`}
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Scrollable Mushaf Canvas Stage (Strictly LTR, Left-to-Right Book Page Turning) */}
      <div
        ref={stageRef}
        dir="ltr"
        data-allow-pinch-zoom="true"
        onPointerDown={handleStagePointerDown}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className={`pdf-reader-stage relative flex-1 min-h-0 overflow-auto px-safe flex justify-center items-start p-3 sm:p-6 ${
          zoom <= 1.05 ? 'touch-pan-y' : ''
        } ${isDraggingFlip ? 'select-none' : ''}`}
      >
        {loadingDoc ? (
          <div className="my-auto text-center space-y-3 py-12">
            <div className="h-10 w-10 mx-auto rounded-full border-2 border-sky-500/25 border-t-sky-500 animate-spin" />
            <p className="text-sm font-medium opacity-80">
              Opening offline Printed Quran ({formatBytes(record.totalBytes)})...
            </p>
          </div>
        ) : docError ? (
          <div className="my-auto max-w-md rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center space-y-3">
            <p className="text-sm font-semibold text-rose-500">{docError}</p>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-xl bg-sky-600 text-white text-xs font-semibold cursor-pointer"
            >
              Back to Printed Quran Library
            </button>
          </div>
        ) : (
          <div
            ref={bookWrapperRef}
            data-book-stage="true"
            className="relative inline-block"
            style={{
              perspective: '2200px',
              perspectiveOrigin: '50% 50%',
            }}
          >
            {/* Subtle Left-Side Stacked Paper Edge Depth */}
            {pageNumber < numPages && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-[2px] bottom-[2px] -left-[3px] w-[3px] rounded-l-sm bg-gradient-to-r from-stone-400/55 via-stone-200/80 to-stone-100 border-l border-black/15"
              />
            )}

            {/* Primary Rendered PDF Page Canvas */}
            <canvas
              ref={canvasRef}
              className="pdf-reader-canvas block rounded-lg shadow-2xl border border-black/15"
            />

            {/* Subtle Right-Spine Binding Crease Shading */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 bottom-0 w-3.5 rounded-r-lg bg-gradient-to-l from-black/[0.13] via-black/[0.04] to-transparent"
            />

            {/* Active Physical 3D Page-Curl Flip Overlay */}
            {activeFlip && (
              <div
                data-flip-active="true"
                data-flip-direction={activeFlip.direction}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-20"
                style={{
                  perspective: '2200px',
                  transformStyle: 'preserve-3d',
                }}
              >
                {/* Stationary Page Revealed Underneath */}
                <div className="absolute inset-0 rounded-lg overflow-hidden bg-[#faf6ee] shadow-inner">
                  <canvas ref={revealCanvasRef} className="block w-full h-full rounded-lg" />
                  <div
                    ref={underShadowRef}
                    className="pointer-events-none absolute inset-0 transition-none"
                  />
                </div>

                {activeFlip.reducedMotion ? (
                  /* Low-power / Reduced-Motion Fallback Sheet */
                  <div
                    ref={fallbackSheetRef}
                    className="absolute inset-0 rounded-lg overflow-hidden shadow-2xl bg-white"
                    style={{ willChange: 'transform, opacity' }}
                  >
                    <canvas ref={fallbackCanvasRef} className="block w-full h-full rounded-lg" />
                  </div>
                ) : (
                  /* Genuine 3-Segment Nested 3D Curving Book Sheet (Hinged at Right Spine) */
                  <div
                    ref={sheetRootRef}
                    className="absolute inset-0"
                    style={{
                      transformStyle: 'preserve-3d',
                      willChange: 'transform, opacity',
                    }}
                  >
                    {/* Segment 1 (Right Spine Zone) */}
                    <div
                      ref={panel1Ref}
                      style={{
                        position: 'absolute',
                        top: 0,
                        bottom: 0,
                        left: `${activeFlip.totalW - activeFlip.w1}px`,
                        width: `${activeFlip.w1}px`,
                        transformOrigin: 'right center',
                        transformStyle: 'preserve-3d',
                        willChange: 'transform',
                      }}
                    >
                      <div
                        className="absolute inset-0 overflow-hidden bg-white rounded-r-lg"
                        style={{
                          backfaceVisibility: 'hidden',
                          transform: 'translateZ(0.4px)',
                        }}
                      >
                        <canvas ref={frontStrip1Ref} className="block w-full h-full" />
                        <div ref={frontShade1Ref} className="absolute inset-0 pointer-events-none" />
                      </div>
                      <div
                        className="absolute inset-0 overflow-hidden rounded-l-lg"
                        style={{
                          background:
                            'linear-gradient(to right, #f2ead8 0%, #faf5e8 55%, #f5eedc 100%)',
                          backfaceVisibility: 'hidden',
                          transform: 'rotateY(180deg) translateZ(0.4px)',
                        }}
                      >
                        <canvas
                          ref={backStrip1Ref}
                          className="block w-full h-full opacity-[0.16]"
                        />
                        <div ref={backShade1Ref} className="absolute inset-0 pointer-events-none" />
                      </div>

                      {/* Segment 2 (Middle Paper Arch Zone) */}
                      <div
                        ref={panel2Ref}
                        style={{
                          position: 'absolute',
                          top: 0,
                          bottom: 0,
                          left: `-${activeFlip.w2}px`,
                          width: `${activeFlip.w2}px`,
                          transformOrigin: 'right center',
                          transformStyle: 'preserve-3d',
                          willChange: 'transform',
                        }}
                      >
                        <div
                          className="absolute inset-0 overflow-hidden bg-white"
                          style={{
                            backfaceVisibility: 'hidden',
                            transform: 'translateZ(0.4px)',
                          }}
                        >
                          <canvas ref={frontStrip2Ref} className="block w-full h-full" />
                          <div ref={frontShade2Ref} className="absolute inset-0 pointer-events-none" />
                        </div>
                        <div
                          className="absolute inset-0 overflow-hidden"
                          style={{
                            background:
                              'linear-gradient(to right, #f5eedc 0%, #fcf8ee 50%, #f3ebd9 100%)',
                            backfaceVisibility: 'hidden',
                            transform: 'rotateY(180deg) translateZ(0.4px)',
                          }}
                        >
                          <canvas
                            ref={backStrip2Ref}
                            className="block w-full h-full opacity-[0.16]"
                          />
                          <div ref={backShade2Ref} className="absolute inset-0 pointer-events-none" />
                        </div>

                        {/* Segment 3 (Leading Left Edge Curl Lip) */}
                        <div
                          ref={panel3Ref}
                          style={{
                            position: 'absolute',
                            top: 0,
                            bottom: 0,
                            left: `-${activeFlip.w3}px`,
                            width: `${activeFlip.w3}px`,
                            transformOrigin: 'right center',
                            transformStyle: 'preserve-3d',
                            willChange: 'transform',
                          }}
                        >
                          <div
                            className="absolute inset-0 overflow-hidden bg-white rounded-l-lg shadow-[-4px_0_14px_rgba(15,23,42,0.18)]"
                            style={{
                              backfaceVisibility: 'hidden',
                              transform: 'translateZ(0.4px)',
                            }}
                          >
                            <canvas ref={frontStrip3Ref} className="block w-full h-full" />
                            <div
                              ref={frontShade3Ref}
                              className="absolute inset-0 pointer-events-none"
                            />
                          </div>
                          <div
                            className="absolute inset-0 overflow-hidden rounded-r-lg shadow-[4px_0_14px_rgba(15,23,42,0.18)]"
                            style={{
                              background:
                                'linear-gradient(to right, #f3ebd9 0%, #fbf7eb 60%, #eee4ce 100%)',
                              backfaceVisibility: 'hidden',
                              transform: 'rotateY(180deg) translateZ(0.4px)',
                            }}
                          >
                            <canvas
                              ref={backStrip3Ref}
                              className="block w-full h-full opacity-[0.16]"
                            />
                            <div
                              ref={backShade3Ref}
                              className="absolute inset-0 pointer-events-none"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {renderingPage && !activeFlip && (
              <div className="absolute top-3 right-3 rounded-lg bg-black/65 px-2.5 py-1 text-[11px] font-medium text-white pointer-events-none">
                Rendering page {pageNumber}...
              </div>
            )}
          </div>
        )}

        {swipeFeedback && (
          <div className="pointer-events-none fixed bottom-24 left-1/2 -translate-x-1/2 z-40 rounded-full bg-[#09152B]/88 border border-sky-400/35 px-3.5 py-1.5 text-xs font-mono-num font-semibold text-white shadow-lg">
            {swipeFeedback}
          </div>
        )}
      </div>

      {/* Bottom Page Navigation Bar + LTR Horizontal Page Slider (Strictly Left-to-Right 1 → Total) */}
      <footer
        dir="ltr"
        data-no-swipe="true"
        className={`pb-safe px-safe border-t shrink-0 ${
          darkChrome
            ? 'bg-[#0B172F] border-sky-400/20'
            : 'bg-white border-sky-200/80'
        }`}
      >
        {/* Interactive Left-to-Right Page Scrub Slider */}
        <div className="px-3 sm:px-6 pt-2.5 pb-1">
          <div className="relative flex items-center gap-3">
            <span className="text-[11px] font-mono-num font-semibold opacity-70 w-7 text-left shrink-0">
              1
            </span>

            <div className="relative flex-1 flex items-center">
              {scrubPage !== null && numPages > 0 && (
                <div
                  className="pointer-events-none absolute -top-9 -translate-x-1/2 z-20 rounded-xl bg-[#09152B] border border-sky-400/40 px-2.5 py-1 text-[11px] font-mono-num font-bold text-white shadow-lg whitespace-nowrap"
                  style={{
                    left: `clamp(40px, ${sliderPercent}%, calc(100% - 40px))`,
                  }}
                >
                  Page {activeDisplayPage} of {numPages}
                </div>
              )}

              <input
                type="range"
                dir="ltr"
                min={1}
                max={sliderMax}
                step={1}
                disabled={loadingDoc || Boolean(docError) || numPages <= 1}
                value={Math.min(sliderMax, Math.max(1, activeDisplayPage))}
                aria-label="PDF page slider"
                onPointerDown={() => {
                  isScrubbingRef.current = true;
                }}
                onTouchStart={() => {
                  isScrubbingRef.current = true;
                }}
                onChange={(e) => {
                  const nextVal = Math.max(
                    1,
                    Math.min(sliderMax, Math.round(Number(e.target.value) || 1))
                  );
                  latestScrubPageRef.current = nextVal;
                  setScrubPage(nextVal);
                  setPageInput(String(nextVal));
                  if (!isScrubbingRef.current) {
                    latestScrubPageRef.current = null;
                    setScrubPage(null);
                    goToPage(nextVal);
                  }
                }}
                onPointerUp={commitSliderScrub}
                onMouseUp={commitSliderScrub}
                onTouchEnd={commitSliderScrub}
                onTouchCancel={commitSliderScrub}
                className="w-full h-2.5 rounded-full appearance-none cursor-pointer accent-sky-500 disabled:opacity-45"
                style={{
                  background: darkChrome
                    ? `linear-gradient(to right, #38bdf8 0%, #2dd4bf ${sliderPercent}%, rgba(148, 163, 184, 0.22) ${sliderPercent}%, rgba(148, 163, 184, 0.22) 100%)`
                    : `linear-gradient(to right, #0284c7 0%, #0d9488 ${sliderPercent}%, rgba(14, 116, 144, 0.16) ${sliderPercent}%, rgba(14, 116, 144, 0.16) 100%)`,
                }}
              />
            </div>

            <span className="text-[11px] font-mono-num font-semibold opacity-70 min-w-[2rem] text-right shrink-0">
              {numPages || '--'}
            </span>
          </div>
        </div>

        <div className="px-3 sm:px-6 pb-2.5 pt-1 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={pageNumber <= 1 || loadingDoc}
            onClick={() => triggerButtonPageTurn('prev')}
            aria-label="Previous page"
            className={`min-h-[42px] px-3 sm:px-3.5 rounded-xl border inline-flex items-center gap-1 text-xs font-semibold disabled:opacity-40 cursor-pointer shrink-0 ${
              darkChrome
                ? 'border-sky-400/25 bg-[#102246] text-sky-100 active:bg-sky-500/25'
                : 'border-sky-200 bg-sky-50 text-[#0C1E38] active:bg-sky-100'
            }`}
          >
            <ChevronLeft className="h-4 w-4 shrink-0" />
            <span>Prev</span>
            <span className="hidden sm:inline">Page</span>
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const parsed = Number(pageInput);
              if (Number.isFinite(parsed) && parsed >= 1) {
                goToPage(parsed);
              }
            }}
            className="flex items-center justify-center gap-1.5 min-w-0"
          >
            <span className="hidden sm:inline text-xs font-mono-num opacity-80">Page</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={Math.max(1, numPages)}
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              aria-label="Go to PDF page number"
              className={`w-14 sm:w-20 min-h-[38px] rounded-xl border px-1.5 sm:px-2.5 text-center text-xs font-mono-num ${
                darkChrome
                  ? 'border-sky-400/30 bg-[#071022] text-white'
                  : 'border-sky-200 bg-sky-50/60 text-[#0C1E38]'
              }`}
            />
            <span className="text-xs font-mono-num opacity-80 whitespace-nowrap">
              of {numPages || '--'}
            </span>
            <button
              type="submit"
              className="noor-btn-3d min-h-[38px] px-2.5 sm:px-3 rounded-xl text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              Go
            </button>
          </form>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={numPages === 0 || pageNumber >= numPages || loadingDoc}
              onClick={() => triggerButtonPageTurn('next')}
              aria-label="Next page"
              className={`min-h-[42px] px-3 sm:px-3.5 rounded-xl border inline-flex items-center gap-1 text-xs font-semibold disabled:opacity-40 cursor-pointer shrink-0 ${
                darkChrome
                  ? 'border-sky-400/25 bg-[#102246] text-sky-100 active:bg-sky-500/25'
                  : 'border-sky-200 bg-sky-50 text-[#0C1E38] active:bg-sky-100'
              }`}
            >
              <span>Next</span>
              <span className="hidden sm:inline">Page</span>
              <ChevronRight className="h-4 w-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                setZoom(1);
                goToPage(1);
              }}
              title="Jump to cover page & fit width"
              className="hidden md:inline-flex min-h-[38px] px-3 rounded-xl border border-current/15 items-center gap-1.5 text-xs font-medium opacity-80 hover:opacity-100 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Page 1</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(readerUi, document.body);
  }
  return readerUi;
}
