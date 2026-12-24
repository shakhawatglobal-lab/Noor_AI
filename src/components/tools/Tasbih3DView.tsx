import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Undo2,
  Vibrate,
  Volume2,
  VolumeX,
} from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { TranslationBundle } from '../../i18n/translations';
import type { AppLanguage, TasbihItem } from '../../types/noor';
import { primeTasbihAudio } from '../../utils/tasbihAudio';

export interface Tasbih3DViewProps {
  activeItem: TasbihItem;
  lang: AppLanguage;
  t: TranslationBundle;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  cycleJustCompleted: boolean;
  saveConfirm: boolean;
  canUndo: boolean;
  isActive?: boolean;
  targetPresets?: number[];
  onToggleSound: () => void;
  onToggleVibration: () => void;
  onCommitBeadCount: () => void;
  onUndo: () => void;
  onReset: () => void;
  onSaveSession: () => void;
  onTargetChange: (target: number) => void;
}

type GemType = 'emerald' | 'turquoise' | 'sapphire' | 'violet' | 'pearl';

const GEM_SEQUENCE: GemType[] = [
  'emerald',
  'turquoise',
  'emerald',
  'sapphire',
  'emerald',
  'pearl',
  'turquoise',
  'violet',
  'emerald',
  'sapphire',
  'pearl',
];

const RING_RADIUS = 1.92;
const BEAD_RADIUS = 0.252;
const BEAD_SPACING = 0.278;
const IMAM_BASE_OFFSET = Math.PI - 0.37; // ~2.7716 rad from top (leaving room for Imam bead at ±PI)
const MAX_VISIBLE_WINDOW = 10;
const POOL_SIZE = 12;

const TARGET_QUICK_PRESETS = [33, 99, 100] as const;

interface RingLayout {
  windowTotal: number;
  leftCount: number;
  rightCount: number;
  baseLogicalIndex: number;
  isCycleFullCelebration: boolean;
}

function computeRingLayout(
  count: number,
  target: number,
  holdCompletedRing: boolean
): RingLayout {
  const safeTarget = Math.max(1, Math.floor(target) || 33);
  const windowTotal = Math.min(safeTarget, MAX_VISIBLE_WINDOW);
  const safeCount = Math.max(0, Math.floor(count) || 0);

  if (safeCount === 0) {
    return {
      windowTotal,
      leftCount: 0,
      rightCount: windowTotal,
      baseLogicalIndex: 0,
      isCycleFullCelebration: false,
    };
  }

  const mod = safeCount % safeTarget;
  if (mod === 0) {
    if (holdCompletedRing) {
      return {
        windowTotal,
        leftCount: windowTotal,
        rightCount: 0,
        baseLogicalIndex: Math.max(0, safeCount - windowTotal),
        isCycleFullCelebration: true,
      };
    }
    return {
      windowTotal,
      leftCount: 0,
      rightCount: windowTotal,
      baseLogicalIndex: safeCount,
      isCycleFullCelebration: false,
    };
  }

  const cycleStart = safeCount - mod;
  const remaining = safeTarget - mod;

  if (safeTarget <= MAX_VISIBLE_WINDOW) {
    return {
      windowTotal,
      leftCount: mod,
      rightCount: remaining,
      baseLogicalIndex: cycleStart,
      isCycleFullCelebration: false,
    };
  }

  const halfCap = 5;
  if (mod <= halfCap) {
    return {
      windowTotal,
      leftCount: mod,
      rightCount: windowTotal - mod,
      baseLogicalIndex: cycleStart,
      isCycleFullCelebration: false,
    };
  }

  if (remaining < halfCap) {
    const leftCount = windowTotal - remaining;
    return {
      windowTotal,
      leftCount,
      rightCount: remaining,
      baseLogicalIndex: safeCount - leftCount,
      isCycleFullCelebration: false,
    };
  }

  return {
    windowTotal,
    leftCount: halfCap,
    rightCount: windowTotal - halfCap,
    baseLogicalIndex: safeCount - halfCap,
    isCycleFullCelebration: false,
  };
}

function isMobileOrWebView(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|wv\)/i.test(ua)) {
    return true;
  }
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches;
  return Boolean(coarsePointer && (window.innerWidth || 0) <= 1024);
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Module-level caches for pure 2D procedural canvases so switching/retrying never regenerates mineral textures
const gemCanvasCache: Partial<Record<GemType, HTMLCanvasElement>> = {};
let radialShadowCanvasCache: HTMLCanvasElement | null = null;

