import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GRAPHICS_CONFIG, type QualityPreset } from '../config/graphicsConfig';

export interface LightingRig {
  readonly keyLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  readonly rimLight: THREE.DirectionalLight;
  readonly tunnelLight: THREE.PointLight;
  readonly envTexture: THREE.Texture | null;
  dispose: () => void;
}

export function setupSceneLighting(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  preset: QualityPreset,
  isSoftwareGl: boolean,
): LightingRig {
  const { palette } = GRAPHICS_CONFIG;

  let envTarget: THREE.WebGLRenderTarget | null = null;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();
  } catch (err) {
    console.warn(
      '[Lighting] PMREM RoomEnvironment generation failed on this GPU; continuing with 3-point lighting rig.',
      err,
    );
    scene.environment = null;
  }

  const hemiLight = new THREE.HemisphereLight(
    palette.coolSkyLight,
    palette.coolGroundLight,
    0.9,
  );
  hemiLight.position.set(0, 30, 0);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(palette.warmKeyLight, 1.85);
  keyLight.position.set(14, 24, 12);
  keyLight.target.position.set(0, 0, -18);
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.035;
  scene.add(keyLight);
  scene.add(keyLight.target);

  const rimLight = new THREE.DirectionalLight(palette.rimCyan, 0.95);
  rimLight.position.set(-10, 10, -34);
  rimLight.target.position.set(0, 1, -10);
  rimLight.castShadow = false;
  scene.add(rimLight);
  scene.add(rimLight.target);

  const tunnelLight = new THREE.PointLight(0xffffff, 0, 56, 1.25);
  tunnelLight.position.set(0, 3.2, -12);
  tunnelLight.castShadow = false;
  tunnelLight.visible = false;
  scene.add(tunnelLight);

  const rig: LightingRig = {
    keyLight,
    hemiLight,
    rimLight,
    tunnelLight,
    envTexture: envTarget?.texture ?? null,
    dispose: () => {
      scene.environment = null;
      envTarget?.dispose();
      keyLight.shadow.map?.dispose();
      keyLight.shadow.map = null;
      scene.remove(hemiLight, keyLight, keyLight.target, rimLight, rimLight.target, tunnelLight);
    },
  };

  applyLightingQuality(rig, preset, isSoftwareGl);
  return rig;
}

/**
 * Atualiza resolução do shadow map, frustum ortográfico e estado da luz direcional única
 * sem deixar buffers antigos alocados na GPU.
 */
export function applyLightingQuality(
  rig: LightingRig,
  preset: QualityPreset,
  isSoftwareGl: boolean,
): void {
  const shadowsOn = !isSoftwareGl && preset.shadowsEnabled;
  const keyLight = rig.keyLight;
  keyLight.castShadow = shadowsOn;

  const cam = keyLight.shadow.camera;
  cam.near = 2;
  cam.far = preset.shadowFrustumFar;
  cam.left = -preset.shadowFrustumHalfSize;
  cam.right = preset.shadowFrustumHalfSize;
  cam.top = preset.shadowFrustumDepth;
  cam.bottom = -preset.shadowFrustumDepth;
  cam.updateProjectionMatrix();

  const desiredSize = preset.shadowMapSize;
  if (
    keyLight.shadow.mapSize.width !== desiredSize ||
    keyLight.shadow.mapSize.height !== desiredSize
  ) {
    keyLight.shadow.mapSize.set(desiredSize, desiredSize);
    if (keyLight.shadow.map) {
      keyLight.shadow.map.dispose();
      keyLight.shadow.map = null;
    }
  } else if (!shadowsOn && keyLight.shadow.map) {
    keyLight.shadow.map.dispose();
    keyLight.shadow.map = null;
  }
  keyLight.shadow.needsUpdate = shadowsOn;
}

/**
 * Posiciona a luz direcional acompanhando o jogador com quantização em texels
 * do frustum de sombra para eliminar trepidação (shadow swimming) no terreno.
 */
export function updateKeyLightShadowFocus(
  keyLight: THREE.DirectionalLight,
  focusX: number,
  focusZ: number,
): void {
  let snappedX = focusX;
  let snappedZ = focusZ;

  if (keyLight.castShadow && keyLight.shadow.mapSize.width > 0) {
    const cam = keyLight.shadow.camera;
    const worldWidth = cam.right - cam.left;
    const texelSize = worldWidth / keyLight.shadow.mapSize.width;
    if (texelSize > 0.0001) {
      snappedX = Math.round(focusX / texelSize) * texelSize;
      snappedZ = Math.round(focusZ / texelSize) * texelSize;
    }
  }

  keyLight.position.set(snappedX + 14, 24, snappedZ + 12);
  keyLight.target.position.set(snappedX, 0, snappedZ - 14);
  keyLight.target.updateMatrixWorld();
}
