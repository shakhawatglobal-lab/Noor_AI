export const PROFILE_NAME_MIN = 2;
export const PROFILE_NAME_MAX = 60;
export const PROFILE_IMAGE_MAX_BYTES = 10 * 1024 * 1024; // 10 MB upload limit
export const PROFILE_AVATAR_OUTPUT_PX = 384;
export const PROFILE_AVATAR_DATA_URL_MAX_LEN = 360_000;

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const ALLOWED_IMAGE_EXT_RE = /\.(jpe?g|png|webp)$/i;
const SAFE_DATA_IMAGE_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i;

export function sanitizeDisplayNameInput(raw: string): string {
  // Strip control characters without destroying Unicode letters (English, Bangla, Arabic, etc.)
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ');
}

export function validateProfileDisplayName(
  raw: string
): { ok: true; value: string } | { ok: false; error: string } {
  const cleaned = sanitizeDisplayNameInput(raw).trim();
  if (!cleaned) {
    return { ok: false, error: 'Display name is required.' };
  }
  const chars = Array.from(cleaned);
  if (chars.length < PROFILE_NAME_MIN) {
    return {
      ok: false,
      error: `Display name must be at least ${PROFILE_NAME_MIN} characters.`,
    };
  }
  if (chars.length > PROFILE_NAME_MAX) {
    return {
      ok: false,
      error: `Display name cannot exceed ${PROFILE_NAME_MAX} characters.`,
    };
  }
  return { ok: true, value: cleaned };
}

export function validateProfileImageFile(
  file: File
): { ok: true } | { ok: false; error: string } {
  if (!file || typeof file.size !== 'number' || file.size <= 0) {
    return { ok: false, error: 'Please choose a valid non-empty image file.' };
  }
  const mime = (file.type || '').toLowerCase();
  const hasAllowedMime = mime ? ALLOWED_IMAGE_MIME_TYPES.has(mime) : false;
  const hasAllowedExt = ALLOWED_IMAGE_EXT_RE.test(file.name || '');

  // Reject SVG/GIF/PDF/other non-photo formats explicitly even if mime is missing
  if (!hasAllowedMime && (mime || !hasAllowedExt)) {
    return {
      ok: false,
      error: 'Only JPG, JPEG, PNG, and WebP photos are supported.',
    };
  }
  if (file.size > PROFILE_IMAGE_MAX_BYTES) {
    return {
      ok: false,
      error: 'Image is too large. Please select a photo under 10 MB.',
    };
  }
  return { ok: true };
}

export function isValidSafeAvatarSrc(src?: string | null): src is string {
  if (!src || typeof src !== 'string') return false;
  const trimmed = src.trim();
  if (!trimmed || trimmed.length > PROFILE_AVATAR_DATA_URL_MAX_LEN) return false;
  if (trimmed.startsWith('https://')) {
    return trimmed.length <= 2048;
  }
  return SAFE_DATA_IMAGE_RE.test(trimmed);
}

export function getInitialsFromName(name?: string | null): string {
  const cleaned = (name ?? '').trim();
  if (!cleaned) return '';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  if (words.length === 1) {
    return Array.from(words[0]).slice(0, 2).join('').toUpperCase();
  }
  const first = Array.from(words[0])[0] ?? '';
  const last = Array.from(words[words.length - 1])[0] ?? '';
  return `${first}${last}`.toUpperCase();
}

export function loadImageDimensionsFromFile(file: File): Promise<{
  img: HTMLImageElement;
  objectUrl: string;
  width: number;
  height: number;
}> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (width <= 0 || height <= 0) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('This image could not be decoded. Please try another photo.'));
        return;
      }
      resolve({ img, objectUrl, width, height });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read the selected image file.'));
    };
    img.src = objectUrl;
  });
}