function createGemstoneCanvasTexture(gem: GemType): HTMLCanvasElement {
  const cached = gemCanvasCache[gem];
  if (cached) return cached;

  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const palettes: Record<
    GemType,
    { base: string; mid: string; light: string; vein: string; seed: number }
  > = {
    emerald: {
      base: '#064E3B',
      mid: '#059669',
      light: '#34D399',
      vein: '#022C22',
      seed: 1011,
    },
    turquoise: {
      base: '#0E7490',
      mid: '#14B8A6',
      light: '#5EEAD4',
      vein: '#C48B6E',
      seed: 2022,
    },
    sapphire: {
      base: '#1E3A8A',
      mid: '#2563EB',
      light: '#60A5FA',
      vein: '#FCD34D',
      seed: 3033,
    },
    violet: {
      base: '#4C1D95',
      mid: '#7C3AED',
      light: '#C4B5FD',
      vein: '#F5D0FE',
      seed: 4044,
    },
    pearl: {
      base: '#EAE6DF',
      mid: '#FBF9F5',
      light: '#FFFFFF',
      vein: '#F3D8CE',
      seed: 5055,
    },
  };

  const p = palettes[gem];
  const rand = mulberry32(p.seed);

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, p.base);
  grad.addColorStop(0.5, p.mid);
  grad.addColorStop(1, p.base);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Flowing malachite / mineral concentric bands
  const bandCount = gem === 'pearl' ? 8 : 15;
  for (let b = 0; b < bandCount; b++) {
    const yBase = (b / bandCount) * h;
    const freq = 1 + Math.floor(rand() * 3);
    const amp = 6 + rand() * 14;
    const phase = rand() * Math.PI * 2;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 4) {
      const y =
        yBase +
        Math.sin((x / w) * Math.PI * 2 * freq + phase) * amp +
        Math.cos((x / w) * Math.PI * 4 - phase) * (amp * 0.35);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineWidth = gem === 'pearl' ? 5 + rand() * 8 : 2.5 + rand() * 6.5;
    ctx.strokeStyle =
      b % 3 === 0 ? p.light : b % 3 === 1 ? p.vein : p.base;
    ctx.globalAlpha = gem === 'pearl' ? 0.24 : 0.34 + rand() * 0.22;
    ctx.stroke();
  }

  // Subtle crystalline mineral flecks
  ctx.globalAlpha = gem === 'sapphire' ? 0.42 : 0.2;
  for (let i = 0; i < 42; i++) {
    const fx = rand() * w;
    const fy = rand() * h;
    const r = 0.8 + rand() * 2.1;
    ctx.fillStyle = i % 2 === 0 ? p.light : p.vein;
    ctx.beginPath();
    ctx.arc(fx, fy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  gemCanvasCache[gem] = canvas;
  return canvas;
}

function createRadialShadowCanvas(): HTMLCanvasElement {
  if (radialShadowCanvasCache) return radialShadowCanvasCache;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(12, 30, 56, 0.34)');
  g.addColorStop(0.5, 'rgba(12, 30, 56, 0.14)');
  g.addColorStop(1, 'rgba(12, 30, 56, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  radialShadowCanvasCache = canvas;
  return canvas;
}

function gemForLogicalId(logicalId: number): GemType {
  const idx = ((logicalId % GEM_SEQUENCE.length) + GEM_SEQUENCE.length) % GEM_SEQUENCE.length;
  return GEM_SEQUENCE[idx];
}

// Reusable math temporaries for zero-GC render loop
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _ringPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const _hitPoint = new THREE.Vector3();

interface BeadSlot {
  group: THREE.Group;
  gemMesh: THREE.Mesh;
  shadowSprite: THREE.Mesh;
  haloMesh: THREE.Mesh;
  logicalId: number;
  currentS: number;
  targetS: number;
  velS: number;
  scale: number;
  targetScale: number;
  recoilOffset: number;
  recoilVel: number;
  assignedGem: GemType | null;
}

function Tasbih3DViewInner({
  activeItem,
  lang,
  t,
  soundEnabled,
  vibrationEnabled,
  cycleJustCompleted,
  saveConfirm,
  canUndo,
  isActive = true,
  targetPresets,
  onToggleSound,
  onToggleVibration,
  onCommitBeadCount,
  onUndo,
  onReset,
  onSaveSession,
  onTargetChange,
}: Tasbih3DViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fallbackMode, setFallbackMode] = useState<'none' | 'unavailable' | 'context_lost'>('none');
  const [initState, setInitState] = useState<'initializing' | 'ready' | 'error'>('initializing');
  const [initErrorMsg, setInitErrorMsg] = useState<string>('');
  const [initAttempt, setInitAttempt] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const [holdCompletedRing, setHoldCompletedRing] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [showCustomTargetInput, setShowCustomTargetInput] = useState(false);
  const [customTargetDraft, setCustomTargetDraft] = useState(String(activeItem.target || 33));
  const [dragVisualCue, setDragVisualCue] = useState(false);

  // Sync live props into refs so Three.js scene loop never resets on state updates
  const countRef = useRef(activeItem.count);
  const targetRef = useRef(activeItem.target);
  const itemIdRef = useRef(activeItem.id);
  const holdCompletedRef = useRef(holdCompletedRing);
  const reducedMotionRef = useRef(prefersReducedMotion);
  const isActiveRef = useRef(isActive);
  const onCommitBeadRef = useRef(onCommitBeadCount);

  countRef.current = activeItem.count;
  targetRef.current = activeItem.target;
  itemIdRef.current = activeItem.id;
  holdCompletedRef.current = holdCompletedRing;
  reducedMotionRef.current = prefersReducedMotion;
  isActiveRef.current = isActive;
  onCommitBeadRef.current = onCommitBeadCount;

  useEffect(() => {
    setCustomTargetDraft(String(activeItem.target || 33));
    setConfirmResetOpen(false);
  }, [activeItem.id, activeItem.target]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handler = (ev: MediaQueryListEvent) => setPrefersReducedMotion(ev.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Briefly hold the completed full left stack when hitting target, then re-stage for next cycle if user keeps going
  useEffect(() => {
    const safeTarget = Math.max(1, activeItem.target || 33);
    if (activeItem.count > 0 && activeItem.count % safeTarget === 0) {
      setHoldCompletedRing(true);
      const timer = window.setTimeout(() => {
        setHoldCompletedRing(false);
      }, 1600);
      return () => window.clearTimeout(timer);
    }
    setHoldCompletedRing(false);
    return undefined;
  }, [activeItem.count, activeItem.target, activeItem.id]);

  // Ref hooks so Three.js scene reconciles & pauses/resumes without recreating the WebGL context
  const syncSceneTargetsRef = useRef<(snap?: boolean) => void>(() => {});
  const setLoopActiveRef = useRef<(active: boolean) => void>(() => {});
  const lastLayoutKeyRef = useRef<string>('');

  useEffect(() => {
    const itemChanged = lastLayoutKeyRef.current !== activeItem.id;
    lastLayoutKeyRef.current = activeItem.id;
    syncSceneTargetsRef.current(itemChanged);
  }, [activeItem.count, activeItem.target, activeItem.id, holdCompletedRing]);

  useEffect(() => {
    setLoopActiveRef.current(isActive);
    if (isActive) {
      syncSceneTargetsRef.current(true);
    }
  }, [isActive]);

  // WebGL 3D Scene Setup & Interactive Bead Physics Loop (created once, paused when hidden)
  useEffect(() => {
    if (fallbackMode !== 'none') return;
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let initRafId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let frameId = 0;
    let loopRunning = false;
    let firstFrameReported = false;
    let isSoftwareGl = false;
    const isMobile = isMobileOrWebView();

    const disposableGeometries: THREE.BufferGeometry[] = [];
    const disposableMaterials: THREE.Material[] = [];
    const disposableTextures: THREE.Texture[] = [];
    let envRenderTarget: THREE.WebGLRenderTarget | null = null;

    setInitState('initializing');
    setInitErrorMsg('');

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      loopRunning = false;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      setFallbackMode('context_lost');
    };
    const handleContextRestored = () => {
      setFallbackMode('none');
      setInitAttempt((a) => a + 1);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        setLoopActiveRef.current(false);
      } else if (isActiveRef.current) {
        setLoopActiveRef.current(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Defer heavy WebGL creation by one animation frame so the Tasbih stage & counter paint immediately
    initRafId = window.requestAnimationFrame(() => {
      if (disposed) return;

      try {
        const width = Math.max(container.clientWidth, 280);
        const height = Math.max(container.clientHeight, 300);

        const testCanvas = document.createElement('canvas');
        const createdContext =
          testCanvas.getContext('webgl2', {
            alpha: true,
            antialias: !isMobile,
            powerPreference: 'high-performance',
            failIfMajorPerformanceCaveat: false,
          }) ||
          testCanvas.getContext('webgl', {
            alpha: true,
            antialias: !isMobile,
            powerPreference: 'high-performance',
            failIfMajorPerformanceCaveat: false,
          });

        if (!createdContext) {
          setFallbackMode('unavailable');
          setInitState('ready');
          return;
        }

        const debugExt = createdContext.getExtension('WEBGL_debug_renderer_info');
        const gpuParam = debugExt ? debugExt.UNMASKED_RENDERER_WEBGL : createdContext.RENDERER;
        const rendererStr = String(createdContext.getParameter(gpuParam) || '');
        isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);

        renderer = new THREE.WebGLRenderer({
          canvas: testCanvas,
          context: createdContext as WebGLRenderingContext | WebGL2RenderingContext,
          antialias: !isMobile && !isSoftwareGl,
          alpha: true,
          powerPreference: 'high-performance',
        });

        const maxDpr = isSoftwareGl ? 1 : isMobile ? 1.5 : 2;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
        renderer.setSize(width, height);
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.1;
        renderer.shadowMap.enabled = !isSoftwareGl;
        renderer.shadowMap.type = isMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

        const canvas = renderer.domElement;
        canvas.style.display = 'block';
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.style.touchAction = 'none';
        canvas.style.userSelect = 'none';
        canvas.setAttribute('aria-label', 'Interactive 3D Tasbih Beads');

        canvas.addEventListener('webglcontextlost', handleContextLost);
        canvas.addEventListener('webglcontextrestored', handleContextRestored);

        container.innerHTML = '';
        container.appendChild(canvas);

        const scene = new THREE.Scene();

        // Studio Environment Reflections for Realistic Gemstone Clearcoat & Rose/Warm Gold Metals
        const pmremGenerator = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
        scene.environment = envRenderTarget.texture;
        roomEnv.dispose();
        pmremGenerator.dispose();

      // Camera calibrated so entire ring + tassel fits cleanly on portrait mobile and desktop
      const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
      const fitCameraToViewport = (w: number, h: number) => {
        const aspect = Math.max(0.55, w / Math.max(1, h));
        camera.aspect = w / h;
        const halfFovRad = THREE.MathUtils.degToRad(34 * 0.5);
        const tanHalf = Math.tan(halfFovRad);
        const zForHeight = 5.45 / (2 * tanHalf);
        const zForWidth = 4.95 / (2 * tanHalf * aspect);
        const camZ = Math.max(zForHeight, zForWidth);
        camera.position.set(0, -0.22, camZ);
        camera.lookAt(0, -0.14, 0);
        camera.updateProjectionMatrix();
      };
      fitCameraToViewport(width, height);

      // Balanced 3-Point Warm/Cool Studio Lighting Rig
      const keyLight = new THREE.DirectionalLight('#fff6e5', 2.15);
      keyLight.position.set(2.8, 4.2, 5.4);
      if (!isSoftwareGl) {
        const shadowSize = isMobile ? 512 : 1024;
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(shadowSize, shadowSize);
        keyLight.shadow.camera.near = 1;
        keyLight.shadow.camera.far = 14;
        keyLight.shadow.camera.left = -3.1;
        keyLight.shadow.camera.right = 3.1;
        keyLight.shadow.camera.top = 3.1;
        keyLight.shadow.camera.bottom = -3.5;
        keyLight.shadow.bias = -0.0005;
        keyLight.shadow.normalBias = 0.02;
      }
      scene.add(keyLight);

      const hemiFill = new THREE.HemisphereLight('#dff6ff', '#6d5b97', 0.92);
      scene.add(hemiFill);

      const roseRimLight = new THREE.DirectionalLight('#ffd5c2', 0.95);
      roseRimLight.position.set(-3.4, -2.2, -2.8);
      scene.add(roseRimLight);

      // Lightweight DirectionalLight rim (avoids per-fragment PointLight attenuation math on mobile GPUs)
      const turquoiseRim = new THREE.DirectionalLight('#5eead4', 0.85);
      turquoiseRim.position.set(-2.6, 2.2, 2.6);
      scene.add(turquoiseRim);

      // Subtle Shadow Receiver Backdrop Plane
      const shadowPlaneGeo = new THREE.PlaneGeometry(10, 10);
      const shadowPlaneMat = new THREE.ShadowMaterial({ opacity: 0.14 });
      disposableGeometries.push(shadowPlaneGeo);
      disposableMaterials.push(shadowPlaneMat);
      const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
      shadowPlane.position.set(0, 0, -0.34);
      shadowPlane.receiveShadow = !isSoftwareGl;
      scene.add(shadowPlane);

      // Tasbih Master Group (subtle responsive tilt during interaction)
      const tasbihRoot = new THREE.Group();
      scene.add(tasbihRoot);

      // Connecting Thread (Luminous Brushed Warm-Gold Torus)
      const threadGeo = new THREE.TorusGeometry(
        RING_RADIUS,
        0.022,
        isMobile ? 10 : 14,
        isMobile ? 72 : 96
      );
      const warmGoldMat = new THREE.MeshPhysicalMaterial({
        color: 0xe6b85c,
        metalness: 0.92,
        roughness: 0.2,
        clearcoat: 0.65,
        clearcoatRoughness: 0.15,
        envMapIntensity: 1.4,
      });
      const roseGoldMat = new THREE.MeshPhysicalMaterial({
        color: 0xe09f87,
        metalness: 0.92,
        roughness: 0.18,
        clearcoat: 0.7,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.45,
      });
      const threadMat = new THREE.MeshPhysicalMaterial({
        color: 0xd9a74a,
        metalness: 0.88,
        roughness: 0.24,
        clearcoat: 0.35,
        envMapIntensity: 1.3,
      });
      disposableGeometries.push(threadGeo);
      disposableMaterials.push(warmGoldMat, roseGoldMat, threadMat);

      const threadMesh = new THREE.Mesh(threadGeo, threadMat);
      threadMesh.castShadow = false;
      tasbihRoot.add(threadMesh);

      // Decorative Composite Multi-Part Imam Bead & Tassel at Bottom (6 o'clock)
      const imamPivot = new THREE.Group();
      imamPivot.position.set(0, -RING_RADIUS, 0);
      tasbihRoot.add(imamPivot);

      // 1. Top Pearl-Rose Collar Ring
      const imamCollarGeo = new THREE.TorusGeometry(
        0.11,
        0.032,
        isMobile ? 10 : 14,
        isMobile ? 22 : 32
      );
      disposableGeometries.push(imamCollarGeo);
      const imamTopCollar = new THREE.Mesh(imamCollarGeo, roseGoldMat);
      imamTopCollar.rotation.x = Math.PI * 0.5;
      imamTopCollar.position.y = 0.21;
      imamTopCollar.castShadow = false;
      imamPivot.add(imamTopCollar);

      // 2. Sculpted Lathe Teardrop/Urn Imam Bead Body
      const imamProfile: THREE.Vector2[] = [
        new THREE.Vector2(0.001, 0.22),
        new THREE.Vector2(0.085, 0.19),
        new THREE.Vector2(0.145, 0.12),
        new THREE.Vector2(0.175, 0.03),
        new THREE.Vector2(0.158, -0.07),
        new THREE.Vector2(0.105, -0.16),
        new THREE.Vector2(0.125, -0.22),
        new THREE.Vector2(0.065, -0.27),
        new THREE.Vector2(0.001, -0.28),
      ];
      const imamBodyGeo = new THREE.LatheGeometry(imamProfile, isMobile ? 24 : 32);
      disposableGeometries.push(imamBodyGeo);
      const imamBodyMesh = new THREE.Mesh(imamBodyGeo, warmGoldMat);
      imamBodyMesh.castShadow = !isSoftwareGl;
      imamPivot.add(imamBodyMesh);

      // 3. Rose-Gold Waist Filigree Band
      const imamBandGeo = new THREE.TorusGeometry(
        0.174,
        0.024,
        isMobile ? 10 : 14,
        isMobile ? 24 : 32
      );
      disposableGeometries.push(imamBandGeo);
      const imamBand = new THREE.Mesh(imamBandGeo, roseGoldMat);
      imamBand.rotation.x = Math.PI * 0.5;
      imamBand.position.y = 0.025;
      imamPivot.add(imamBand);

      // 4. Turquoise Jewel Cabochon Accent on Imam Waist
      const jewelCapGeo = new THREE.SphereGeometry(0.056, isMobile ? 14 : 20, isMobile ? 12 : 16);
      const jewelCapMat = new THREE.MeshPhysicalMaterial({
        color: 0x14b8a6,
        roughness: 0.1,
        metalness: 0.05,
        clearcoat: 1.0,
        envMapIntensity: 1.5,
      });
      disposableGeometries.push(jewelCapGeo);
      disposableMaterials.push(jewelCapMat);
      const imamJewel = new THREE.Mesh(jewelCapGeo, jewelCapMat);
      imamJewel.position.set(0, 0.025, 0.155);
      imamJewel.scale.set(1, 1, 0.6);
      imamPivot.add(imamJewel);

      // 5. Tassel Assembly (sways subtly on bead collision)
      const tasselSwingGroup = new THREE.Group();
      tasselSwingGroup.position.set(0, -0.26, 0);
      imamPivot.add(tasselSwingGroup);

      const tasselRingGeo = new THREE.TorusGeometry(
        0.078,
        0.02,
        isMobile ? 8 : 12,
        isMobile ? 18 : 26
      );
      disposableGeometries.push(tasselRingGeo);
      const tasselKnot = new THREE.Mesh(tasselRingGeo, roseGoldMat);
      tasselKnot.rotation.x = Math.PI * 0.5;
      tasselSwingGroup.add(tasselKnot);

      const strandGeo = new THREE.CylinderGeometry(0.013, 0.024, 0.58, isMobile ? 6 : 8);
      const silkGoldMat = new THREE.MeshStandardMaterial({
        color: 0xd8a84e,
        roughness: 0.52,
        metalness: 0.35,
      });
      const silkTealMat = new THREE.MeshStandardMaterial({
        color: 0x0f766e,
        roughness: 0.55,
        metalness: 0.2,
      });
      disposableGeometries.push(strandGeo);
      disposableMaterials.push(silkGoldMat, silkTealMat);

      const strandCount = 7;
      for (let i = 0; i < strandCount; i++) {
        const offsetNorm = (i / (strandCount - 1)) * 2 - 1;
        const strand = new THREE.Mesh(
          strandGeo,
          i === 2 || i === 4 ? silkTealMat : silkGoldMat
        );
        strand.position.set(offsetNorm * 0.085, -0.31, (i % 2 === 0 ? 1 : -1) * 0.018);
        strand.rotation.z = offsetNorm * 0.13;
        strand.castShadow = false;
        tasselSwingGroup.add(strand);
      }

      // Procedural Gemstone Materials (5 Jewel Finishes, backed by cached 2D canvases)
      const maxAniso = Math.min(isMobile ? 2 : 4, renderer!.capabilities.getMaxAnisotropy());
      const gemMaterials: Record<GemType, THREE.MeshPhysicalMaterial> = {} as Record<
        GemType,
        THREE.MeshPhysicalMaterial
      >;
      (['emerald', 'turquoise', 'sapphire', 'violet', 'pearl'] as GemType[]).forEach(
        (gem) => {
          const canvasTex = createGemstoneCanvasTexture(gem);
          const tex = new THREE.CanvasTexture(canvasTex);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.anisotropy = maxAniso;
          disposableTextures.push(tex);

          const mat = new THREE.MeshPhysicalMaterial({
            map: tex,
            roughness: gem === 'pearl' ? 0.12 : 0.15,
            metalness: gem === 'pearl' ? 0.08 : 0.03,
            clearcoat: 1.0,
            clearcoatRoughness: 0.07,
            reflectivity: 0.9,
            envMapIntensity: 1.38,
          });
          disposableMaterials.push(mat);
          gemMaterials[gem] = mat;
        }
      );

      // Shared Bead Geometries (3-part composite per bead: Gemstone Sphere + 2 Rose-Gold Ferrules)
      const beadSphereGeo = new THREE.SphereGeometry(
        BEAD_RADIUS,
        isMobile ? 22 : 30,
        isMobile ? 16 : 22
      );
      const ferruleGeo = new THREE.TorusGeometry(
        0.082,
        0.022,
        isMobile ? 8 : 10,
        isMobile ? 16 : 22
      );
      const activeHaloGeo = new THREE.RingGeometry(
        BEAD_RADIUS * 1.12,
        BEAD_RADIUS * 1.28,
        isMobile ? 28 : 36
      );
      const activeHaloMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
        depthWrite: false,
      });

      const softShadowTex = new THREE.CanvasTexture(createRadialShadowCanvas());
      softShadowTex.colorSpace = THREE.SRGBColorSpace;
      const softShadowGeo = new THREE.PlaneGeometry(BEAD_RADIUS * 2.9, BEAD_RADIUS * 2.9);
      const softShadowMat = new THREE.MeshBasicMaterial({
        map: softShadowTex,
        transparent: true,
        opacity: isSoftwareGl ? 0.48 : 0.24,
        depthWrite: false,
      });

      disposableGeometries.push(beadSphereGeo, ferruleGeo, activeHaloGeo, softShadowGeo);
      disposableTextures.push(softShadowTex);
      disposableMaterials.push(activeHaloMat, softShadowMat);

      // Build Persistent Bead Pool
      const beadSlots: BeadSlot[] = [];
      for (let i = 0; i < POOL_SIZE; i++) {
        const group = new THREE.Group();
        const gemMesh = new THREE.Mesh(beadSphereGeo, gemMaterials.emerald);
        gemMesh.scale.set(1.0, 0.93, 1.0); // Turned Tasbih roundel proportion along cord axis
        gemMesh.castShadow = !isSoftwareGl;
        gemMesh.receiveShadow = !isSoftwareGl;
        group.add(gemMesh);

        const capTop = new THREE.Mesh(ferruleGeo, roseGoldMat);
        capTop.rotation.x = Math.PI * 0.5;
        capTop.position.y = BEAD_RADIUS * 0.88;
        group.add(capTop);

        const capBot = new THREE.Mesh(ferruleGeo, roseGoldMat);
        capBot.rotation.x = Math.PI * 0.5;
        capBot.position.y = -BEAD_RADIUS * 0.88;
        group.add(capBot);

        const haloMesh = new THREE.Mesh(activeHaloGeo, activeHaloMat);
        haloMesh.position.z = -0.02;
        haloMesh.visible = false;
        group.add(haloMesh);

        const shadowSprite = new THREE.Mesh(softShadowGeo, softShadowMat);
        shadowSprite.position.z = -0.31;
        tasbihRoot.add(shadowSprite);
        tasbihRoot.add(group);

        beadSlots.push({
          group,
          gemMesh,
          shadowSprite,
          haloMesh,
          logicalId: -1,
          currentS: Math.PI - 0.1,
          targetS: Math.PI - 0.1,
          velS: 0,
          scale: 0,
          targetScale: 0,
          recoilOffset: 0,
          recoilVel: 0,
          assignedGem: null,
        });
      }

      // Dynamic Scene Interaction State
      let currentLeadLogicalId = -1;
      let currentLeftLandingS = -IMAM_BASE_OFFSET;
      let currentLeadStartS = 0.25;
      let activeDragSlot: BeadSlot | null = null;
      let isDragging = false;
      let activePointerId: number | null = null;
      let gestureCommittedCount = false;
      let prevPointerS = 0;
      let unwrappedDragS = 0;
      let angularVelocityS = 0;
      let lastMoveTs = 0;
      let tasselAngle = 0;
      let tasselVel = 0;
      let ringTiltX = 0;
      let ringTiltY = 0;
      let targetTiltX = 0;
      let targetTiltY = 0;

      const assignSlotMaterial = (slot: BeadSlot, logicalId: number) => {
        const gem = gemForLogicalId(logicalId);
        if (slot.assignedGem !== gem) {
          slot.assignedGem = gem;
          slot.gemMesh.material = gemMaterials[gem];
        }
      };

      const reconcileBeadTargets = (snapImmediate = false) => {
        const layout = computeRingLayout(
          countRef.current,
          targetRef.current,
          holdCompletedRef.current
        );
        const { windowTotal, leftCount, rightCount, baseLogicalIndex } = layout;

        // Expected logical IDs visible right now: [baseLogicalIndex .. baseLogicalIndex + windowTotal - 1]
        const desiredList: Array<{
          logicalId: number;
          targetS: number;
          isLead: boolean;
        }> = [];

        for (let i = 0; i < leftCount; i++) {
          desiredList.push({
            logicalId: baseLogicalIndex + i,
            targetS: -IMAM_BASE_OFFSET + i * BEAD_SPACING,
            isLead: false,
          });
        }

        // Right stack: top-most is lead bead (baseLogicalIndex + leftCount), bottom-most is closest to Imam
        for (let k = 0; k < rightCount; k++) {
          const jFromBottom = rightCount - 1 - k;
          const logicalId = baseLogicalIndex + leftCount + k;
          const targetS = IMAM_BASE_OFFSET - jFromBottom * BEAD_SPACING;
          desiredList.push({
            logicalId,
            targetS,
            isLead: k === 0,
          });
        }

        currentLeadLogicalId = rightCount > 0 ? baseLogicalIndex + leftCount : -1;
        currentLeftLandingS = -IMAM_BASE_OFFSET + leftCount * BEAD_SPACING;
        currentLeadStartS =
          rightCount > 0
            ? IMAM_BASE_OFFSET - (rightCount - 1) * BEAD_SPACING
            : currentLeftLandingS;

        const desiredIds = new Set(desiredList.map((d) => d.logicalId));
        const usedSlots = new Set<BeadSlot>();

        // 1. Keep already-matching slots bound to their exact logicalId (so dragged beads stay seamless!)
        for (const item of desiredList) {
          const existing = beadSlots.find((s) => s.logicalId === item.logicalId && s.targetScale > 0);
          if (existing) {
            usedSlots.add(existing);
            assignSlotMaterial(existing, item.logicalId);
            if (existing !== activeDragSlot) {
              existing.targetS = item.targetS;
              existing.targetScale = 1;
            }
            existing.haloMesh.visible = item.isLead;
            if (snapImmediate) {
              existing.currentS = item.targetS;
              existing.velS = 0;
              existing.scale = 1;
              existing.recoilOffset = 0;
              existing.recoilVel = 0;
            }
          }
        }

        // 2. Retire any slots whose logicalId scrolled past Imam
        for (const slot of beadSlots) {
          if (!usedSlots.has(slot)) {
            if (slot === activeDragSlot) {
              activeDragSlot = null;
              isDragging = false;
            }
            if (slot.logicalId !== -1 && !desiredIds.has(slot.logicalId)) {
              // Tuck smoothly behind the Imam bead on whichever side it came from
              slot.targetS = slot.currentS < 0 ? -Math.PI : Math.PI;
              slot.targetScale = 0;
              slot.haloMesh.visible = false;
            }
            if (snapImmediate) {
              slot.logicalId = -1;
              slot.scale = 0;
              slot.targetScale = 0;
              slot.haloMesh.visible = false;
            }
          }
        }

        // 3. Allocate remaining desired logicalIds to free slots
        for (const item of desiredList) {
          if (beadSlots.some((s) => s.logicalId === item.logicalId && s.targetScale > 0)) {
            continue;
          }
          const freeSlot =
            beadSlots.find((s) => !usedSlots.has(s) && s.scale < 0.08) ||
            beadSlots.find((s) => !usedSlots.has(s));
          if (!freeSlot) continue;

          usedSlots.add(freeSlot);
          freeSlot.logicalId = item.logicalId;
          assignSlotMaterial(freeSlot, item.logicalId);
          freeSlot.haloMesh.visible = item.isLead;

          if (snapImmediate) {
            freeSlot.currentS = item.targetS;
            freeSlot.velS = 0;
            freeSlot.scale = 1;
            freeSlot.targetScale = 1;
            freeSlot.recoilOffset = 0;
            freeSlot.recoilVel = 0;
          } else {
            // Smoothly enter from behind the Imam bead on the appropriate side
            const enterFromRight = item.targetS >= 0;
            freeSlot.currentS = enterFromRight ? Math.PI - 0.04 : -Math.PI + 0.04;
            freeSlot.velS = 0;
            freeSlot.scale = 0.08;
            freeSlot.targetScale = 1;
            freeSlot.targetS = item.targetS;
          }
        }
      };

      syncSceneTargetsRef.current = reconcileBeadTargets;
      reconcileBeadTargets(true);

      const updateLeadCollisionFeedback = (landedSlot: BeadSlot) => {
        if (!reducedMotionRef.current) {
          // Physical rebound bounce on the arrived bead + domino compression down the left stack
          landedSlot.recoilOffset = 0.032;
          landedSlot.recoilVel = 1.4;
          for (const s of beadSlots) {
            if (s !== landedSlot && s.targetScale > 0 && s.targetS < 0) {
              const distIdx = Math.max(
                0,
                Math.round((currentLeftLandingS - s.targetS) / BEAD_SPACING)
              );
              const pulse = -0.028 * Math.pow(0.68, distIdx);
              s.recoilVel += pulse * 24;
            }
          }
          tasselVel += 0.55;
        }
      };

      const commitActiveDragCollision = (slot: BeadSlot) => {
        if (gestureCommittedCount) return;
        gestureCommittedCount = true;
        slot.currentS = currentLeftLandingS;
        slot.targetS = currentLeftLandingS;
        slot.velS = 0;
        slot.haloMesh.visible = false;
        activeDragSlot = null;
        isDragging = false;
        setDragVisualCue(false);
        updateLeadCollisionFeedback(slot);
        onCommitBeadRef.current();
      };

      const projectClientToRingPlane = (clientX: number, clientY: number) => {
        const rect = canvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return null;
        _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        _raycaster.setFromCamera(_pointerNdc, camera);
        const hit = _raycaster.ray.intersectPlane(_ringPlane, _hitPoint);
        if (!hit) return null;
        const r = Math.hypot(hit.x, hit.y);
        const angleS = Math.atan2(hit.x, hit.y); // 0 = top, +PI/2 = right, -PI/2 = left, ±PI = bottom
        return { x: hit.x, y: hit.y, r, angleS };
      };

      const onPointerDown = (e: PointerEvent) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        primeTasbihAudio();

        const projected = projectClientToRingPlane(e.clientX, e.clientY);
        if (!projected) return;

        // Find the lead bead on the right stack
        const leadSlot = beadSlots.find(
          (s) => s.logicalId === currentLeadLogicalId && s.targetScale > 0
        );
        if (!leadSlot) return;

        // Generous ergonomic touch area: touch the lead bead OR anywhere along the right bead queue
        const leadX = RING_RADIUS * Math.sin(leadSlot.currentS);
        const leadY = RING_RADIUS * Math.cos(leadSlot.currentS);
        const distToLead = Math.hypot(projected.x - leadX, projected.y - leadY);
        const onRightQueue =
          Math.abs(projected.r - RING_RADIUS) < 0.72 &&
          projected.angleS >= leadSlot.currentS - 0.45 &&
          projected.angleS <= IMAM_BASE_OFFSET + 0.35;

        if (distToLead > 0.82 && !onRightQueue) {
          // Subtle tactile tilt when user touches elsewhere on the canvas
          targetTiltY = THREE.MathUtils.clamp(projected.x * 0.03, -0.08, 0.08);
          targetTiltX = THREE.MathUtils.clamp(-projected.y * 0.03, -0.08, 0.08);
          return;
        }

        e.preventDefault();
        activePointerId = e.pointerId;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }

        activeDragSlot = leadSlot;
        isDragging = true;
        gestureCommittedCount = false;
        prevPointerS = projected.angleS;
        unwrappedDragS = leadSlot.currentS;
        angularVelocityS = 0;
        lastMoveTs = performance.now();
        setDragVisualCue(true);
      };

      const onPointerMove = (e: PointerEvent) => {
        const projected = projectClientToRingPlane(e.clientX, e.clientY);
        if (!projected) return;

        if (!isDragging || !activeDragSlot || activePointerId !== e.pointerId) {
          if (e.pointerType === 'mouse') {
            targetTiltY = THREE.MathUtils.clamp(projected.x * 0.025, -0.07, 0.07);
            targetTiltX = THREE.MathUtils.clamp(-projected.y * 0.025, -0.07, 0.07);
          }
          return;
        }

        e.preventDefault();
        // Avoid atan2 singularity if pointer passes directly over center (0,0)
        if (projected.r < 0.3) return;

        let delta = projected.angleS - prevPointerS;
        if (delta > Math.PI) delta -= Math.PI * 2;
        if (delta < -Math.PI) delta += Math.PI * 2;
        prevPointerS = projected.angleS;

        const now = performance.now();
        const dt = Math.max(0.004, (now - lastMoveTs) / 1000);
        lastMoveTs = now;

        const nextUnwrapped = THREE.MathUtils.clamp(
          unwrappedDragS + delta,
          currentLeftLandingS,
          currentLeadStartS + 0.08
        );
        const instantVel = (nextUnwrapped - unwrappedDragS) / dt;
        angularVelocityS = THREE.MathUtils.lerp(angularVelocityS, instantVel, 0.45);
        unwrappedDragS = nextUnwrapped;

        activeDragSlot.currentS = unwrappedDragS;
        activeDragSlot.targetS = unwrappedDragS;

        // Subtle 3D tilt following finger across the loop
        targetTiltY = THREE.MathUtils.clamp(Math.sin(unwrappedDragS) * 0.07, -0.08, 0.08);
        targetTiltX = THREE.MathUtils.clamp(-Math.cos(unwrappedDragS) * 0.06, -0.07, 0.07);

        // Collision Detection: Trigger EXACTLY ONCE when bead touches the counted stack / Imam!
        if (!gestureCommittedCount && unwrappedDragS <= currentLeftLandingS + 0.045) {
          commitActiveDragCollision(activeDragSlot);
        }
      };

      const finishDragGesture = (e: PointerEvent) => {
        targetTiltX = 0;
        targetTiltY = 0;
        if (!isDragging || activePointerId !== e.pointerId) return;

        try {
          if (canvas.hasPointerCapture(e.pointerId)) {
            canvas.releasePointerCapture(e.pointerId);
          }
        } catch {
          // ignore
        }

        const slot = activeDragSlot;
        activePointerId = null;
        isDragging = false;
        setDragVisualCue(false);

        if (!slot) return;

        if (gestureCommittedCount) {
          activeDragSlot = null;
          return;
        }

        // Check if user dragged across past the midpoint OR flicked strongly toward left stack
        const totalArc = Math.max(0.4, currentLeadStartS - currentLeftLandingS);
        const traveled = currentLeadStartS - slot.currentS;
        const progress = traveled / totalArc;
        const flickedAcross =
          angularVelocityS < -2.4 && traveled > 0.25 && slot.currentS < currentLeadStartS - 0.2;

        if (progress >= 0.56 || flickedAcross) {
          // Let bead glide smoothly into collision and increment once on impact!
          slot.targetS = currentLeftLandingS;
          slot.velS = Math.min(angularVelocityS, -3.5);
          // activeDragSlot stays set briefly until arrival triggers commitActiveDragCollision
        } else {
          // Not dragged far enough -> spring smoothly back to waiting right stack (no count!)
          slot.targetS = currentLeadStartS;
          activeDragSlot = null;
        }
      };

      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', finishDragGesture);
      canvas.addEventListener('pointercancel', finishDragGesture);

      resizeObserver = new ResizeObserver((entries) => {
        if (disposed || !renderer) return;
        const rect = entries[0]?.contentRect;
        if (!rect || rect.width < 10 || rect.height < 10) return;
        fitCameraToViewport(rect.width, rect.height);
        renderer.setSize(rect.width, rect.height);
      });
      resizeObserver.observe(container);

      // Animation Loop with Software-WebGL Pacing
      let prevTime = performance.now();
      let idleBreathTime = 0;

      const afterDraw = (cb: () => void) => {
        const glCtx = renderer!.getContext() as WebGL2RenderingContext;
        if (typeof glCtx.fenceSync === 'function') {
          const sync = glCtx.fenceSync(glCtx.SYNC_GPU_COMMANDS_COMPLETE, 0);
          glCtx.flush();
          const poll = () => {
            if (disposed) return;
            const status = sync ? glCtx.getSyncParameter(sync, glCtx.SYNC_STATUS) : glCtx.SIGNALED;
            if (status === glCtx.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) glCtx.deleteSync(sync);
              frameId = window.setTimeout(cb, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          frameId = window.setTimeout(cb, 80);
        }
      };

      const tick = () => {
        if (disposed || !renderer || !loopRunning) return;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.004, (now - prevTime) / 1000));
        prevTime = now;
        idleBreathTime += dt;

        const reduced = reducedMotionRef.current;

        // Smoothly damp tasbih orientation tilt
        ringTiltX = THREE.MathUtils.damp(ringTiltX, reduced ? 0 : targetTiltX, 9, dt);
        ringTiltY = THREE.MathUtils.damp(ringTiltY, reduced ? 0 : targetTiltY, 9, dt);
        tasbihRoot.rotation.x = ringTiltX;
        tasbihRoot.rotation.y = ringTiltY;

        // Tassel damped pendulum physics
        if (reduced) {
          tasselAngle = 0;
          tasselVel = 0;
        } else {
          const gentleSway = Math.sin(idleBreathTime * 1.3) * 0.012;
          const springForce = -28 * (tasselAngle - gentleSway) - 4.8 * tasselVel;
          tasselVel += springForce * dt;
          tasselAngle += tasselVel * dt;
        }
        tasselSwingGroup.rotation.z = tasselAngle;

        // Update all bead slot transforms
        for (const slot of beadSlots) {
          if (slot.scale < 0.005 && slot.targetScale === 0) {
            slot.group.visible = false;
            slot.shadowSprite.visible = false;
            continue;
          }
          slot.group.visible = true;
          slot.shadowSprite.visible = true;

          // Smooth scale fade
          slot.scale = THREE.MathUtils.damp(slot.scale, slot.targetScale, reduced ? 24 : 14, dt);
          slot.group.scale.setScalar(Math.max(0.001, slot.scale));
          slot.shadowSprite.scale.setScalar(Math.max(0.001, slot.scale));

          // Rebound spring physics
          if (reduced) {
            slot.recoilOffset = 0;
            slot.recoilVel = 0;
          } else {
            const recoilForce = -190 * slot.recoilOffset - 17 * slot.recoilVel;
            slot.recoilVel += recoilForce * dt;
            slot.recoilOffset += slot.recoilVel * dt;
          }

          if (slot === activeDragSlot && !isDragging && !gestureCommittedCount) {
            // Release momentum glide toward landing
            slot.currentS = THREE.MathUtils.damp(
              slot.currentS,
              currentLeftLandingS,
              reduced ? 28 : 13,
              dt
            );
            if (slot.currentS <= currentLeftLandingS + 0.055) {
              commitActiveDragCollision(slot);
            }
          } else if (slot !== activeDragSlot) {
            slot.currentS = THREE.MathUtils.damp(
              slot.currentS,
              slot.targetS,
              reduced ? 28 : 14,
              dt
            );
          }

          const renderS = slot.currentS + slot.recoilOffset;
          const bx = RING_RADIUS * Math.sin(renderS);
          const by = RING_RADIUS * Math.cos(renderS);
          slot.group.position.set(bx, by, 0);
          // Align bead pole axis tangent to the circular thread
          slot.group.rotation.z = -renderS - Math.PI * 0.5;

          // Subtle breathing pulse on active lead halo
          if (slot.haloMesh.visible && !reduced) {
            const pulse = 1 + Math.sin(idleBreathTime * 3.1) * 0.06;
            slot.haloMesh.scale.setScalar(pulse);
            slot.haloMesh.rotation.z = -slot.group.rotation.z;
          }

          // Contact shadow offset directly behind bead along key-light direction
          slot.shadowSprite.position.set(bx - 0.06, by - 0.09, -0.31);
        }

        renderer.render(scene, camera);

        if (!firstFrameReported) {
          firstFrameReported = true;
          setInitState('ready');
        }

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = window.requestAnimationFrame(tick);
        }
      };

      const setLoopActive = (active: boolean) => {
        if (disposed || !renderer) return;
        const shouldRun = active && !document.hidden;
        if (shouldRun === loopRunning) return;
        loopRunning = shouldRun;
        if (shouldRun) {
          const w = Math.max(container.clientWidth, 0);
          const h = Math.max(container.clientHeight, 0);
          if (w >= 10 && h >= 10) {
            fitCameraToViewport(w, h);
            renderer.setSize(w, h);
          }
          prevTime = performance.now();
          tick();
        } else {
          window.cancelAnimationFrame(frameId);
          window.clearTimeout(frameId);
        }
      };

      setLoopActiveRef.current = setLoopActive;
      setLoopActive(isActiveRef.current);
      if (!isActiveRef.current && !firstFrameReported) {
        firstFrameReported = true;
        setInitState('ready');
      }
      } catch (err) {
        if (!disposed) {
          const message =
            err instanceof Error && err.message
              ? err.message
              : 'Unable to initialize the 3D scene on this device.';
          setInitErrorMsg(message);
          setInitState('error');
        }
      }
    });

    return () => {
      disposed = true;
      loopRunning = false;
      window.cancelAnimationFrame(initRafId);
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      resizeObserver?.disconnect();
      syncSceneTargetsRef.current = () => {};
      setLoopActiveRef.current = () => {};
      disposableGeometries.forEach((g) => g.dispose());
      disposableMaterials.forEach((m) => m.dispose());
      disposableTextures.forEach((tx) => tx.dispose());
      envRenderTarget?.dispose();
      if (renderer) {
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
        renderer.dispose();
      }
      if (container) {
        container.innerHTML = '';
      }
    };
  }, [fallbackMode, initAttempt]);

  // Interactive 2D SVG Fallback state (used ONLY if WebGL is unavailable or context is lost)
  const fallbackLayout = useMemo(
    () => computeRingLayout(activeItem.count, activeItem.target, holdCompletedRing),
    [activeItem.count, activeItem.target, holdCompletedRing]
  );
  const [svgDragS, setSvgDragS] = useState<number | null>(null);
  const svgDragRef = useRef<{
    active: boolean;
    committed: boolean;
    prevS: number;
    unwrappedS: number;
    leadStartS: number;
    landingS: number;
  }>({
    active: false,
    committed: false,
    prevS: 0,
    unwrappedS: 0,
    leadStartS: 0.25,
    landingS: -IMAM_BASE_OFFSET,
  });

  const handleSvgPointerDown = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (fallbackLayout.rightCount === 0) return;
      primeTasbihAudio();
      const svg = e.currentTarget;
      const rect = svg.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = -(e.clientY - cy); // +Y up
      const angleS = Math.atan2(dx, dy);

      const leadStartS = IMAM_BASE_OFFSET - (fallbackLayout.rightCount - 1) * BEAD_SPACING;
      const landingS = -IMAM_BASE_OFFSET + fallbackLayout.leftCount * BEAD_SPACING;

      e.preventDefault();
      svg.setPointerCapture(e.pointerId);
      svgDragRef.current = {
        active: true,
        committed: false,
        prevS: angleS,
        unwrappedS: leadStartS,
        leadStartS,
        landingS,
      };
      setSvgDragS(leadStartS);
    },
    [fallbackLayout]
  );

  const handleSvgPointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!svgDragRef.current.active || svgDragRef.current.committed) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = -(e.clientY - (rect.top + rect.height / 2));
      if (Math.hypot(dx, dy) < 12) return;

      const angleS = Math.atan2(dx, dy);
      let delta = angleS - svgDragRef.current.prevS;
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;
      svgDragRef.current.prevS = angleS;

      const nextS = Math.max(
        svgDragRef.current.landingS,
        Math.min(svgDragRef.current.leadStartS + 0.08, svgDragRef.current.unwrappedS + delta)
      );
      svgDragRef.current.unwrappedS = nextS;
      setSvgDragS(nextS);

      if (nextS <= svgDragRef.current.landingS + 0.05) {
        svgDragRef.current.committed = true;
        svgDragRef.current.active = false;
        setSvgDragS(null);
        onCommitBeadCount();
      }
    },
    [onCommitBeadCount]
  );

  const handleSvgPointerUp = useCallback(() => {
    if (!svgDragRef.current.active) return;
    const { unwrappedS, leadStartS, landingS, committed } = svgDragRef.current;
    svgDragRef.current.active = false;
    setSvgDragS(null);
    if (!committed) {
      const progress = (leadStartS - unwrappedS) / Math.max(0.4, leadStartS - landingS);
      if (progress >= 0.56) {
        svgDragRef.current.committed = true;
        onCommitBeadCount();
      }
    }
  }, [onCommitBeadCount]);

  const handleApplyCustomTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Math.max(1, Math.min(10000, Math.floor(Number(customTargetDraft) || 33)));
    onTargetChange(parsed);
    setShowCustomTargetInput(false);
  };

  const progressRatio = Math.min(1, activeItem.count / Math.max(1, activeItem.target));
  const isTargetReached = cycleJustCompleted || activeItem.count >= activeItem.target;

  return (
    <div className="space-y-4">
      {/* Main Luminous 3D Tasbih Stage (No Black Void, Rich Islamic Colors & Subtle Geometric Lattice) */}
      <div className="relative overflow-hidden rounded-[32px] border border-teal-300/55 dark:border-cyan-300/25 bg-gradient-to-br from-[#F9FCFF] via-[#E6F6F3] to-[#EFE8FC] dark:from-[#0E2F54] dark:via-[#0E4F61] dark:to-[#2D2260] shadow-[0_24px_60px_-24px_rgba(14,116,144,0.38)] dark:shadow-[0_28px_68px_-22px_rgba(8,24,52,0.85)]">
        {/* Soft Radiant Illumination Glow behind the Tasbih */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_54%,rgba(251,191,36,0.18),rgba(20,184,166,0.12)_42%,rgba(139,92,246,0.08)_68%,transparent_88%)] dark:bg-[radial-gradient(circle_at_50%_54%,rgba(251,191,36,0.14),rgba(45,212,191,0.14)_40%,rgba(167,139,250,0.12)_66%,transparent_90%)]"
        />

        {/* Subtle Islamic 8-Point Geometric Star Lattice SVG */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.075] dark:opacity-[0.11] text-teal-800 dark:text-amber-200"
        >
          <defs>
            <pattern id="qalbTasbih3dPattern" width="72" height="72" patternUnits="userSpaceOnUse">
              <path
                d="M36 4 L44 28 L68 36 L44 44 L36 68 L28 44 L4 36 L28 28 Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.9"
              />
              <rect
                x="15"
                y="15"
                width="42"
                height="42"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.7"
                transform="rotate(45 36 36)"
              />
              <circle cx="36" cy="36" r="7" fill="none" stroke="currentColor" strokeWidth="0.7" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#qalbTasbih3dPattern)" />
        </svg>

        {/* Top Dhikr Display Header (Clean Typography, Reference-Inspired Hierarchy) */}
        <div className="relative z-10 px-5 pt-5 pb-1 text-center sm:px-8 sm:pt-6">
          <p
            dir="rtl"
            className="font-arabic text-[26px] sm:text-[34px] font-bold leading-[1.7] text-[#0B2240] dark:text-[#FAF7F0] drop-shadow-sm"
          >
            {activeItem.arabic}
          </p>
          <p className="mt-0.5 text-sm sm:text-base font-semibold tracking-tight text-teal-800 dark:text-amber-200">
            {activeItem.label}
          </p>
          <p className="mt-0.5 text-xs sm:text-[13px] text-[#405D7C] dark:text-[#C4DCF2] max-w-md mx-auto">
            {lang === 'bn' && activeItem.bengali ? activeItem.bengali : activeItem.meaning}
          </p>
        </div>

        {/* Interactive 3D Bead Canvas Stage */}
        <div className="relative mx-auto w-full max-w-[540px] h-[340px] sm:h-[400px]">
          {fallbackMode === 'none' ? (
            <>
              <div
                ref={containerRef}
                className="h-full w-full touch-none select-none cursor-grab active:cursor-grabbing"
                style={{ touchAction: 'none' }}
              />
              {initState === 'initializing' && (
                <div
                  aria-live="polite"
                  className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center"
                >
                  <div className="inline-flex items-center gap-2 rounded-full border border-teal-300/60 dark:border-cyan-300/25 bg-white/95 dark:bg-[#0D2847]/95 px-3.5 py-1.5 shadow-sm">
                    <span className="h-3.5 w-3.5 rounded-full border-2 border-teal-500 border-t-transparent animate-spin" />
                    <span className="text-xs font-semibold text-teal-800 dark:text-amber-200">
                      Loading 3D Tasbih…
                    </span>
                  </div>
                </div>
              )}
              {initState === 'error' && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 px-6 text-center bg-gradient-to-br from-[#F9FCFF]/95 via-[#E6F6F3]/95 to-[#EFE8FC]/95 dark:from-[#0E2F54]/95 dark:via-[#0E4F61]/95 dark:to-[#2D2260]/95">
                  <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                    Unable to start 3D Tasbih
                  </p>
                  {initErrorMsg && (
                    <p className="max-w-xs text-xs text-[#496584] dark:text-[#B4CEE6]">
                      {initErrorMsg}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setInitAttempt((a) => a + 1)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 px-4 py-2 text-xs font-semibold text-white shadow-sm cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Retry
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFallbackMode('unavailable');
                        setInitState('ready');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300/70 dark:border-white/20 bg-white dark:bg-[#13325A] px-3.5 py-2 text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] cursor-pointer"
                    >
                      Use 2D View
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Resilient Interactive 2D Circular Fallback when WebGL is unavailable/lost */
            <svg
              viewBox="0 0 360 380"
              onPointerDown={handleSvgPointerDown}
              onPointerMove={handleSvgPointerMove}
              onPointerUp={handleSvgPointerUp}
              onPointerCancel={handleSvgPointerUp}
              className="h-full w-full touch-none select-none cursor-grab active:cursor-grabbing"
              style={{ touchAction: 'none' }}
              role="img"
              aria-label="Interactive circular Tasbih beads"
            >
              <defs>
                <radialGradient id="gemEmerald" cx="35%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#6EE7B7" />
                  <stop offset="45%" stopColor="#059669" />
                  <stop offset="100%" stopColor="#064E3B" />
                </radialGradient>
                <radialGradient id="gemTurquoise" cx="35%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#99F6E4" />
                  <stop offset="45%" stopColor="#14B8A6" />
                  <stop offset="100%" stopColor="#0E7490" />
                </radialGradient>
                <radialGradient id="gemSapphire" cx="35%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#93C5FD" />
                  <stop offset="45%" stopColor="#2563EB" />
                  <stop offset="100%" stopColor="#1E3A8A" />
                </radialGradient>
                <radialGradient id="gemViolet" cx="35%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#DDD6FE" />
                  <stop offset="45%" stopColor="#7C3AED" />
                  <stop offset="100%" stopColor="#4C1D95" />
                </radialGradient>
                <radialGradient id="gemPearl" cx="35%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="65%" stopColor="#F5EFEA" />
                  <stop offset="100%" stopColor="#D6CDC4" />
                </radialGradient>
                <linearGradient id="imamGold" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FDE68A" />
                  <stop offset="50%" stopColor="#D99B26" />
                  <stop offset="100%" stopColor="#B45309" />
                </linearGradient>
              </defs>

              {/* Circular Gold Thread */}
              <circle
                cx="180"
                cy="168"
                r="128"
                fill="none"
                stroke="#D9A441"
                strokeWidth="2.5"
              />

              {/* Imam Bead & Tassel */}
              <g transform="translate(180, 296)">
                <ellipse cx="0" cy="0" rx="11" ry="15" fill="url(#imamGold)" />
                <circle cx="0" cy="-2" r="3.5" fill="#14B8A6" />
                <line x1="-4" y1="15" x2="-7" y2="46" stroke="#D9A441" strokeWidth="2.2" />
                <line x1="0" y1="15" x2="0" y2="48" stroke="#0F766E" strokeWidth="2.2" />
                <line x1="4" y1="15" x2="7" y2="46" stroke="#D9A441" strokeWidth="2.2" />
              </g>

              {/* Left Counted Beads */}
              {Array.from({ length: fallbackLayout.leftCount }).map((_, idx) => {
                const s = -IMAM_BASE_OFFSET + idx * BEAD_SPACING;
                const bx = 180 + 128 * Math.sin(s);
                const by = 168 - 128 * Math.cos(s);
                const gem = gemForLogicalId(fallbackLayout.baseLogicalIndex + idx);
                const fillId =
                  gem === 'emerald'
                    ? 'url(#gemEmerald)'
                    : gem === 'turquoise'
                      ? 'url(#gemTurquoise)'
                      : gem === 'sapphire'
                        ? 'url(#gemSapphire)'
                        : gem === 'violet'
                          ? 'url(#gemViolet)'
                          : 'url(#gemPearl)';
                return (
                  <circle
                    key={`l-${idx}`}
                    cx={bx}
                    cy={by}
                    r="16.5"
                    fill={fillId}
                    stroke="#E09F87"
                    strokeWidth="1.2"
                  />
                );
              })}

              {/* Right Uncounted Beads */}
              {Array.from({ length: fallbackLayout.rightCount }).map((_, k) => {
                const isLead = k === 0;
                const jFromBottom = fallbackLayout.rightCount - 1 - k;
                const s =
                  isLead && svgDragS !== null
                    ? svgDragS
                    : IMAM_BASE_OFFSET - jFromBottom * BEAD_SPACING;
                const bx = 180 + 128 * Math.sin(s);
                const by = 168 - 128 * Math.cos(s);
                const gem = gemForLogicalId(
                  fallbackLayout.baseLogicalIndex + fallbackLayout.leftCount + k
                );
                const fillId =
                  gem === 'emerald'
                    ? 'url(#gemEmerald)'
                    : gem === 'turquoise'
                      ? 'url(#gemTurquoise)'
                      : gem === 'sapphire'
                        ? 'url(#gemSapphire)'
                        : gem === 'violet'
                          ? 'url(#gemViolet)'
                          : 'url(#gemPearl)';
                return (
                  <g key={`r-${k}`}>
                    {isLead && (
                      <circle
                        cx={bx}
                        cy={by}
                        r="21"
                        fill="none"
                        stroke="#FBBF24"
                        strokeWidth="1.5"
                        opacity="0.7"
                      />
                    )}
                    <circle
                      cx={bx}
                      cy={by}
                      r="16.5"
                      fill={fillId}
                      stroke="#E09F87"
                      strokeWidth="1.2"
                    />
                  </g>
                );
              })}
            </svg>
          )}

          {/* Semantic Centered Counter Overlay Inside the Circular Tasbih (pointer-events-none so dragging never blocks) */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center -translate-y-2.5 sm:-translate-y-3 select-none">
            <span className="font-mono-num text-[58px] sm:text-[72px] font-light leading-none tracking-tight text-[#0A2240] dark:text-[#FAF7F0] drop-shadow-[0_2px_10px_rgba(255,255,255,0.45)] dark:drop-shadow-[0_2px_14px_rgba(14,116,144,0.45)]">
              {activeItem.count}
            </span>

            <span className="font-mono-num mt-1.5 text-sm sm:text-base font-semibold text-teal-800 dark:text-amber-200">
              {activeItem.count} {t.tasbih.ofWord} {activeItem.target}
            </span>

            {/* Minimal Progress Hairline */}
            <div className="mt-2.5 h-1 w-20 overflow-hidden rounded-full bg-[#0B2240]/10 dark:bg-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 transition-[width] duration-200"
                style={{ width: `${Math.round(progressRatio * 100)}%` }}
              />
            </div>

            {isTargetReached ? (
              <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{t.tasbih.cycleComplete}</span>
              </span>
            ) : (
              <span
                className={`mt-2 text-[11px] font-medium transition-opacity duration-200 ${
                  dragVisualCue
                    ? 'text-amber-700 dark:text-amber-300 opacity-100'
                    : 'text-[#4B6886] dark:text-[#B4CEE6] opacity-85'
                }`}
              >
                {t.tasbih.dragHint}
              </span>
            )}
          </div>
        </div>

        {/* Minimal Integrated Bottom Control Strip (Zero Backdrop Blur Over Canvas) */}
        <div className="relative z-10 border-t border-teal-900/10 dark:border-white/12 bg-white/80 dark:bg-[#0D2847]/85 px-4 py-3.5 sm:px-6 space-y-3">
          {/* Target Selector + Sound & Vibration Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-semibold text-[#476482] dark:text-[#B6CFE8] mr-1">
                {t.tasbih.targetLabel}
              </span>
              {(targetPresets && targetPresets.length > 0 ? targetPresets : TARGET_QUICK_PRESETS).map((val) => {
                const isActive = activeItem.target === val && !showCustomTargetInput;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setShowCustomTargetInput(false);
                      onTargetChange(val);
                    }}
                    className={`min-h-[36px] min-w-[44px] px-2.5 rounded-xl font-mono-num text-xs font-bold transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 text-white shadow-sm'
                        : 'bg-[#0B2240]/6 dark:bg-white/10 text-[#0B2240] dark:text-[#EFF6FF] hover:bg-teal-500/15'
                    }`}
                  >
                    {val}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setShowCustomTargetInput((v) => !v)}
                aria-label="Custom target"
                title="Custom target"
                className={`min-h-[36px] px-2.5 inline-flex items-center gap-1 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  showCustomTargetInput ||
                  !(targetPresets && targetPresets.length > 0 ? targetPresets : [...TARGET_QUICK_PRESETS]).includes(
                    activeItem.target
                  )
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'bg-[#0B2240]/6 dark:bg-white/10 text-[#0B2240] dark:text-[#EFF6FF] hover:bg-violet-500/15'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {!(targetPresets && targetPresets.length > 0 ? targetPresets : [...TARGET_QUICK_PRESETS]).includes(
                  activeItem.target
                ) ? (
                  <span className="font-mono-num">{activeItem.target}</span>
                ) : (
                  <span>Custom</span>
                )}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleSound}
                aria-label={soundEnabled ? t.tasbih.soundOn : t.tasbih.soundOff}
                title={soundEnabled ? t.tasbih.soundOn : t.tasbih.soundOff}
                className={`min-h-[40px] min-w-[44px] px-2.5 inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  soundEnabled
                    ? 'bg-teal-500/15 border-teal-500/35 text-teal-800 dark:text-teal-200'
                    : 'bg-[#0B2240]/5 dark:bg-white/8 border-transparent text-[#5E7894] dark:text-[#98B4D4]'
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="h-4 w-4 shrink-0" />
                ) : (
                  <VolumeX className="h-4 w-4 shrink-0" />
                )}
              </button>

              <button
                type="button"
                onClick={onToggleVibration}
                aria-label={vibrationEnabled ? t.tasbih.hapticsOn : t.tasbih.hapticsOff}
                title={vibrationEnabled ? t.tasbih.hapticsOn : t.tasbih.hapticsOff}
                className={`min-h-[40px] min-w-[44px] px-2.5 inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  vibrationEnabled
                    ? 'bg-violet-500/15 border-violet-500/35 text-violet-800 dark:text-violet-200'
                    : 'bg-[#0B2240]/5 dark:bg-white/8 border-transparent text-[#5E7894] dark:text-[#98B4D4]'
                }`}
              >
                <Vibrate className="h-4 w-4 shrink-0" />
              </button>
            </div>
          </div>

          {/* Inline Custom Target Editor */}
          {showCustomTargetInput && (
            <form
              onSubmit={handleApplyCustomTarget}
              className="flex items-center gap-2 rounded-xl border border-violet-300/60 dark:border-violet-400/25 bg-white/90 dark:bg-[#091A33] p-2"
            >
              <input
                type="number"
                min={1}
                max={10000}
                value={customTargetDraft}
                onChange={(e) => setCustomTargetDraft(e.target.value)}
                aria-label="Custom Tasbih target"
                className="flex-1 min-h-[38px] rounded-lg border border-sky-200/80 dark:border-sky-400/25 bg-sky-50/50 dark:bg-[#0D2342] px-3 text-sm font-mono-num text-[#0C1E38] dark:text-[#F0F7FF]"
              />
              <button
                type="submit"
                className="min-h-[38px] rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 px-3.5 text-xs font-semibold text-white cursor-pointer"
              >
                Apply
              </button>
            </form>
          )}

          {/* Reset Confirmation Banner OR Action Buttons */}
          {confirmResetOpen ? (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-400/50 bg-amber-50/95 dark:bg-amber-950/50 px-3.5 py-2.5">
              <span className="text-xs sm:text-sm font-semibold text-[#0C1E38] dark:text-amber-100">
                {t.tasbih.confirmResetPrompt}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="min-h-[38px] rounded-xl border border-slate-300 dark:border-white/20 bg-white dark:bg-white/10 px-3 text-xs font-semibold text-[#0C1E38] dark:text-white cursor-pointer"
                >
                  {t.tasbih.cancelBtn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmResetOpen(false);
                    onReset();
                  }}
                  className="min-h-[38px] rounded-xl bg-rose-600 hover:bg-rose-700 px-3.5 text-xs font-bold text-white cursor-pointer"
                >
                  {t.tasbih.confirmResetBtn}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-2xl border border-sky-200/85 dark:border-white/15 bg-white/90 dark:bg-[#13325A] px-2.5 py-2 text-xs sm:text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF] hover:border-teal-400 disabled:opacity-40 cursor-pointer transition-colors"
              >
                <Undo2 className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-300" />
                <span className="truncate">{t.tasbih.undo}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (activeItem.count > 0) {
                    setConfirmResetOpen(true);
                  } else {
                    onReset();
                  }
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-2xl border border-sky-200/85 dark:border-white/15 bg-white/90 dark:bg-[#13325A] px-2.5 py-2 text-xs sm:text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF] hover:border-amber-400 cursor-pointer transition-colors"
              >
                <RotateCcw className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                <span className="truncate">{t.tasbih.reset}</span>
              </button>

              <button
                type="button"
                onClick={onSaveSession}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 px-2.5 py-2 text-xs sm:text-sm font-bold text-white shadow-sm hover:brightness-105 cursor-pointer transition-all"
              >
                <Save className="h-4 w-4 shrink-0" />
                <span className="truncate">{saveConfirm ? 'Saved ✓' : t.tasbih.saveSession}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export const Tasbih3DView = React.memo(Tasbih3DViewInner);

export default Tasbih3DView;
