import * as THREE from 'three';
import { ResourceManager } from '../core/ResourceManager';
import {
  FRONTAL_ADVERSARY_CATALOG,
  type FrontalAdversaryPhase,
  type FrontalAdversaryType,
} from '../game/FrontalAdversaryManager';
import type { EnemyBehaviorState } from '../game/EnemyBehaviorState';
import {
  sampleTrackPathWorldPoseInto,
  sampleTrackSurfaceStateInto,
  type MutableTrackSurfaceSample,
  type MutableWorldPose,
} from '../game/TrackPath';
import type { ActiveTrackSegment } from '../game/TrackSegment';
import { clamp } from '../utils/math';

interface FrontalRig {
  readonly group: THREE.Group;
  readonly bodyRoot: THREE.Group;
  readonly limbs: THREE.Object3D[];
  readonly spinParts: THREE.Object3D[];
  readonly telegraphMat: THREE.MeshStandardMaterial;
}

export class FrontalAdversaryVisualManager {
  private readonly root = new THREE.Group();
  private readonly models = new Map<FrontalAdversaryType, FrontalRig>();
  private readonly contactShadow: THREE.Mesh;
  private readonly laneWarnStrip: THREE.Mesh;
  private readonly poseScratch: MutableWorldPose = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly surfaceScratch: MutableTrackSurfaceSample = {
    floorY: 0,
    surfaceSlopeRad: 0,
    onPlatform: false,
    onRamp: false,
    supportedAtLaneX: true,
    supportedLanes: [0, 1, 2],
    platformStyleId: null,
  };

  constructor(scene: THREE.Scene, resources: ResourceManager) {
    this.root.visible = false;

    this.contactShadow = new THREE.Mesh(
      resources.trackGeometry(new THREE.CircleGeometry(1.1, 14)),
      resources.trackMaterial(
        new THREE.MeshBasicMaterial({
          color: 0x020608,
          transparent: true,
          opacity: 0.52,
          depthWrite: false,
        }),
      ),
    );
    this.contactShadow.rotation.x = -Math.PI * 0.5;
    this.contactShadow.position.y = 0.03;
    this.root.add(this.contactShadow);

    this.laneWarnStrip = new THREE.Mesh(
      resources.trackGeometry(new THREE.PlaneGeometry(1.4, 4.2)),
      resources.trackMaterial(
        new THREE.MeshBasicMaterial({
          color: 0xf43f5e,
          transparent: true,
          opacity: 0.35,
          depthWrite: false,
        }),
      ),
    );
    this.laneWarnStrip.rotation.x = -Math.PI * 0.5;
    this.laneWarnStrip.position.set(0, 0.05, 1.9);
    this.root.add(this.laneWarnStrip);

    this.models.set('CHARGER_BEAST', this.buildChargerBeast(resources));
    this.models.set('IRON_RAM', this.buildIronRam(resources));
    this.models.set('VENOM_VIPER', this.buildVenomViper(resources));
    this.models.set('ABYSSAL_KNIGHT', this.buildAbyssalKnight(resources));

    for (const rig of this.models.values()) {
      rig.group.visible = false;
      // Altura visual elevada (~2.45m–2.75m) coerente com hitbox que só aceita salto com Booster
      rig.group.scale.set(1.08, 1.56, 1.08);
      this.root.add(rig.group);
    }

    scene.add(this.root);
  }

