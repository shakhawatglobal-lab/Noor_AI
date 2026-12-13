import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import {
  clampSquareCropState,
  cropAndCompressProfileAvatar,
  type SquareCropState,
} from '../../utils/profileImage';

interface ImageCropperModalProps {
  open: boolean;
  imageElement: HTMLImageElement | null;
  imageUrl: string | null;
  naturalWidth: number;
  naturalHeight: number;
  onCancel: () => void;
  onConfirm: (compressedDataUrl: string) => void;
}

const CROP_VIEWPORT_PX = 272;

export function ImageCropperModal({
  open,
  imageElement,
  imageUrl,
  naturalWidth,
  naturalHeight,
  onCancel,
  onConfirm,
}: ImageCropperModalProps) {
  const [crop, setCrop] = useState<SquareCropState>({
    centerXNorm: 0.5,
    centerYNorm: 0.5,
    zoom: 1,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startCenterXNorm: number;
    startCenterYNorm: number;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setCrop({ centerXNorm: 0.5, centerYNorm: 0.5, zoom: 1 });
      setErrorMsg(null);
      setProcessing(false);
    }
  }, [open, imageUrl]);

  const geometry = useMemo(() => {
    const safeW = Math.max(1, naturalWidth);
    const safeH = Math.max(1, naturalHeight);
    const clamped = clampSquareCropState(safeW, safeH, crop);
    const scale = CROP_VIEWPORT_PX / clamped.cropSide;
    const renderedWidth = safeW * scale;
    const renderedHeight = safeH * scale;
    const translateX = -clamped.sx * scale;
    const translateY = -clamped.sy * scale;
    return {
      clamped,
      scale,
      renderedWidth,
      renderedHeight,
      translateX,
      translateY,
    };
  }, [naturalWidth, naturalHeight, crop]);

  if (!open || !imageUrl || !imageElement) {
    return null;
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startCenterXNorm: geometry.clamped.centerXNorm,
      startCenterYNorm: geometry.clamped.centerYNorm,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dxPx = e.clientX - drag.startClientX;
    const dyPx = e.clientY - drag.startClientY;

    const dxNorm = -dxPx / Math.max(1, geometry.renderedWidth);
    const dyNorm = -dyPx / Math.max(1, geometry.renderedHeight);

    setCrop((prev) => {
      const next = clampSquareCropState(naturalWidth, naturalHeight, {
        centerXNorm: drag.startCenterXNorm + dxNorm,
        centerYNorm: drag.startCenterYNorm + dyNorm,
        zoom: prev.zoom,
      });
      return {
        centerXNorm: next.centerXNorm,
        centerYNorm: next.centerYNorm,
        zoom: next.zoom,
      };
    });
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current?.pointerId === e.pointerId) {
      dragStateRef.current = null;
    }
  };

  const handleZoomChange = (nextZoom: number) => {
    setCrop((prev) => {
      const clamped = clampSquareCropState(naturalWidth, naturalHeight, {
        centerXNorm: prev.centerXNorm,
        centerYNorm: prev.centerYNorm,
        zoom: nextZoom,
      });
      return {
        centerXNorm: clamped.centerXNorm,
        centerYNorm: clamped.centerYNorm,
        zoom: clamped.zoom,
      };
    });
  };

  const handleApplyCrop = () => {
    setErrorMsg(null);
    setProcessing(true);
    try {
      const dataUrl = cropAndCompressProfileAvatar(imageElement, geometry.clamped);
      onConfirm(dataUrl);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to crop selected image.'
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="crop-modal-title"
      data-testid="image-cropper-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040D1E]/75 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-[28px] bg-[#FDFBF7] dark:bg-[#08152C] border border-[#E5E9F0] dark:border-sky-400/25 shadow-[0_24px_64px_-16px_rgba(4,13,30,0.65)] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2
              id="crop-modal-title"
              className="font-display text-base sm:text-lg font-bold text-[#092B67] dark:text-[#FDFBF7]"
            >
              Adjust Profile Photo
            </h2>
            <p className="text-xs text-[#5C728A] dark:text-[#8FB0D4]">
              Drag to reposition · Zoom to fit inside circle
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel crop"
            className="min-h-[44px] min-w-[44px] rounded-2xl bg-[#F1F3F6] dark:bg-[#0D1E3A] text-[#496584] dark:text-[#98B4D4] flex items-center justify-center hover:text-[#092B67] dark:hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Interactive 1:1 Square Crop Stage with Circular Framing Guide */}
        <div className="flex justify-center py-1">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUpOrCancel}
            onPointerCancel={handlePointerUpOrCancel}
            style={{ width: CROP_VIEWPORT_PX, height: CROP_VIEWPORT_PX }}
            className="relative overflow-hidden rounded-2xl bg-[#040D1E] touch-none select-none cursor-grab active:cursor-grabbing ring-1 ring-[#D99B2B]/45"
          >
            <img
              src={imageUrl}
              alt="Crop preview"
              draggable={false}
              style={{
                width: `${geometry.renderedWidth}px`,
                height: `${geometry.renderedHeight}px`,
                transform: `translate3d(${geometry.translateX}px, ${geometry.translateY}px, 0)`,
              }}
              className="max-w-none pointer-events-none select-none will-change-transform"
            />
            {/* Circular mask frame showing exact avatar crop */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full border-2 border-white/90 shadow-[0_0_0_9999px_rgba(4,13,30,0.52)]"
            />
          </div>
        </div>

        {/* Zoom Controls */}
        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleZoomChange(crop.zoom - 0.25)}
              aria-label="Zoom out"
              disabled={crop.zoom <= 1}
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[#DCE3EC] dark:border-sky-400/20 bg-[#F1F3F6] dark:bg-[#0D1E3A] text-[#092B67] dark:text-sky-100 flex items-center justify-center disabled:opacity-40 cursor-pointer"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <input
              type="range"
              aria-label="Zoom image"
              data-testid="image-cropper-zoom"
              min={1}
              max={3.5}
              step={0.05}
              value={crop.zoom}
              onChange={(e) => handleZoomChange(Number(e.target.value))}
              className="flex-1 accent-[#0B6878] h-2 cursor-pointer"
            />
            <button
              type="button"
              onClick={() => handleZoomChange(crop.zoom + 0.25)}
              aria-label="Zoom in"
              disabled={crop.zoom >= 3.5}
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[#DCE3EC] dark:border-sky-400/20 bg-[#F1F3F6] dark:bg-[#0D1E3A] text-[#092B67] dark:text-sky-100 flex items-center justify-center disabled:opacity-40 cursor-pointer"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setCrop({ centerXNorm: 0.5, centerYNorm: 0.5, zoom: 1 })}
              aria-label="Reset crop"
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[#DCE3EC] dark:border-sky-400/20 bg-[#F1F3F6] dark:bg-[#0D1E3A] text-[#496584] dark:text-[#98B4D4] flex items-center justify-center hover:text-[#092B67] dark:hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
          <p className="text-center text-[11px] font-mono-num text-[#5C728A] dark:text-[#8FB0D4]">
            Zoom {geometry.clamped.zoom.toFixed(2)}× · Output 1:1 Square
          </p>
        </div>

        {errorMsg && (
          <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-300 text-center">
            {errorMsg}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] rounded-2xl border border-[#DCE3EC] dark:border-sky-400/25 bg-[#F1F3F6] dark:bg-[#0D1E3A] text-xs font-semibold text-[#092B67] dark:text-[#F0F7FF] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={processing}
            data-testid="image-cropper-confirm"
            onClick={handleApplyCrop}
            className="min-h-[44px] rounded-2xl bg-gradient-to-r from-[#092B67] via-[#0B6878] to-[#0D9488] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-md disabled:opacity-50 cursor-pointer"
          >
            <Check className="h-4 w-4" />
            <span>{processing ? 'Processing...' : 'Use Photo'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