export interface SquareCropState {
  /** Normalized focal point along width (0..1, 0.5 centered) */
  centerXNorm: number;
  /** Normalized focal point along height (0..1, 0.5 centered) */
  centerYNorm: number;
  /** Zoom factor >= 1 */
  zoom: number;
}

export function clampSquareCropState(
  naturalWidth: number,
  naturalHeight: number,
  crop: SquareCropState
): {
  sx: number;
  sy: number;
  cropSide: number;
  centerXNorm: number;
  centerYNorm: number;
  zoom: number;
} {
  const zoom = Math.min(4, Math.max(1, Number.isFinite(crop.zoom) ? crop.zoom : 1));
  const minDim = Math.max(1, Math.min(naturalWidth, naturalHeight));
  const cropSide = minDim / zoom;
  const half = cropSide / 2;

  const minCx = half;
  const maxCx = Math.max(half, naturalWidth - half);
  const minCy = half;
  const maxCy = Math.max(half, naturalHeight - half);

  const rawCx = (Number.isFinite(crop.centerXNorm) ? crop.centerXNorm : 0.5) * naturalWidth;
  const rawCy = (Number.isFinite(crop.centerYNorm) ? crop.centerYNorm : 0.5) * naturalHeight;

  const clampedCx = Math.min(maxCx, Math.max(minCx, rawCx));
  const clampedCy = Math.min(maxCy, Math.max(minCy, rawCy));

  return {
    sx: Math.max(0, clampedCx - half),
    sy: Math.max(0, clampedCy - half),
    cropSide,
    centerXNorm: clampedCx / naturalWidth,
    centerYNorm: clampedCy / naturalHeight,
    zoom,
  };
}

function encodeCanvasAvatar(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  cropSide: number,
  sizePx: number,
  quality: number
): string {
  const canvas = document.createElement('canvas');
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize image processor in this browser.');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, cropSide, cropSide, 0, 0, sizePx, sizePx);

  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp;base64,')) {
    return webp;
  }

  // Fallback for engines where canvas.toDataURL('image/webp') returns PNG
  const jpgCanvas = document.createElement('canvas');
  jpgCanvas.width = sizePx;
  jpgCanvas.height = sizePx;
  const jpgCtx = jpgCanvas.getContext('2d');
  if (!jpgCtx) {
    throw new Error('Unable to initialize JPEG fallback encoder.');
  }
  jpgCtx.fillStyle = '#F8FAFC';
  jpgCtx.fillRect(0, 0, sizePx, sizePx);
  jpgCtx.imageSmoothingEnabled = true;
  jpgCtx.imageSmoothingQuality = 'high';
  jpgCtx.drawImage(img, sx, sy, cropSide, cropSide, 0, 0, sizePx, sizePx);
  return jpgCanvas.toDataURL('image/jpeg', quality);
}

export function cropAndCompressProfileAvatar(
  img: HTMLImageElement,
  crop: SquareCropState
): string {
  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;
  const { sx, sy, cropSide } = clampSquareCropState(naturalWidth, naturalHeight, crop);

  const attempts: Array<{ px: number; quality: number }> = [
    { px: PROFILE_AVATAR_OUTPUT_PX, quality: 0.84 },
    { px: PROFILE_AVATAR_OUTPUT_PX, quality: 0.72 },
    { px: 288, quality: 0.78 },
    { px: 240, quality: 0.72 },
  ];

  let candidate = '';
  for (const attempt of attempts) {
    candidate = encodeCanvasAvatar(img, sx, sy, cropSide, attempt.px, attempt.quality);
    if (
      SAFE_DATA_IMAGE_RE.test(candidate) &&
      candidate.length <= 200_000
    ) {
      return candidate;
    }
  }

  if (!SAFE_DATA_IMAGE_RE.test(candidate) || candidate.length > PROFILE_AVATAR_DATA_URL_MAX_LEN) {
    throw new Error('Cropped image is still too large. Please try a simpler photo.');
  }
  return candidate;
}
