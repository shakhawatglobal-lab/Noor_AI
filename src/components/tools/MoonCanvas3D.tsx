import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface MoonCanvas3DHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
}

interface MoonCanvas3DProps {
  sunDirection: { x: number; y: number; z: number };
  phaseFraction: number;
  phaseName: string;
  className?: string;
}

const DEFAULT_CAMERA_Z = 3.45;
const MIN_CAMERA_DIST = 2.15;
const MAX_CAMERA_DIST = 6.2;

/** Deterministic PRNG for procedural lunar craters & surface maria */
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

/**
 * Generates paired procedural lunar albedo + height/bump textures on offscreen canvases.
 * Zero external network assets -> deterministic, instant, no 404 risk.
 */
function createProceduralMoonTextures(): {
  albedoCanvas: HTMLCanvasElement;
  bumpCanvas: HTMLCanvasElement;
} {
  const width = 1024;
  const height = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const aCtx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Base lunar regolith highlands
  aCtx.fillStyle = '#c4c0b8';
  aCtx.fillRect(0, 0, width, height);

  bCtx.fillStyle = '#828282';
  bCtx.fillRect(0, 0, width, height);

  const rand = mulberry32(14480914);

  // Subtle multi-scale regolith mottling
  for (let i = 0; i < 650; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const r = 8 + rand() * 38;
    const light = rand() > 0.5;
    const alpha = 0.03 + rand() * 0.05;

    aCtx.fillStyle = light
      ? `rgba(232, 229, 222, ${alpha})`
      : `rgba(110, 108, 104, ${alpha})`;
    aCtx.beginPath();
    aCtx.ellipse(x, y, r * 1.3, r, rand() * Math.PI, 0, Math.PI * 2);
    aCtx.fill();

    bCtx.fillStyle = light
      ? `rgba(170, 170, 170, ${alpha * 1.2})`
      : `rgba(92, 92, 92, ${alpha * 1.2})`;
    bCtx.beginPath();
    bCtx.ellipse(x, y, r * 1.3, r, 0, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Approximate near-side & far-side lunar maria basins (positioned near center/front face x~0.42..0.68)
  const mariaBasins: Array<[number, number, number, number, number]> = [
    [0.44, 0.38, 0.11, 0.14, 0.38], // Oceanus Procellarum
    [0.50, 0.34, 0.075, 0.08, 0.36], // Mare Imbrium
    [0.57, 0.37, 0.055, 0.06, 0.34], // Mare Serenitatis
    [0.60, 0.45, 0.06, 0.055, 0.35], // Mare Tranquillitatis
    [0.64, 0.51, 0.042, 0.045, 0.32], // Mare Fecunditatis
    [0.56, 0.53, 0.045, 0.04, 0.3], // Mare Nectaris
    [0.48, 0.56, 0.048, 0.042, 0.3], // Mare Nubium
    [0.41, 0.53, 0.036, 0.036, 0.28], // Mare Humorum
    [0.69, 0.43, 0.032, 0.035, 0.32], // Mare Crisium
    [0.18, 0.52, 0.055, 0.05, 0.24], // Mare Orientale / far side basin
  ];

  for (const [nx, ny, rx, ry, darkness] of mariaBasins) {
    const cx = nx * width;
    const cy = ny * height;
    const radX = rx * width;
    const radY = ry * height;

    const grad = aCtx.createRadialGradient(
      cx,
      cy,
      radX * 0.15,
      cx,
      cy,
      Math.max(radX, radY)
    );
    grad.addColorStop(0, `rgba(78, 80, 84, ${darkness})`);
    grad.addColorStop(0.65, `rgba(92, 94, 96, ${darkness * 0.72})`);
    grad.addColorStop(1, 'rgba(130, 128, 122, 0)');

    aCtx.save();
    aCtx.translate(cx, cy);
    aCtx.scale(1, radY / radX);
    aCtx.fillStyle = grad;
    aCtx.beginPath();
    aCtx.arc(0, 0, radX, 0, Math.PI * 2);
    aCtx.fill();
    aCtx.restore();

    // Basins sit slightly lower in bump elevation
    const bGrad = bCtx.createRadialGradient(cx, cy, radX * 0.1, cx, cy, radX);
    bGrad.addColorStop(0, 'rgba(72, 72, 72, 0.38)');
    bGrad.addColorStop(1, 'rgba(128, 128, 128, 0)');
    bCtx.save();
    bCtx.translate(cx, cy);
    bCtx.scale(1, radY / radX);
    bCtx.fillStyle = bGrad;
    bCtx.beginPath();
    bCtx.arc(0, 0, radX, 0, Math.PI * 2);
    bCtx.fill();
    bCtx.restore();
  }

  // Craters with raised bright rims & depressed dark floors (wrapped across horizontal seam)
  const drawCrater = (cx: number, cy: number, radius: number, rayed: boolean) => {
    const polarScale = 1 / Math.max(0.28, Math.sin((cy / height) * Math.PI));
    const rx = Math.min(radius * polarScale, width * 0.12);
    const ry = radius;

    if (rayed) {
      const rayGrad = aCtx.createRadialGradient(cx, cy, ry * 0.8, cx, cy, ry * 4.5);
      rayGrad.addColorStop(0, 'rgba(242, 240, 234, 0.24)');
      rayGrad.addColorStop(0.45, 'rgba(232, 229, 222, 0.08)');
      rayGrad.addColorStop(1, 'rgba(232, 229, 222, 0)');
      aCtx.fillStyle = rayGrad;
      aCtx.beginPath();
      aCtx.ellipse(cx, cy, rx * 4.2, ry * 4.2, 0, 0, Math.PI * 2);
      aCtx.fill();
    }

    // Albedo rim + bowl
    const craterGrad = aCtx.createRadialGradient(cx, cy, ry * 0.2, cx, cy, ry);
    craterGrad.addColorStop(0, 'rgba(104, 102, 99, 0.36)');
    craterGrad.addColorStop(0.76, 'rgba(135, 132, 128, 0.22)');
    craterGrad.addColorStop(0.92, 'rgba(228, 225, 218, 0.34)');
    craterGrad.addColorStop(1, 'rgba(180, 176, 168, 0)');

    aCtx.fillStyle = craterGrad;
    aCtx.beginPath();
    aCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    aCtx.fill();

    // Bump height rim (white) + bowl (dark)
    const bCrater = bCtx.createRadialGradient(cx, cy, ry * 0.15, cx, cy, ry);
    bCrater.addColorStop(0, 'rgba(42, 42, 42, 0.55)');
    bCrater.addColorStop(0.72, 'rgba(85, 85, 85, 0.38)');
    bCrater.addColorStop(0.9, 'rgba(232, 232, 232, 0.65)');
    bCrater.addColorStop(1, 'rgba(128, 128, 128, 0)');

    bCtx.fillStyle = bCrater;
    bCtx.beginPath();
    bCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    bCtx.fill();
  };

  // Prominent landmark craters (Tycho, Copernicus, Kepler, Aristarchus)
  drawCrater(0.49 * width, 0.72 * height, 11, true);
  drawCrater(0.44 * width, 0.46 * height, 9, true);
  drawCrater(0.39 * width, 0.47 * height, 6.5, true);
  drawCrater(0.37 * width, 0.38 * height, 6, true);

  for (let i = 0; i < 420; i++) {
    const cx = rand() * width;
    const cy = 22 + rand() * (height - 44);
    const radius = 1.6 + Math.pow(rand(), 2.4) * 14;
    const rayed = i < 10;
    drawCrater(cx, cy, radius, rayed);
    if (cx < radius * 2.5) drawCrater(cx + width, cy, radius, rayed);
    if (cx > width - radius * 2.5) drawCrater(cx - width, cy, radius, rayed);
  }

  return { albedoCanvas, bumpCanvas };
}

function canAttemptWebGL(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const testCanvas = document.createElement('canvas');
    const gl =
      testCanvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      testCanvas.getContext('webgl', { failIfMajorPerformanceCaveat: false });
    return Boolean(gl);
  } catch {
    return false;
  }
}

/**
 * Computes an accurate 2D SVG lit-region path for a spherical Moon disc
 * given phaseFraction in [0, 1).
 */
function build2DMoonLitPath(cx: number, cy: number, r: number, phaseFraction: number): string {
  const f = ((phaseFraction % 1) + 1) % 1;
  if (f < 0.015 || f > 0.985) {
    return ''; // New moon -> virtually unlit
  }
  if (f > 0.485 && f < 0.515) {
    // Full moon disc
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx} ${cy + r} A ${r} ${r} 0 1 1 ${cx} ${cy - r} Z`;
  }

  const phaseAngle = f * Math.PI * 2;
  const rx = Math.max(0.01, Math.abs(Math.cos(phaseAngle)) * r);
  const waxing = f < 0.5;

  if (waxing) {
    // Right outer limb from top to bottom (sweep = 1)
    // Inner terminator ellipse back from bottom to top:
    // Crescent (f < 0.25): bulges right -> sweep = 0
    // Gibbous (f > 0.25): bulges left -> sweep = 1
    const innerSweep = f < 0.25 ? 0 : 1;
    return `M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r} A ${rx} ${r} 0 0 ${innerSweep} ${cx} ${cy - r} Z`;
  }

  // Waning: Left outer limb from top to bottom (sweep = 0)
  // Gibbous (f < 0.75): inner bulges right -> sweep = 0
  // Crescent (f > 0.75): inner bulges left -> sweep = 1
  const innerSweep = f < 0.75 ? 0 : 1;
  return `M ${cx} ${cy - r} A ${r} ${r} 0 0 0 ${cx} ${cy + r} A ${rx} ${r} 0 0 ${innerSweep} ${cx} ${cy - r} Z`;
}

export const MoonCanvas3D = forwardRef<MoonCanvas3DHandle, MoonCanvas3DProps>(
  function MoonCanvas3D({ sunDirection, phaseFraction, phaseName, className = '' }, ref) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [fallbackMode, setFallbackMode] = useState<'none' | 'unavailable' | 'context_lost'>(() =>
      canAttemptWebGL() ? 'none' : 'unavailable'
    );
    const [fallbackZoom, setFallbackZoom] = useState(1);

    const targetSunRef = useRef(
      new THREE.Vector3(sunDirection.x, sunDirection.y, sunDirection.z).normalize()
    );
    const currentSunRef = useRef(
      new THREE.Vector3(sunDirection.x, sunDirection.y, sunDirection.z).normalize()
    );
    const controlsRef = useRef<OrbitControls | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const canvasElRef = useRef<HTMLCanvasElement | null>(null);
    const requestRenderRef = useRef<() => void>(() => {});
    const startTweenRef = useRef<() => void>(() => {});

    // Update target solar direction smoothly whenever selected day changes
    useEffect(() => {
      targetSunRef.current
        .set(sunDirection.x, sunDirection.y, sunDirection.z)
        .normalize();
      startTweenRef.current();
    }, [sunDirection.x, sunDirection.y, sunDirection.z]);

    // Update accessible label when phase changes without recreating WebGL context
    useEffect(() => {
      if (canvasElRef.current) {
        canvasElRef.current.setAttribute(
          'aria-label',
          `Interactive 3D Moon rendering: ${phaseName}`
        );
      }
    }, [phaseName]);

    useImperativeHandle(
      ref,
      () => ({
        zoomIn: () => {
          if (fallbackMode !== 'none') {
            setFallbackZoom((z) => Math.min(1.85, Math.round((z + 0.2) * 100) / 100));
            return;
          }
          const cam = cameraRef.current;
          const ctrls = controlsRef.current;
          if (!cam || !ctrls) return;
          const dir = cam.position.clone().sub(ctrls.target);
          const nextLen = Math.max(MIN_CAMERA_DIST, dir.length() * 0.82);
          dir.setLength(nextLen);
          cam.position.copy(ctrls.target).add(dir);
          ctrls.update();
          requestRenderRef.current();
        },
        zoomOut: () => {
          if (fallbackMode !== 'none') {
            setFallbackZoom((z) => Math.max(0.75, Math.round((z - 0.2) * 100) / 100));
            return;
          }
          const cam = cameraRef.current;
          const ctrls = controlsRef.current;
          if (!cam || !ctrls) return;
          const dir = cam.position.clone().sub(ctrls.target);
          const nextLen = Math.min(MAX_CAMERA_DIST, dir.length() * 1.22);
          dir.setLength(nextLen);
          cam.position.copy(ctrls.target).add(dir);
          ctrls.update();
          requestRenderRef.current();
        },
        resetView: () => {
          if (fallbackMode !== 'none') {
            setFallbackZoom(1);
            return;
          }
          const cam = cameraRef.current;
          const ctrls = controlsRef.current;
          if (!cam || !ctrls) return;
          cam.position.set(0, 0.12, DEFAULT_CAMERA_Z);
          ctrls.target.set(0, 0, 0);
          ctrls.update();
          requestRenderRef.current();
        },
      }),
      [fallbackMode]
    );

    useEffect(() => {
      if (fallbackMode !== 'none') return;
      const container = mountRef.current;
      if (!container) return;

      let disposed = false;
      let renderer: THREE.WebGLRenderer | null = null;
      let controls: OrbitControls | null = null;
      let moonGeom: THREE.SphereGeometry | null = null;
      let moonMat: THREE.MeshStandardMaterial | null = null;
      let starGeom: THREE.SphereGeometry | null = null;
      let starMat: THREE.MeshBasicMaterial | null = null;
      let albedoTex: THREE.CanvasTexture | null = null;
      let bumpTex: THREE.CanvasTexture | null = null;
      let resizeObserver: ResizeObserver | null = null;
      let rafId = 0;
      let tweenRafId = 0;

      const handleContextLost = (event: Event) => {
        event.preventDefault();
        setFallbackMode('context_lost');
      };
      const handleContextRestored = () => {
        setFallbackMode('none');
      };

      try {
        const width = Math.max(container.clientWidth, 280);
        const height = Math.max(container.clientHeight, 260);

        renderer = new THREE.WebGLRenderer({
          antialias: true,
          powerPreference: 'high-performance',
          alpha: false,
        });

        const gl = renderer.getContext();
        const rendererStr = String(gl.getParameter(gl.RENDERER) || '');
        const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
          rendererStr
        );

        renderer.setPixelRatio(
          isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
        );
        renderer.setSize(width, height);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;
        renderer.domElement.style.display = 'block';
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        renderer.domElement.style.touchAction = 'none';
        renderer.domElement.setAttribute(
          'aria-label',
          `Interactive 3D Moon rendering: ${phaseName}`
        );
        canvasElRef.current = renderer.domElement;

        renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.addEventListener(
          'webglcontextrestored',
          handleContextRestored
        );

        container.innerHTML = '';
        container.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        scene.background = new THREE.Color('#060C12');

        const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
        camera.position.set(0, 0.12, DEFAULT_CAMERA_Z);
        cameraRef.current = camera;

        // Subtle starfield using InstancedMesh
        const starCount = 180;
        starGeom = new THREE.SphereGeometry(0.045, 6, 6);
        starMat = new THREE.MeshBasicMaterial({ color: '#d8e6f2' });
        const stars = new THREE.InstancedMesh(starGeom, starMat, starCount);
        const starRand = mulberry32(99173);
        const dummy = new THREE.Object3D();
        for (let i = 0; i < starCount; i++) {
          const theta = starRand() * Math.PI * 2;
          const phi = Math.acos(2 * starRand() - 1);
          const dist = 22 + starRand() * 14;
          dummy.position.set(
            dist * Math.sin(phi) * Math.cos(theta),
            dist * Math.sin(phi) * Math.sin(theta),
            dist * Math.cos(phi)
          );
          const scale = 0.45 + starRand() * 1.1;
          dummy.scale.setScalar(scale);
          dummy.updateMatrix();
          stars.setMatrixAt(i, dummy.matrix);
        }
        stars.instanceMatrix.needsUpdate = true;
        stars.computeBoundingSphere();
        scene.add(stars);

        // Procedural Lunar Textures
        const { albedoCanvas, bumpCanvas } = createProceduralMoonTextures();
        albedoTex = new THREE.CanvasTexture(albedoCanvas);
        albedoTex.colorSpace = THREE.SRGBColorSpace;
        albedoTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

        bumpTex = new THREE.CanvasTexture(bumpCanvas);
        bumpTex.colorSpace = THREE.NoColorSpace;
        bumpTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

        moonGeom = new THREE.SphereGeometry(1.12, 96, 72);
        moonMat = new THREE.MeshStandardMaterial({
          map: albedoTex,
          bumpMap: bumpTex,
          bumpScale: 0.032,
          roughness: 0.94,
          metalness: 0.02,
        });

        const moonMesh = new THREE.Mesh(moonGeom, moonMat);
        // Align front near-side mare face toward viewer (+Z)
        moonMesh.rotation.y = -Math.PI * 0.5;
        scene.add(moonMesh);

        // Solar directional light + very faint earthshine fill for unlit edge contour
        const sunLight = new THREE.DirectionalLight('#fff8ec', 3.15);
        sunLight.position.copy(currentSunRef.current).multiplyScalar(10);
        scene.add(sunLight);

        const earthshineLight = new THREE.HemisphereLight('#7fa6cb', '#091118', 0.14);
        scene.add(earthshineLight);

        controls = new OrbitControls(camera, renderer.domElement);
        controls.enablePan = false;
        controls.enableZoom = true;
        controls.minDistance = MIN_CAMERA_DIST;
        controls.maxDistance = MAX_CAMERA_DIST;
        controls.rotateSpeed = 0.65;
        controls.zoomSpeed = 0.8;
        controls.enableDamping = !isSoftwareGl;
        controls.dampingFactor = 0.08;
        controlsRef.current = controls;

        let renderQueued = false;
        let lastAfterDraw = 0;

        const renderFrame = () => {
          renderQueued = false;
          if (disposed || !renderer) return;
          sunLight.position.copy(currentSunRef.current).multiplyScalar(10);
          renderer.render(scene, camera);
          if (isSoftwareGl) {
            lastAfterDraw = performance.now();
          }
        };

        const requestRender = () => {
          if (disposed || renderQueued) return;
          renderQueued = true;
          rafId = window.requestAnimationFrame(() => {
            if (isSoftwareGl && performance.now() - lastAfterDraw < 14) {
              renderQueued = false;
              requestRender();
              return;
            }
            renderFrame();
          });
        };
        requestRenderRef.current = requestRender;

        // Smooth solar transition when day changes
        let lastTweenTs = performance.now();
        const runSunTween = () => {
          if (disposed) return;
          const now = performance.now();
          const dt = Math.min(0.05, Math.max(0.004, (now - lastTweenTs) / 1000));
          lastTweenTs = now;

          if (isSoftwareGl) {
            currentSunRef.current.copy(targetSunRef.current);
            renderFrame();
            return;
          }

          currentSunRef.current.x = THREE.MathUtils.damp(
            currentSunRef.current.x,
            targetSunRef.current.x,
            10,
            dt
          );
          currentSunRef.current.y = THREE.MathUtils.damp(
            currentSunRef.current.y,
            targetSunRef.current.y,
            10,
            dt
          );
          currentSunRef.current.z = THREE.MathUtils.damp(
            currentSunRef.current.z,
            targetSunRef.current.z,
            10,
            dt
          );
          currentSunRef.current.normalize();
          requestRender();

          if (currentSunRef.current.distanceTo(targetSunRef.current) > 0.002) {
            tweenRafId = window.requestAnimationFrame(runSunTween);
          } else {
            currentSunRef.current.copy(targetSunRef.current);
            requestRender();
          }
        };

        startTweenRef.current = () => {
          window.cancelAnimationFrame(tweenRafId);
          lastTweenTs = performance.now();
          runSunTween();
        };

        // OrbitControls damping/interaction listener
        controls.addEventListener('change', () => {
          requestRender();
        });

        resizeObserver = new ResizeObserver((entries) => {
          if (disposed || !renderer) return;
          const rect = entries[0]?.contentRect;
          if (!rect || rect.width < 10 || rect.height < 10) return;
          camera.aspect = rect.width / rect.height;
          camera.updateProjectionMatrix();
          renderer.setSize(rect.width, rect.height);
          requestRender();
        });
        resizeObserver.observe(container);

        // Initial render
        renderFrame();
      } catch {
        setFallbackMode('unavailable');
      }

      return () => {
        disposed = true;
        window.cancelAnimationFrame(rafId);
        window.cancelAnimationFrame(tweenRafId);
        resizeObserver?.disconnect();
        requestRenderRef.current = () => {};
        startTweenRef.current = () => {};
        controls?.dispose();
        controlsRef.current = null;
        cameraRef.current = null;
        canvasElRef.current = null;
        moonGeom?.dispose();
        moonMat?.dispose();
        starGeom?.dispose();
        starMat?.dispose();
        albedoTex?.dispose();
        bumpTex?.dispose();
        if (renderer) {
          renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
          renderer.domElement.removeEventListener(
            'webglcontextrestored',
            handleContextRestored
          );
          renderer.dispose();
        }
        if (container) {
          container.innerHTML = '';
        }
      };
    }, [fallbackMode]);

    const litPath = useMemo(
      () => build2DMoonLitPath(120, 120, 88, phaseFraction),
      [phaseFraction]
    );

    if (fallbackMode !== 'none') {
      return (
        <div
          className={`relative flex flex-col items-center justify-center overflow-hidden bg-[#060C12] text-white ${className}`}
          role="img"
          aria-label={`2D Moon fallback visualization: ${phaseName}`}
        >
          <span className="absolute top-3 left-3 z-10 rounded-lg border border-amber-400/35 bg-amber-950/70 px-2.5 py-1 text-[11px] font-medium text-amber-200">
            2D Fallback ({fallbackMode === 'context_lost' ? 'WebGL context lost' : 'WebGL unavailable'})
          </span>

          <svg
            viewBox="0 0 240 240"
            className="h-60 w-60 transition-transform duration-200"
            style={{ transform: `scale(${fallbackZoom})` }}
          >
            <defs>
              <radialGradient id="noorMoon2dShade" cx="48%" cy="46%" r="54%">
                <stop offset="0%" stopColor="#ECE9E0" />
                <stop offset="72%" stopColor="#B9B5AC" />
                <stop offset="100%" stopColor="#84827C" />
              </radialGradient>
              <clipPath id="noorMoon2dLitClip">
                {litPath ? <path d={litPath} /> : <circle cx="120" cy="120" r="0" />}
              </clipPath>
            </defs>

            {/* Unlit dark lunar disc with subtle earthshine */}
            <circle cx="120" cy="120" r="88" fill="#161D24" stroke="#283542" strokeWidth="1.2" />

            {/* Illuminated lunar surface clipped to exact phase terminator */}
            <g clipPath="url(#noorMoon2dLitClip)">
              <circle cx="120" cy="120" r="88" fill="url(#noorMoon2dShade)" />
              <ellipse cx="96" cy="96" rx="22" ry="26" fill="#8C8B87" opacity="0.45" />
              <ellipse cx="136" cy="102" rx="18" ry="15" fill="#82827E" opacity="0.42" />
              <ellipse cx="152" cy="128" rx="14" ry="12" fill="#888783" opacity="0.38" />
              <circle cx="116" cy="158" r="7" fill="#D8D5CD" opacity="0.55" />
              <circle cx="94" cy="126" r="5" fill="#D5D2CA" opacity="0.45" />
            </g>
          </svg>
        </div>
      );
    }

    return (
      <div className={`relative overflow-hidden bg-[#060C12] ${className}`}>
        <div ref={mountRef} className="h-full w-full touch-none select-none cursor-grab active:cursor-grabbing" />
      </div>
    );
  }
);
