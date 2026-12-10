import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { SNAKE_BODY_MOTION_CONFIG, SNAKE_VISUAL_CONFIG } from '../config/gameConfig';
import { ResourceManager } from '../core/ResourceManager';
import {
  applySnakeAppearance,
  createSnakeVisualRig,
  type SnakeVisualRig,
} from '../graphics/ModelFactory';
import { detectSoftwareWebGL } from '../graphics/QualityManager';
import type { ActiveAppearanceLoadout } from '../progression/CustomizationManager';

type PreviewCameraPreset = 'front' | 'side' | 'top';

interface SnakePreview3DProps {
  loadout: ActiveAppearanceLoadout;
}

const CAMERA_PRESETS: Record<
  PreviewCameraPreset,
  { pos: [number, number, number]; look: [number, number, number]; defaultYaw: number }
> = {
  front: { pos: [0, 2.0, 5.4], look: [0, 0.42, 0.85], defaultYaw: -0.58 },
  side: { pos: [4.6, 1.55, 1.05], look: [0, 0.4, 1.05], defaultYaw: 0 },
  top: { pos: [0, 5.6, 1.25], look: [0, 0.35, 1.05], defaultYaw: 0 },
};

export function SnakePreview3D({ loadout }: SnakePreview3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<SnakeVisualRig | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const resourcesRef = useRef<ResourceManager | null>(null);
  const renderNowRef = useRef<(() => void) | null>(null);
  const poseRigRef = useRef<((phase: number) => void) | null>(null);
  const yawRef = useRef(-0.58);
  const motionActiveRef = useRef(false);
  const initialLoadoutRef = useRef(loadout);

  const [cameraPreset, setCameraPreset] = useState<PreviewCameraPreset>('front');
  const [motionTest, setMotionTest] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  useEffect(() => {
    motionActiveRef.current = motionTest;
    if (motionTest) {
      poseRigRef.current?.(1.4);
    } else {
      poseRigRef.current?.(0);
    }
    renderNowRef.current?.();
  }, [motionTest]);

  useEffect(() => {
    const cam = cameraRef.current;
    const preset = CAMERA_PRESETS[cameraPreset];
    if (cam) {
      cam.position.set(...preset.pos);
      cam.lookAt(...preset.look);
      yawRef.current = preset.defaultYaw;
      renderNowRef.current?.();
    }
  }, [cameraPreset]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const isSoftware = detectSoftwareWebGL();
    const resources = new ResourceManager();
    resourcesRef.current = resources;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x091318);

    const width = Math.max(180, el.clientWidth || 320);
    const height = Math.max(160, el.clientHeight || 220);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
    const frontPreset = CAMERA_PRESETS.front;
    camera.position.set(...frontPreset.pos);
    camera.lookAt(...frontPreset.look);
    cameraRef.current = camera;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftware,
        powerPreference: 'default',
        failIfMajorPerformanceCaveat: false,
      });
    } catch (err) {
      console.warn('[SnakePreview3D] Secondary WebGL preview unavailable:', err);
      resources.disposeAll();
      resourcesRef.current = null;
      cameraRef.current = null;
      setPreviewError(err instanceof Error ? err.message : 'WebGL preview unavailable');
      return;
    }
    setPreviewError(null);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    renderer.setPixelRatio(isSoftware ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    el.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xa5f3fc, 0x1e293b, 1.08);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffffff, 1.65);
    key.position.set(-3.5, 5.5, 4.5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x06b6d4, 0.95);
    rim.position.set(4, 2.5, -3);
    scene.add(rim);

    const rig = createSnakeVisualRig(resources, initialLoadoutRef.current);
    rig.contactShadow.visible = false;
    rig.root.position.set(0, 0.05, -0.35);

    const previewSegmentCount = 6;
    const spacing = SNAKE_BODY_MOTION_CONFIG.segmentSpacing;

    const applyPreviewPose = (animPhase: number) => {
      const headOsc = animPhase === 0 ? 0 : Math.sin(animPhase) * 0.08;
      rig.headGroup.position.set(headOsc, 0.44 + Math.abs(Math.sin(animPhase)) * 0.03, 0);
      rig.headGroup.rotation.y = animPhase === 0 ? 0 : Math.sin(animPhase * 0.85) * 0.14;
      rig.headGroup.scale.setScalar(rig.proportion.headScale);

      let prevX = headOsc;
      let prevY = 0.36 * rig.proportion.bodyScale;
      let prevZ = 0.3;

      for (let i = 0; i < rig.segments.length; i++) {
        const seg = rig.segments[i];
        const active = i < previewSegmentCount;
        seg.visible = active;
        if (!active) continue;

        const taper = (1 - (i / (SNAKE_VISUAL_CONFIG.maxSegments + 3)) * 0.52) * rig.proportion.bodyScale;
        const amp = animPhase === 0 ? 0.14 : 0.24;
        const localX = Math.sin(animPhase - (i + 1) * 0.68) * amp * (0.65 + (i / previewSegmentCount) * 0.55);
        const localY = 0.36 * taper + (animPhase === 0 ? 0 : Math.cos(animPhase * 2 - i * 0.55) * 0.025);
        const localZ = (i + 1) * spacing;

        seg.scale.setScalar(taper);
        seg.position.set(localX, localY, localZ);
        seg.rotation.y = Math.atan2(prevX - localX, localZ - prevZ) * 0.75;

        prevX = localX;
        prevY = localY;
        prevZ = localZ;
      }

      // Cauda conectada diretamente ao último segmento visível sem espaço vazio
      rig.tailGroup.scale.setScalar(rig.proportion.tailScale);
      const tailSway = Math.sin(animPhase - previewSegmentCount * 0.68) * (animPhase === 0 ? 0.08 : 0.18);
      rig.tailGroup.position.set(
        prevX + tailSway * 0.4,
        Math.max(0.14, prevY * 0.84),
        prevZ + spacing,
      );
      rig.tailGroup.rotation.y = tailSway;
    };

    poseRigRef.current = applyPreviewPose;
    applyPreviewPose(0);

    scene.add(rig.root);
    rigRef.current = rig;

    const renderFrame = () => {
      rig.root.rotation.y = yawRef.current;
      renderer.render(scene, camera);
    };
    renderNowRef.current = renderFrame;
    renderFrame();

    let dragging = false;
    let lastX = 0;
    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      yawRef.current += dx * 0.014;
      renderFrame();
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch (err) {
        console.warn('[SnakePreview3D] Pointer capture release skipped:', err);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);

    let rafId = 0;
    let lastTime = performance.now();
    let animPhase = 0;
    if (!isSoftware) {
      const spin = (now: number) => {
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        if (motionActiveRef.current) {
          animPhase += dt * 4.8;
          applyPreviewPose(animPhase);
        }
        if (!dragging) {
          yawRef.current += dt * 0.42;
          renderFrame();
        } else if (motionActiveRef.current) {
          renderFrame();
        }
        rafId = requestAnimationFrame(spin);
      };
      rafId = requestAnimationFrame(spin);
    }

    const handleResize = () => {
      const w = Math.max(180, el.clientWidth || 320);
      const h = Math.max(160, el.clientHeight || 220);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderFrame();
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    ro?.observe(el);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      resources.disposeAll();
      renderer.dispose();
      if (renderer.domElement.parentElement === el) {
        el.removeChild(renderer.domElement);
      }
      rigRef.current = null;
      cameraRef.current = null;
      resourcesRef.current = null;
      renderNowRef.current = null;
      poseRigRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (rigRef.current && resourcesRef.current) {
      applySnakeAppearance(rigRef.current, loadout, resourcesRef.current);
      poseRigRef.current?.(motionActiveRef.current ? 1.4 : 0);
      renderNowRef.current?.();
    }
  }, [loadout]);

  return (
    <div className="space-y-2">
      <div className="relative w-full h-56 sm:h-64 rounded-xl overflow-hidden border border-slate-400/20 bg-[#091318]">
        <div
          ref={containerRef}
          data-testid="snake-preview-canvas"
          className="w-full h-full cursor-grab active:cursor-grabbing"
        />
        {previewError && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#091318]/95 p-4 text-center">
            <p className="text-xs text-slate-300">
              3D preview unavailable in this browser context ({previewError}). Skin selection still applies in-game.
            </p>
          </div>
        )}
        <div className="pointer-events-none absolute bottom-2 right-3 text-[11px] text-slate-400">
          Arraste para girar a serpente 3D
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1" role="group" aria-label="Ângulo da câmera">
          {(
            [
              ['front', 'Frente'],
              ['side', 'Lado'],
              ['top', 'Topo'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setCameraPreset(id)}
              aria-pressed={cameraPreset === id}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                cameraPreset === id
                  ? 'bg-cyan-500/20 border-cyan-400/65 text-cyan-200'
                  : 'bg-[#0b1215] border-slate-400/20 text-slate-300 hover:border-slate-400/45'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setMotionTest((v) => !v)}
          aria-pressed={motionTest}
          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
            motionTest
              ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
              : 'bg-[#0b1215] border-slate-400/20 text-slate-300 hover:border-emerald-400/45'
          }`}
        >
          {motionTest ? 'Movimento: Ativo' : 'Testar Movimento'}
        </button>
      </div>
    </div>
  );
}
