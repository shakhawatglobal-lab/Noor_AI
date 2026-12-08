import React, { useCallback, useEffect, useRef, useState } from 'react';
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

export function PrintedQuranReader({
  edition,
  record,
  language,
  initialDarkChrome,
  onClose,
}: PrintedQuranReaderProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);
  const pinchOccurredRef = useRef<boolean>(false);
  const swipeStartRef = useRef<{
    x: number;
    y: number;
    time: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);
  const swipeToastTimerRef = useRef<number | null>(null);
  const savedCoverOnceRef = useRef<boolean>(Boolean(record.customCoverDataUrl));
  const isScrubbingRef = useRef<boolean>(false);
  const latestScrubPageRef = useRef<number | null>(null);

  const [numPages, setNumPages] = useState<number>(record.totalPages ?? 0);
  const [pageNumber, setPageNumber] = useState<number>(Math.max(1, record.lastPage || 1));
  const [pageInput, setPageInput] = useState<string>(String(Math.max(1, record.lastPage || 1)));
  const [scrubPage, setScrubPage] = useState<number | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [darkChrome, setDarkChrome] = useState<boolean>(initialDarkChrome);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [bookmarks, setBookmarks] = useState<number[]>(record.bookmarks ?? []);
  const [showBookmarksMenu, setShowBookmarksMenu] = useState<boolean>(false);
  const [loadingDoc, setLoadingDoc] = useState<boolean>(true);
  const [renderingPage, setRenderingPage] = useState<boolean>(false);
  const [swipeFeedback, setSwipeFeedback] = useState<string | null>(null);
  const [dragOffsetX, setDragOffsetX] = useState<number>(0);
  const [docError, setDocError] = useState<string | null>(null);
  const [stageWidth, setStageWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.min(window.innerWidth - 32, 920) : 820
  );

  // Open offline PDF document cleanly via IndexedDB range transport (no full 200 MB RAM copy)
  useEffect(() => {
    let cancelled = false;
    let activeTask: pdfjsLib.PDFDocumentLoadingTask | null = null;
    let activeTransport: IndexedDbPdfRangeTransport | null = null;

    setLoadingDoc(true);
    setDocError(null);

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
          // ignore cancel errors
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
    };
  }, []);

  // Render active page at sharp devicePixelRatio without altering original colors/script
  useEffect(() => {
    const pdf = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!pdf || !canvas || loadingDoc || numPages === 0) return;

    let cancelled = false;
    setRenderingPage(true);

    const renderCurrentPage = async () => {
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }

      try {
        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const maxFitWidth = Math.min(stageWidth, 920);
        const fitScale = Math.max(0.35, Math.min(2.4, maxFitWidth / baseViewport.width));
        const effectiveScale = fitScale * zoom;
        const viewport = page.getViewport({ scale: effectiveScale });
        const dpr = Math.min(window.devicePixelRatio || 1, 2.25);

        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;

        canvas.width = Math.max(1, Math.floor(viewport.width * dpr));
        canvas.height = Math.max(1, Math.floor(viewport.height * dpr));
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const renderContext = {
          canvasContext: ctx,
          viewport,
          canvas,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        };

        const task = page.render(renderContext);
        renderTaskRef.current = task;
        await task.promise;
        if (cancelled) return;
        renderTaskRef.current = null;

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
            const thumbH = Math.max(180, Math.round((canvas.height / canvas.width) * thumbW));
            thumbCanvas.width = thumbW;
            thumbCanvas.height = thumbH;
            const thumbCtx = thumbCanvas.getContext('2d');
            if (thumbCtx) {
              thumbCtx.fillStyle = '#ffffff';
              thumbCtx.fillRect(0, 0, thumbW, thumbH);
              thumbCtx.drawImage(canvas, 0, 0, thumbW, thumbH);
              capturedCover = thumbCanvas.toDataURL('image/jpeg', 0.72);
              savedCoverOnceRef.current = true;
            }
          } catch {
            // ignore thumbnail export error
          }
        }

        void saveReaderProgress(edition.id, pageNumber, numPages, capturedCover);
      } catch (err) {
        const errName =
          err && typeof err === 'object' && 'name' in err
            ? String((err as { name?: string }).name)
            : '';
        if (errName !== 'RenderingCancelledException' && !cancelled) {
          setDocError(
            err instanceof Error ? err.message : 'Unable to render this Mushaf page.'
          );
        }
      } finally {
        if (!cancelled) {
          setRenderingPage(false);
        }
      }
    };

    void renderCurrentPage();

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
  }, [edition.id, loadingDoc, numPages, pageNumber, zoom, stageWidth, record.sourceKind]);

  const goToPage = useCallback(
    (target: number) => {
      if (numPages <= 0) return;
      const clamped = Math.max(1, Math.min(numPages, Math.round(target)));
      setPageNumber(clamped);
      setPageInput(String(clamped));
      if (stageRef.current) {
        stageRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [numPages]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') {
        goToPage(pageNumber + 1);
      } else if (e.key === 'ArrowLeft') {
        goToPage(pageNumber - 1);
      } else if (e.key === '+' || e.key === '=') {
        setZoom((z) => Math.min(2.8, Number((z + 0.15).toFixed(2))));
      } else if (e.key === '-') {
        setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goToPage, pageNumber]);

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

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length >= 2) {
      pinchOccurredRef.current = true;
      swipeStartRef.current = null;
      setDragOffsetX(0);
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchStartDistRef.current = Math.hypot(dx, dy);
        pinchStartZoomRef.current = zoom;
      }
      return;
    }

    if (e.touches.length !== 1 || loadingDoc || Boolean(docError) || numPages <= 0) {
      return;
    }

    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('button, input, select, textarea, a, form, [role="button"], [data-no-swipe="true"]')) {
      swipeStartRef.current = null;
      return;
    }

    const selectedText = typeof window !== 'undefined' ? window.getSelection()?.toString()?.trim() : '';
    if (selectedText) {
      swipeStartRef.current = null;
      return;
    }

    pinchOccurredRef.current = false;
    swipeStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      time: Date.now(),
      scrollLeft: stageRef.current?.scrollLeft ?? 0,
      scrollTop: stageRef.current?.scrollTop ?? 0,
    };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length >= 2) {
      pinchOccurredRef.current = true;
      swipeStartRef.current = null;
      setDragOffsetX(0);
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

    const start = swipeStartRef.current;
    if (!start || pinchOccurredRef.current || e.touches.length !== 1) return;

    const stage = stageRef.current;
    const dx = e.touches[0].clientX - start.x;
    const dy = e.touches[0].clientY - start.y;
    const horizScrolled = Math.abs((stage?.scrollLeft ?? 0) - start.scrollLeft) > 6;

    // Show subtle horizontal slide feedback only for crisp single-finger horizontal swipes
    if (
      !horizScrolled &&
      zoom <= 1.05 &&
      Math.abs(dx) > 16 &&
      Math.abs(dx) > Math.abs(dy) * 1.45
    ) {
      setDragOffsetX(Math.max(-44, Math.min(44, dx * 0.28)));
    } else if (Math.abs(dy) > 20) {
      setDragOffsetX(0);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    pinchStartDistRef.current = null;
    setDragOffsetX(0);

    if (pinchOccurredRef.current) {
      pinchOccurredRef.current = false;
      swipeStartRef.current = null;
      return;
    }

    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || e.changedTouches.length !== 1 || loadingDoc || Boolean(docError) || numPages <= 0) {
      return;
    }

    const selectedText = typeof window !== 'undefined' ? window.getSelection()?.toString()?.trim() : '';
    if (selectedText) return;

    const stage = stageRef.current;
    const horizScrolled = Math.abs((stage?.scrollLeft ?? 0) - start.scrollLeft) > 8;
    const vertScrolled = Math.abs((stage?.scrollTop ?? 0) - start.scrollTop) > 36;
    if (horizScrolled || vertScrolled) return;

    const touch = e.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    const elapsed = Date.now() - start.time;

    if (elapsed > 850) return;
    if (Math.abs(dx) < 52) return;
    if (Math.abs(dx) < Math.abs(dy) * 1.35) return;

    if (dx < 0 && pageNumber < numPages) {
      const next = pageNumber + 1;
      goToPage(next);
      showBriefPageToast(next);
    } else if (dx > 0 && pageNumber > 1) {
      const prev = pageNumber - 1;
      goToPage(prev);
      showBriefPageToast(prev);
    }
  };

  const isCurrentBookmarked = bookmarks.includes(pageNumber);
  const displayTitle = language === 'bn' ? edition.titleBengali : edition.titleEnglish;
  const activeDisplayPage = scrubPage ?? pageNumber;
  const sliderMax = Math.max(1, numPages);
  const sliderPercent =
    sliderMax > 1 ? Math.min(100, Math.max(0, ((activeDisplayPage - 1) / (sliderMax - 1)) * 100)) : 0;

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

      {/* Main Scrollable Mushaf Canvas Stage (Strictly LTR for 1 → N page progression & swipes) */}
      <div
        ref={stageRef}
        dir="ltr"
        data-allow-pinch-zoom="true"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className="pdf-reader-stage relative flex-1 min-h-0 overflow-auto px-safe flex justify-center items-start p-3 sm:p-6 select-none"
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
            className="relative inline-block transition-transform duration-150 ease-out"
            style={{
              transform: dragOffsetX !== 0 ? `translateX(${dragOffsetX}px)` : undefined,
            }}
          >
            <canvas
              ref={canvasRef}
              className="pdf-reader-canvas block rounded-lg shadow-2xl border border-black/15"
            />
            {renderingPage && (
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
                  const nextVal = Math.max(1, Math.min(sliderMax, Math.round(Number(e.target.value) || 1)));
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
            onClick={() => goToPage(pageNumber - 1)}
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
              onClick={() => goToPage(pageNumber + 1)}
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
