import * as THREE from 'three';
import { PERFORMANCE_BALANCE } from '../config/balanceConfig';
import { GRAPHICS_CONFIG, QUALITY_PRESETS, QualityLevel, type QualityPreset } from '../config/graphicsConfig';

export function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch (err) {
    console.warn('[QualityManager] Software WebGL detection failed; assuming conservative profile.', err);
    return true;
  }
}

export class QualityManager {
  private level: QualityLevel;
  readonly isSoftwareGl: boolean;
  private autoAdaptEnabled = true;
  private lowFpsHoldSeconds = 0;
  private highFpsHoldSeconds = 0;

  constructor(initialLevel: QualityLevel = GRAPHICS_CONFIG.defaultQuality) {
    this.level = initialLevel;
    this.isSoftwareGl = detectSoftwareWebGL();
  }

  getLevel(): QualityLevel {
    return this.level;
  }

  getPreset(): QualityPreset {
    return QUALITY_PRESETS[this.level];
  }

  isAutoAdaptEnabled(): boolean {
    return this.autoAdaptEnabled;
  }

  setAutoAdaptEnabled(enabled: boolean): void {
    this.autoAdaptEnabled = enabled;
    this.lowFpsHoldSeconds = 0;
    this.highFpsHoldSeconds = 0;
  }

  setLevel(next: QualityLevel, renderer?: THREE.WebGLRenderer, lockManual = false): void {
    this.level = next;
    if (lockManual) {
      this.autoAdaptEnabled = false;
    }
    this.lowFpsHoldSeconds = 0;
    this.highFpsHoldSeconds = 0;
    if (renderer) {
      this.applyToRenderer(renderer);
    }
  }

  /**
   * Adaptação automática com histerese (sem alterar hitboxes ou dificuldade de gameplay):
   * - Rebaixa se FPS médio ficar abaixo do limiar OU se o tempo médio de frame exceder 26.5 ms por `hysteresisHoldSeconds`
   * - Sobe suavemente apenas se FPS ficar estável acima do limiar E frame time médio estiver fluido (< 19.5 ms)
   */
  recordPerformanceSample(rollingFps: number, dt: number, avgFrameTimeMs?: number): boolean {
    if (!this.autoAdaptEnabled || this.isSoftwareGl) return false;
    const safeDt = Math.max(0, Math.min(0.25, dt));
    const highFrameTimePressure =
      typeof avgFrameTimeMs === 'number' && Number.isFinite(avgFrameTimeMs) && avgFrameTimeMs > 26.5;
    const smoothFrameTime =
      avgFrameTimeMs === undefined || !Number.isFinite(avgFrameTimeMs) || avgFrameTimeMs <= 19.5;

    if (rollingFps < PERFORMANCE_BALANCE.downgradeFpsThreshold || highFrameTimePressure) {
      this.lowFpsHoldSeconds += safeDt;
      this.highFpsHoldSeconds = 0;
      if (this.lowFpsHoldSeconds >= PERFORMANCE_BALANCE.hysteresisHoldSeconds) {
        this.lowFpsHoldSeconds = 0;
        if (this.level === QualityLevel.HIGH) {
          this.level = QualityLevel.MEDIUM;
          return true;
        }
        if (this.level === QualityLevel.MEDIUM) {
          this.level = QualityLevel.LOW;
          return true;
        }
      }
      return false;
    }

    if (rollingFps >= PERFORMANCE_BALANCE.upgradeFpsThreshold && smoothFrameTime) {
      this.highFpsHoldSeconds += safeDt;
      this.lowFpsHoldSeconds = Math.max(0, this.lowFpsHoldSeconds - safeDt * 0.5);
      if (this.highFpsHoldSeconds >= PERFORMANCE_BALANCE.hysteresisHoldSeconds) {
        this.highFpsHoldSeconds = 0;
        if (this.level === QualityLevel.LOW) {
          this.level = QualityLevel.MEDIUM;
          return true;
        }
        if (this.level === QualityLevel.MEDIUM) {
          this.level = QualityLevel.HIGH;
          return true;
        }
      }
      return false;
    }

    // Banda neutra: decai contadores gradualmente para evitar oscilação
    this.lowFpsHoldSeconds = Math.max(0, this.lowFpsHoldSeconds - safeDt * 0.35);
    this.highFpsHoldSeconds = Math.max(0, this.highFpsHoldSeconds - safeDt * 0.35);
    return false;
  }

  applyToRenderer(renderer: THREE.WebGLRenderer): void {
    const preset = this.getPreset();
    const deviceRatio = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const baseRatio = this.isSoftwareGl
      ? preset.minPixelRatioScale
      : Math.min(deviceRatio, preset.maxPixelRatio) * preset.minPixelRatioScale;
    const pixelRatio = Math.max(0.75, Math.min(preset.maxPixelRatio, baseRatio));
    renderer.setPixelRatio(pixelRatio);
    renderer.shadowMap.enabled = !this.isSoftwareGl && preset.shadowsEnabled;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.needsUpdate = true;
  }
}