  private buildChargerBeast(resources: ResourceManager): FrontalRig {
    const spec = FRONTAL_ADVERSARY_CATALOG.CHARGER_BEAST;
    const g = new THREE.Group();
    const bodyRoot = new THREE.Group();
    const limbs: THREE.Object3D[] = [];

    const hideMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: spec.primaryColor,
        roughness: 0.65,
        metalness: 0.15,
        flatShading: true,
      }),
    );
    const telegraphMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: spec.accentColor,
        emissive: spec.accentColor,
        emissiveIntensity: 0.85,
        roughness: 0.25,
      }),
    );
    const eyeMat = resources.trackMaterial(
      new THREE.MeshBasicMaterial({ color: spec.eyeColor }),
    );

    const torso = new THREE.Mesh(
      resources.trackGeometry(new THREE.BoxGeometry(1.42, 1.05, 1.75)),
      hideMat,
    );
    torso.position.y = 0.88;
    torso.castShadow = true;

    const crest = new THREE.Mesh(
      resources.trackGeometry(new THREE.BoxGeometry(0.42, 0.35, 1.25)),
      telegraphMat,
    );
    crest.position.set(0, 1.48, 0.1);

    const head = new THREE.Mesh(
      resources.trackGeometry(new THREE.BoxGeometry(1.18, 0.85, 0.92)),
      hideMat,
    );
    head.position.set(0, 0.95, -1.05);

    const hornGeo = resources.trackGeometry(new THREE.ConeGeometry(0.16, 0.95, 5));
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(hornGeo, telegraphMat);
      horn.position.set(side * 0.48, 1.15, -1.52);
      horn.rotation.x = -Math.PI * 0.42;
      bodyRoot.add(horn);

      const eye = new THREE.Mesh(
        resources.trackGeometry(new THREE.BoxGeometry(0.2, 0.14, 0.12)),
        eyeMat,
      );
      eye.position.set(side * 0.36, 1.06, -1.52);
      bodyRoot.add(eye);
    }

    const legGeo = resources.trackGeometry(new THREE.BoxGeometry(0.32, 0.72, 0.34));
    for (const sx of [-0.54, 0.54]) {
      for (const sz of [-0.52, 0.56]) {
        const leg = new THREE.Mesh(legGeo, hideMat);
        leg.position.set(sx, 0.36, sz);
        bodyRoot.add(leg);
        limbs.push(leg);
      }
    }

    bodyRoot.add(torso, crest, head);
    g.add(bodyRoot);
    return { group: g, bodyRoot, limbs, spinParts: [], telegraphMat };
  }

  private buildIronRam(resources: ResourceManager): FrontalRig {
    const spec = FRONTAL_ADVERSARY_CATALOG.IRON_RAM;
    const g = new THREE.Group();
    const bodyRoot = new THREE.Group();
    const spinParts: THREE.Object3D[] = [];
    const limbs: THREE.Object3D[] = [];

    const hullMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: spec.primaryColor,
        roughness: 0.25,
        metalness: 0.88,
      }),
    );
    const telegraphMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: spec.accentColor,
        emissive: spec.accentColor,
        emissiveIntensity: 1.0,
        roughness: 0.2,
      }),
    );

    const chassis = new THREE.Mesh(
      resources.trackGeometry(new THREE.BoxGeometry(1.55, 1.0, 1.8)),
      hullMat,
    );
    chassis.position.y = 0.82;
    chassis.castShadow = true;

    const prow = new THREE.Mesh(
      resources.trackGeometry(new THREE.ConeGeometry(0.75, 1.1, 4)),
      telegraphMat,
    );
    prow.rotation.x = -Math.PI * 0.5;
    prow.rotation.z = Math.PI * 0.25;
    prow.position.set(0, 0.78, -1.25);

    const ring = new THREE.Mesh(
      resources.trackGeometry(new THREE.TorusGeometry(0.82, 0.08, 6, 18)),
      telegraphMat,
    );
    ring.position.set(0, 0.92, -0.3);
    spinParts.push(ring);

    const wheelGeo = resources.trackGeometry(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 10));
    for (const sx of [-0.78, 0.78]) {
      for (const sz of [-0.55, 0.55]) {
        const wheel = new THREE.Mesh(wheelGeo, hullMat);
        wheel.rotation.z = Math.PI * 0.5;
        wheel.position.set(sx, 0.36, sz);
        bodyRoot.add(wheel);
        limbs.push(wheel);
      }
    }

    bodyRoot.add(chassis, prow, ring);
    g.add(bodyRoot);
    return { group: g, bodyRoot, limbs, spinParts, telegraphMat };
  }

  private buildVenomViper(resources: ResourceManager): FrontalRig {
    const spec = FRONTAL_ADVERSARY_CATALOG.VENOM_VIPER;
    const g = new THREE.Group();
    const bodyRoot = new THREE.Group();
    const limbs: THREE.Object3D[] = [];

    const scaleMat = resources.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: spec.primaryColor,
        emissive: 0x052e16,
        emissiveIntensity: 0.35,
        roughness: 0.32,
        metalness: 0.25,
        clearcoat: 0.7,
      }),
    );
    const telegraphMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: spec.accentColor,
        emissive: spec.accentColor,
        emissiveIntensity: 0.9,
        roughness: 0.22,
      }),
    );
    const eyeMat = resources.trackMaterial(
      new THREE.MeshBasicMaterial({ color: spec.eyeColor }),
    );

    const hood = new THREE.Mesh(
      resources.trackGeometry(new THREE.BoxGeometry(1.65, 1.02, 0.3)),
      telegraphMat,
    );
    hood.position.set(0, 0.95, -0.65);

    const head = new THREE.Mesh(
      resources.trackGeometry(new THREE.BoxGeometry(1.05, 0.62, 1.15)),
      scaleMat,
    );
    head.position.set(0, 0.92, -1.0);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(
        resources.trackGeometry(new THREE.SphereGeometry(0.13, 8, 8)),
        eyeMat,
      );
      eye.position.set(side * 0.38, 1.0, -1.5);
      bodyRoot.add(eye);
    }

    const segGeo = resources.trackGeometry(new THREE.BoxGeometry(0.88, 0.5, 0.7));
    for (let i = 0; i < 3; i++) {
      const seg = new THREE.Mesh(segGeo, scaleMat);
      seg.position.set(0, 0.45, i * 0.68);
      seg.scale.setScalar(1 - i * 0.14);
      bodyRoot.add(seg);
      limbs.push(seg);
    }

    bodyRoot.add(hood, head);
    g.add(bodyRoot);
    return { group: g, bodyRoot, limbs, spinParts: [], telegraphMat };
  }

  private buildAbyssalKnight(resources: ResourceManager): FrontalRig {
    const spec = FRONTAL_ADVERSARY_CATALOG.ABYSSAL_KNIGHT;
    const g = new THREE.Group();
    const bodyRoot = new THREE.Group();
    const limbs: THREE.Object3D[] = [];
    const spinParts: THREE.Object3D[] = [];

    const armorMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: spec.primaryColor,
        roughness: 0.35,
        metalness: 0.65,
        flatShading: true,
      }),
    );
    const telegraphMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: spec.accentColor,
        emissive: spec.accentColor,
        emissiveIntensity: 1.05,
        roughness: 0.2,
      }),
    );

    const torso = new THREE.Mesh(
      resources.trackGeometry(new THREE.OctahedronGeometry(0.88, 0)),
      armorMat,
    );
    torso.scale.set(1.1, 1.45, 0.9);
    torso.position.set(0, 1.15, -0.2);

    const halo = new THREE.Mesh(
      resources.trackGeometry(new THREE.TorusGeometry(0.95, 0.06, 6, 18)),
      telegraphMat,
    );
    halo.position.set(0, 1.35, 0.2);
    spinParts.push(halo);

    const bladeGeo = resources.trackGeometry(new THREE.BoxGeometry(0.18, 0.95, 0.42));
    for (const side of [-1, 1]) {
      const blade = new THREE.Mesh(bladeGeo, telegraphMat);
      blade.position.set(side * 1.05, 1.1, -0.35);
      blade.rotation.z = side * 0.22;
      bodyRoot.add(blade);
      limbs.push(blade);
    }

    bodyRoot.add(torso, halo);
    g.add(bodyRoot);
    return { group: g, bodyRoot, limbs, spinParts, telegraphMat };
  }

  sync(
    active: boolean,
    phase: FrontalAdversaryPhase,
    type: FrontalAdversaryType,
    advDistanceS: number,
    advLaneX: number,
    hesitationProgress: number,
    segments: readonly ActiveTrackSegment[],
    elapsedSeconds: number,
    advFloorY?: number,
    advSlopeRad?: number,
    behaviorState?: EnemyBehaviorState,
    retreatProgress = 0,
  ): void {
    this.root.visible = active;
    if (!active) return;

    const isHesitating = phase === 'DECIDING_HESITATION' || behaviorState === 'PREPARE_ATTACK';
    const isCharging = phase === 'CHARGING' || behaviorState === 'ATTACK';
    const isRecovering = phase === 'RECOVERING' || behaviorState === 'RECOVER';
    const isRetreating = phase === 'RETREATING' || behaviorState === 'RETREAT';
    const isRepositioning = behaviorState === 'REPOSITION';
    const strideBob = isHesitating
      ? -0.14 * hesitationProgress
      : isRecovering || isRetreating
        ? 0.04
        : Math.abs(Math.sin(elapsedSeconds * (isCharging ? 15 : 8))) * (isCharging ? 0.24 : 0.14);

    let floorY = advFloorY;
    let slopeRad = advSlopeRad;
    if (floorY === undefined || slopeRad === undefined) {
      const surface = sampleTrackSurfaceStateInto(
        segments,
        advDistanceS,
        advLaneX,
        Infinity,
        this.surfaceScratch,
      );
      floorY = surface.floorY;
      slopeRad = surface.surfaceSlopeRad;
    }

    const pose = sampleTrackPathWorldPoseInto(
      segments,
      advDistanceS,
      advLaneX,
      floorY + Math.max(0, strideBob),
      this.poseScratch,
    );
    this.root.position.set(pose.x, pose.y, pose.z);
    // Rotacionado +180º na direção da trilha; X invertido pelo giro de 180º acompanha rampa
    this.root.rotation.order = 'YXZ';
    this.root.rotation.y = pose.yaw + Math.PI;
    this.root.rotation.x = clamp(-slopeRad, -0.45, 0.45);

    this.laneWarnStrip.visible = isHesitating || isCharging;
    if (this.laneWarnStrip.material instanceof THREE.MeshBasicMaterial) {
      this.laneWarnStrip.material.opacity = isCharging ? 0.45 : 0.22 + hesitationProgress * 0.28;
    }

    const retreatScale = isRetreating ? clamp(1 - retreatProgress * 0.65, 0.35, 1) : 1;
    this.contactShadow.scale.setScalar(
      clamp((1.1 - Math.max(0, strideBob) * 0.45) * retreatScale, 0.4, 1.2),
    );

    for (const [key, rig] of this.models.entries()) {
      const visible = key === type;
      rig.group.visible = visible;
      if (!visible) continue;

      if (isHesitating) {
        // Postura visível de preparação / telegrafia antes de avançar
        rig.bodyRoot.rotation.x = 0.28 * hesitationProgress;
        rig.bodyRoot.rotation.z = Math.sin(elapsedSeconds * 18) * 0.07 * hesitationProgress;
        rig.bodyRoot.scale.setScalar(1 + hesitationProgress * 0.12);
        rig.telegraphMat.emissiveIntensity = 1.0 + Math.sin(elapsedSeconds * 16) * 0.55;
      } else if (isCharging) {
        rig.bodyRoot.rotation.x = -0.26;
        rig.bodyRoot.rotation.z = 0;
        rig.bodyRoot.scale.setScalar(1.06);
        rig.telegraphMat.emissiveIntensity = 1.45;
      } else if (isRecovering) {
        // Recuo visível após bloqueio por escudo ou esquiva
        rig.bodyRoot.rotation.x = 0.36;
        rig.bodyRoot.rotation.z = Math.sin(elapsedSeconds * 22) * 0.12;
        rig.bodyRoot.scale.setScalar(0.96);
        rig.telegraphMat.emissiveIntensity = 0.35;
      } else if (isRetreating) {
        rig.bodyRoot.rotation.x = 0.22;
        rig.bodyRoot.rotation.z = 0;
        rig.bodyRoot.scale.setScalar(retreatScale);
        rig.telegraphMat.emissiveIntensity = 0.25;
      } else if (isRepositioning) {
        rig.bodyRoot.rotation.x = -0.06;
        rig.bodyRoot.rotation.z = Math.sin(elapsedSeconds * 10) * 0.14;
        rig.bodyRoot.scale.setScalar(1.0);
        rig.telegraphMat.emissiveIntensity = 0.95;
      } else {
        rig.bodyRoot.rotation.x = 0;
        rig.bodyRoot.rotation.z = Math.sin(elapsedSeconds * 4) * 0.06;
        rig.bodyRoot.scale.setScalar(1.0);
        rig.telegraphMat.emissiveIntensity = 0.85;
      }

      for (let i = 0; i < rig.limbs.length; i++) {
        const limb = rig.limbs[i];
        const sign = i % 2 === 0 ? 1 : -1;
        if (type === 'VENOM_VIPER') {
          limb.position.x = Math.sin(elapsedSeconds * 10 - i * 0.8) * 0.26;
        } else {
          const limbAmp = isRecovering || isRetreating ? 0.2 : 0.5;
          limb.rotation.x = Math.sin(elapsedSeconds * (isCharging ? 16 : 8)) * limbAmp * sign;
        }
      }

      for (let i = 0; i < rig.spinParts.length; i++) {
        rig.spinParts[i].rotation.z = elapsedSeconds * (isCharging ? 7.5 : 3.2);
      }
    }
  }

  reset(): void {
    this.root.visible = false;
  }
}
