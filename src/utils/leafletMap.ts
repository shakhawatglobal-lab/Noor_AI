import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';

export function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** Add standard OpenStreetMap tile layer compliant with OSM Tile Usage Policy. */
export function addOsmTileLayer(map: L.Map): L.TileLayer {
  return L.tileLayer(OSM_TILE_URL, {
    attribution: OSM_ATTRIBUTION,
    maxZoom: 19,
    minZoom: 2,
    crossOrigin: true,
    keepBuffer: 2,
    updateWhenIdle: false,
  }).addTo(map);
}

/** Create distinctive blue GPS marker icon matching QALB's styling without external PNG assets. */
export function createUserLocationIcon(label: string): L.DivIcon {
  const safeLabel = escapeHtml(label || 'Current Location');
  return L.divIcon({
    className: 'qalb-leaflet-marker',
    html: `<div role="img" aria-label="${safeLabel}" style="position:relative;display:flex;align-items:center;justify-content:center;width:32px;height:32px;">
      <span style="width:30px;height:30px;border-radius:9999px;background:rgba(59,130,246,0.24);border:1px solid rgba(96,165,250,0.45);"></span>
      <span style="position:absolute;width:15px;height:15px;border-radius:9999px;border:2.5px solid #ffffff;background:#2563eb;box-shadow:0 2px 8px rgba(37,99,235,0.6);"></span>
    </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

/** Create Holy Kaaba marker icon for Qibla map without external PNG assets. */
export function createKaabaIcon(): L.DivIcon {
  return L.divIcon({
    className: 'qalb-leaflet-marker',
    html: `<div role="img" aria-label="Holy Kaaba, Makkah" style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:8px;border:2px solid #fcd34d;background:#0a101e;box-shadow:0 4px 12px rgba(0,0,0,0.45);position:relative;overflow:hidden;">
      <span style="display:block;width:100%;height:4px;background:#fbbf24;margin-top:-10px;"></span>
    </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

/** Create custom QALB teardrop dome mosque pin icon (teal/ivory/gold, amber when selected). */
export function createMosquePinIcon(name: string, selected: boolean): L.DivIcon {
  const width = selected ? 42 : 34;
  const height = selected ? 50 : 42;
  const bodyFill = selected ? '#B45309' : '#0B4F4A';
  const rimStroke = selected ? '#FDE68A' : '#E7D8B1';
  const iconFill = '#FCFBF7';
  const goldAccent = selected ? '#FEF08A' : '#F59E0B';
  const safeName = escapeHtml(name);

  const labelPill = selected
    ? `<div style="position:absolute;bottom:${height + 4}px;left:50%;transform:translateX(-50%);max-width:185px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border-radius:9999px;border:1px solid rgba(252,211,77,0.85);background:rgba(11,79,74,0.96);padding:2px 10px;font-size:10.5px;font-weight:600;color:#FCFBF7;box-shadow:0 4px 10px rgba(6,41,37,0.35);pointer-events:none;">${safeName}</div>`
    : '';

  return L.divIcon({
    className: 'qalb-leaflet-marker',
    html: `<div style="position:relative;width:${width}px;height:${height}px;display:flex;align-items:flex-end;justify-content:center;filter:drop-shadow(0 6px 10px rgba(6,41,37,0.42));">
      ${labelPill}
      <svg width="${width}" height="${height}" viewBox="0 0 40 48" fill="none" aria-hidden="true">
        <path d="M20 2C10.06 2 2 10.06 2 20c0 12.1 14.3 23.6 16.95 25.63a1.75 1.75 0 0 0 2.1 0C23.7 43.6 38 32.1 38 20 38 10.06 29.94 2 20 2Z" fill="${bodyFill}" stroke="${rimStroke}" stroke-width="2.2" />
        <circle cx="20" cy="19.5" r="11.5" stroke="${goldAccent}" stroke-opacity="0.45" stroke-width="1" />
        <path d="M20 9.6v2.1" stroke="${goldAccent}" stroke-width="1.2" stroke-linecap="round" />
        <path d="M20.9 8.7a1.55 1.55 0 1 0 0 2.3 1.25 1.25 0 1 1 0-2.3Z" fill="${goldAccent}" />
        <path d="M14.4 18.2c0-3.2 2.4-5.2 5.6-6.4 3.2 1.2 5.6 3.2 5.6 6.4H14.4Z" fill="${iconFill}" />
        <rect x="13.8" y="18" width="12.4" height="1.2" rx="0.6" fill="${goldAccent}" />
        <path d="M11.6 16.8l.9-2.7.9 2.7v8.7h-1.8v-8.7Z" fill="${iconFill}" fill-opacity="0.92" />
        <path d="M26.6 16.8l.9-2.7.9 2.7v8.7h-1.8v-8.7Z" fill="${iconFill}" fill-opacity="0.92" />
        <rect x="13.8" y="19.2" width="12.4" height="6.3" rx="0.8" fill="${iconFill}" />
        <path d="M18.1 25.5v-3.1c0-1.1.85-1.85 1.9-2.35 1.05.5 1.9 1.25 1.9 2.35v3.1h-3.8Z" fill="${bodyFill}" />
      </svg>
    </div>`,
    iconSize: [width, height],
    iconAnchor: [width / 2, height - 2],
  });
}

/**
 * Sample points along the true spherical great-circle path between two coordinates
 * so Leaflet renders an accurate curved Qibla bearing line across the map.
 */
export function buildGreatCirclePoints(
  lat1Deg: number,
  lng1Deg: number,
  lat2Deg: number,
  lng2Deg: number,
  segments = 64
): L.LatLngExpression[] {
  const toRad = Math.PI / 180;
  const toDeg = 180 / Math.PI;

  const φ1 = lat1Deg * toRad;
  const λ1 = lng1Deg * toRad;
  const φ2 = lat2Deg * toRad;
  const λ2 = lng2Deg * toRad;

  const sinΔφ = Math.sin((φ2 - φ1) / 2);
  const sinΔλ = Math.sin((λ2 - λ1) / 2);
  const a = sinΔφ * sinΔφ + Math.cos(φ1) * Math.cos(φ2) * sinΔλ * sinΔλ;
  const δ = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));

  if (!Number.isFinite(δ) || δ < 1e-6) {
    return [
      [lat1Deg, lng1Deg],
      [lat2Deg, lng2Deg],
    ];
  }

  const sinδ = Math.sin(δ);
  const points: L.LatLngExpression[] = [];

  for (let i = 0; i <= segments; i++) {
    const f = i / segments;
    const A = Math.sin((1 - f) * δ) / sinδ;
    const B = Math.sin(f * δ) / sinδ;

    const x = A * Math.cos(φ1) * Math.cos(λ1) + B * Math.cos(φ2) * Math.cos(λ2);
    const y = A * Math.cos(φ1) * Math.sin(λ1) + B * Math.cos(φ2) * Math.sin(λ2);
    const z = A * Math.sin(φ1) + B * Math.sin(φ2);

    const lat = Math.atan2(z, Math.sqrt(x * x + y * y)) * toDeg;
    const lng = Math.atan2(y, x) * toDeg;
    points.push([lat, lng]);
  }

  return points;
}

/**
 * Keep Leaflet tile layout crisp inside Android WebView, animated containers,
 * and SPA page switches by calling invalidateSize on mount, resize, and tab visibility.
 */
export function attachMapResizeSync(map: L.Map, container: HTMLElement): () => void {
  let rafId = 0;
  const scheduleInvalidate = () => {
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = window.requestAnimationFrame(() => {
      try {
        map.invalidateSize({ animate: false });
      } catch {
        // Ignore if map was already disposed
      }
    });
  };

  const t1 = window.setTimeout(scheduleInvalidate, 80);
  const t2 = window.setTimeout(scheduleInvalidate, 320);

  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(scheduleInvalidate);
    resizeObserver.observe(container);
  }

  const onVisibility = () => {
    if (document.visibilityState === 'visible') {
      scheduleInvalidate();
    }
  };
  const onResize = () => scheduleInvalidate();

  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('resize', onResize);

  return () => {
    if (rafId) window.cancelAnimationFrame(rafId);
    window.clearTimeout(t1);
    window.clearTimeout(t2);
    resizeObserver?.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('resize', onResize);
  };
}
