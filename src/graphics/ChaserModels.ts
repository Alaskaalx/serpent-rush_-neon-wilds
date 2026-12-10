import * as THREE from 'three';
import { CHASER_CATALOG, ChaserType } from '../config/economyConfig';
import { ResourceManager } from '../core/ResourceManager';
import {
  getDropDebrisVisualScale,
  type ChaserPhase,
  type EagleDropDebrisType,
  type EagleDropHazard,
  type EagleDropSizeTier,
  type EagleFlightState,
} from '../game/ChaserManager';
import {
  sampleTrackPathWorldPoseInto,
  sampleTrackSurfaceStateInto,
  type MutableTrackSurfaceSample,
  type MutableWorldPose,
} from '../game/TrackPath';
import type { ActiveTrackSegment } from '../game/TrackSegment';
import { clamp, damp } from '../utils/math';

interface EagleWingJoints {
  readonly innerPivot: THREE.Group;
  readonly outerPivot: THREE.Group;
}

interface EagleRigMeta {
  readonly bodyRoot: THREE.Group;
  readonly leftWing: EagleWingJoints;
  readonly rightWing: EagleWingJoints;
  readonly tailFan: THREE.Group;
  readonly headGroup: THREE.Group;
  readonly talonsGroup: THREE.Group;
  readonly carryDebrisRoot: THREE.Group;
  readonly carryDebrisByType: Record<EagleDropDebrisType, THREE.Group>;
}

interface DropHazardVisualSlot {
  readonly debrisRoot: THREE.Group;
  readonly debrisByType: Record<EagleDropDebrisType, THREE.Group>;
  readonly targetGroup: THREE.Group;
  readonly shadowDisc: THREE.Mesh;
  readonly warningRing: THREE.Mesh;
}

interface ChaserAnimatedRig {
  readonly group: THREE.Group;
  readonly limbs: THREE.Object3D[];
  readonly spinParts: THREE.Object3D[];
  readonly serpentSegments: THREE.Object3D[];
  readonly jawsOrHead: THREE.Object3D[];
  readonly eagleMeta?: EagleRigMeta;
}

function createEagleShadowTexture(resources: ResourceManager): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  return resources.getCachedTexture('eagle_feathered_shadow_tex', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 256, 256);
      // Penumbra suave global
      const halo = ctx.createRadialGradient(128, 132, 16, 128, 132, 118);
      halo.addColorStop(0, 'rgba(4, 9, 18, 0.56)');
      halo.addColorStop(0.55, 'rgba(4, 9, 18, 0.28)');
      halo.addColorStop(1, 'rgba(4, 9, 18, 0.0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, 256, 256);

      // Silhueta suave de águia (asa esquerda, direita, corpo e cauda em leque)
      ctx.filter = 'blur(8px)';
      ctx.fillStyle = 'rgba(2, 6, 14, 0.78)';
      ctx.beginPath();
      ctx.moveTo(128, 52); // bico/cabeça (-Z)
      ctx.quadraticCurveTo(154, 86, 236, 108); // asa direita
      ctx.quadraticCurveTo(212, 144, 152, 146);
      ctx.lineTo(148, 202); // leque da cauda (+Z)
      ctx.lineTo(108, 202);
      ctx.lineTo(104, 146);
      ctx.quadraticCurveTo(44, 144, 20, 108); // asa esquerda
      ctx.quadraticCurveTo(102, 86, 128, 52);
      ctx.closePath();
      ctx.fill();
      ctx.filter = 'none';
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  });
}

function buildDebrisVariantMap(resources: ResourceManager): Record<EagleDropDebrisType, THREE.Group> {
  const rockGeo = resources.getCachedGeometry(
    'eagle_drop_rock_geo',
    () => new THREE.DodecahedronGeometry(0.76, 0),
  );
  const rockAccentGeo = resources.getCachedGeometry(
    'eagle_drop_rock_accent_geo',
    () => new THREE.DodecahedronGeometry(0.42, 0),
  );
  const rockMat = resources.getCachedMaterial(
    'eagle_debris_rock_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x57534e,
        roughness: 0.86,
        metalness: 0.12,
        flatShading: true,
      }),
  );
  const rockTrimMat = resources.getCachedMaterial(
    'eagle_debris_rock_trim_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x292524,
        roughness: 0.9,
        metalness: 0.08,
        flatShading: true,
      }),
  );

  const woodMat = resources.getCachedMaterial(
    'eagle_debris_wood_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x78350f,
        roughness: 0.88,
        metalness: 0.04,
        flatShading: true,
      }),
  );
  const barkMat = resources.getCachedMaterial(
    'eagle_debris_bark_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x451a03,
        roughness: 0.92,
        metalness: 0.04,
        flatShading: true,
      }),
  );
  const leafMat = resources.getCachedMaterial(
    'eagle_debris_leaf_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x16a34a,
        emissive: 0x065f46,
        emissiveIntensity: 0.35,
        roughness: 0.55,
        flatShading: true,
      }),
  );

  const fruitMat = resources.getCachedMaterial(
    'eagle_debris_fruit_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xea580c,
        emissiveIntensity: 0.42,
        roughness: 0.36,
        metalness: 0.06,
      }),
  );

  const crystalGeo = resources.getCachedGeometry(
    'eagle_drop_crystal_geo',
    () => new THREE.OctahedronGeometry(0.76, 0),
  );
  const crystalMat = resources.getCachedMaterial(
    'eagle_debris_crystal_mat',
    () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xf43f5e,
        emissive: 0xe11d48,
        emissiveIntensity: 0.72,
        roughness: 0.18,
        metalness: 0.15,
        clearcoat: 1.0,
      }),
  );

  const ruinStoneMat = resources.getCachedMaterial(
    'eagle_debris_ruin_stone_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        roughness: 0.72,
        metalness: 0.18,
        flatShading: true,
      }),
  );
  const ruinGlowMat = resources.getCachedMaterial(
    'eagle_debris_ruin_glow_mat',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      }),
  );

  // 1. ROCK
  const rockGroup = new THREE.Group();
  const rMain = new THREE.Mesh(rockGeo, rockMat);
  rMain.position.y = 0.58;
  const rChip = new THREE.Mesh(rockAccentGeo, rockTrimMat);
  rChip.position.set(0.32, 0.36, -0.25);
  rockGroup.add(rMain, rChip);

  // 2. BRANCH (galho bifurcado com folhagem)
  const branchGroup = new THREE.Group();
  const bTrunk = new THREE.Mesh(
    resources.getCachedGeometry('eagle_drop_branch_main', () => new THREE.CylinderGeometry(0.22, 0.28, 1.85, 6)),
    woodMat,
  );
  bTrunk.rotation.z = Math.PI * 0.44;
  bTrunk.position.y = 0.42;
  const bFork = new THREE.Mesh(
    resources.getCachedGeometry('eagle_drop_branch_fork', () => new THREE.CylinderGeometry(0.12, 0.18, 0.95, 5)),
    barkMat,
  );
  bFork.rotation.z = -0.65;
  bFork.position.set(0.32, 0.74, 0.12);
  const bLeaf = new THREE.Mesh(
    resources.getCachedGeometry('eagle_drop_branch_leaf', () => new THREE.DodecahedronGeometry(0.32, 0)),
    leafMat,
  );
  bLeaf.position.set(0.55, 0.96, 0.16);
  branchGroup.add(bTrunk, bFork, bLeaf);

  // 3. LOG (tronco robusto transversal)
  const logGroup = new THREE.Group();
  const logBody = new THREE.Mesh(
    resources.getCachedGeometry('eagle_drop_log_body', () => new THREE.CylinderGeometry(0.42, 0.45, 2.05, 8)),
    barkMat,
  );
  logBody.rotation.z = Math.PI * 0.5;
  logBody.position.y = 0.46;
  const logRingGeo = resources.getCachedGeometry(
    'eagle_drop_log_ring',
    () => new THREE.CylinderGeometry(0.34, 0.34, 0.08, 8),
  );
  for (const side of [-1, 1]) {
    const cap = new THREE.Mesh(logRingGeo, woodMat);
    cap.rotation.z = Math.PI * 0.5;
    cap.position.set(side * 1.01, 0.46, 0);
    logGroup.add(cap);
  }
  logGroup.add(logBody);

  // 4. FRUIT (fruto gigante exótico)
  const fruitGroup = new THREE.Group();
  const fruitBody = new THREE.Mesh(
    resources.getCachedGeometry('eagle_drop_fruit_body', () => new THREE.SphereGeometry(0.62, 10, 8)),
    fruitMat,
  );
  fruitBody.scale.set(1.0, 0.92, 1.0);
  fruitBody.position.y = 0.54;
  const fruitCrown = new THREE.Mesh(
    resources.getCachedGeometry('eagle_drop_fruit_crown', () => new THREE.ConeGeometry(0.34, 0.42, 5)),
    leafMat,
  );
  fruitCrown.position.y = 1.12;
  fruitGroup.add(fruitBody, fruitCrown);

  // 5. CRYSTAL (cristal agressivo)
  const crystalGroup = new THREE.Group();
  const cMain = new THREE.Mesh(crystalGeo, crystalMat);
  cMain.scale.set(0.84, 1.28, 0.84);
  cMain.position.y = 0.84;
  const cSide = new THREE.Mesh(crystalGeo, crystalMat);
  cSide.scale.set(0.45, 0.72, 0.45);
  cSide.position.set(0.34, 0.52, 0.14);
  cSide.rotation.z = -0.35;
  crystalGroup.add(cMain, cSide);

  // 6. RUIN_FRAGMENT (fragmento de ruína com runa brilhante)
  const ruinGroup = new THREE.Group();
  const ruinBlock = new THREE.Mesh(
    resources.getCachedGeometry('eagle_drop_ruin_block', () => new THREE.BoxGeometry(1.36, 1.18, 1.16)),
    ruinStoneMat,
  );
  ruinBlock.position.y = 0.62;
  const ruinInlay = new THREE.Mesh(
    resources.getCachedGeometry('eagle_drop_ruin_inlay', () => new THREE.BoxGeometry(1.42, 0.18, 0.42)),
    ruinGlowMat,
  );
  ruinInlay.position.y = 0.68;
  ruinGroup.add(ruinBlock, ruinInlay);

  return {
    ROCK: rockGroup,
    BRANCH: branchGroup,
    LOG: logGroup,
    FRUIT: fruitGroup,
    CRYSTAL: crystalGroup,
    RUIN_FRAGMENT: ruinGroup,
  };
}

export class ChaserVisualManager {
  private readonly root = new THREE.Group();
  private readonly models = new Map<ChaserType, ChaserAnimatedRig>();
  private readonly contactShadow: THREE.Mesh;
  private readonly eagleShadowRoot = new THREE.Group();
  private readonly eagleShadowSlope = new THREE.Group();
  private readonly eagleShadowMesh: THREE.Mesh;
  private readonly eagleShadowMat: THREE.MeshBasicMaterial;
  private readonly dropSlots: DropHazardVisualSlot[] = [];
  private readonly poseScratch: MutableWorldPose = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly shadowPoseScratch: MutableWorldPose = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly surfaceScratch: MutableTrackSurfaceSample = {
    floorY: 0,
    surfaceSlopeRad: 0,
    onPlatform: false,
    onRamp: false,
    supportedAtLaneX: true,
    supportedLanes: [0, 1, 2],
    platformStyleId: null,
  };
  private currentLaneX = 0;

  constructor(scene: THREE.Scene, resources: ResourceManager) {
    this.root.visible = false;

    const shadowGeo = resources.trackGeometry(new THREE.CircleGeometry(1.35, 18));
    const shadowMat = resources.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: 0x020608,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      }),
    );
    this.contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.contactShadow.rotation.x = -Math.PI * 0.5;
    this.contactShadow.position.y = 0.03;
    this.root.add(this.contactShadow);

    // Sombra projetada da Águia ancorada ao terreno mundial (nunca acoplada à câmera ou asas inclinadas)
    const eagleShadowTex = createEagleShadowTexture(resources);
    const eagleShadowGeo = resources.getCachedGeometry(
      'eagle_dynamic_shadow_plane',
      () => new THREE.PlaneGeometry(6.2, 4.5),
    );
    this.eagleShadowMat = resources.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: eagleShadowTex ? 0xffffff : 0x030712,
        map: eagleShadowTex ?? null,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    this.eagleShadowMesh = new THREE.Mesh(eagleShadowGeo, this.eagleShadowMat);
    this.eagleShadowMesh.rotation.x = -Math.PI * 0.5;
    this.eagleShadowSlope.add(this.eagleShadowMesh);
    this.eagleShadowRoot.add(this.eagleShadowSlope);
    this.eagleShadowRoot.visible = false;
    scene.add(this.eagleShadowRoot);

    this.buildAllModels(resources);
    this.buildDropHazardPool(scene, resources);
    scene.add(this.root);
  }

  private buildDropHazardPool(scene: THREE.Scene, resources: ResourceManager): void {
    const shadowGeo = resources.getCachedGeometry(
      'eagle_drop_shadow_geo',
      () => new THREE.CircleGeometry(0.98, 16),
    );
    const shadowMat = resources.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: 0x020617,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    const ringGeo = resources.getCachedGeometry(
      'eagle_drop_ring_geo',
      () => new THREE.RingGeometry(0.92, 1.18, 20),
    );
    const ringMat = resources.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );

    for (let i = 0; i < 8; i++) {
      const debrisRoot = new THREE.Group();
      debrisRoot.visible = false;
      const debrisByType = buildDebrisVariantMap(resources);
      for (const variant of Object.values(debrisByType)) {
        variant.visible = false;
        debrisRoot.add(variant);
      }
      scene.add(debrisRoot);

      const targetGroup = new THREE.Group();
      targetGroup.visible = false;

      const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
      shadowDisc.rotation.x = -Math.PI * 0.5;
      shadowDisc.position.y = 0.02;

      const warningRing = new THREE.Mesh(ringGeo, ringMat);
      warningRing.rotation.x = -Math.PI * 0.5;
      warningRing.position.y = 0.04;

      targetGroup.add(shadowDisc, warningRing);
      scene.add(targetGroup);
      this.dropSlots.push({ debrisRoot, debrisByType, targetGroup, shadowDisc, warningRing });
    }
  }

  private buildAllModels(resources: ResourceManager): void {
    this.models.set(ChaserType.PREDATOR_EAGLE, this.buildPredatorEagle(resources));
    this.models.set(ChaserType.WILD_BEAST, this.buildWildBeast(resources));
    this.models.set(ChaserType.RIVAL_SERPENT, this.buildRivalSerpent(resources));
    this.models.set(ChaserType.MECH_GUARDIAN, this.buildMechGuardian(resources));
    this.models.set(ChaserType.SHADOW_STALKER, this.buildShadowStalker(resources));

    for (const rig of this.models.values()) {
      rig.group.visible = false;
      this.root.add(rig.group);
    }
  }

  private buildPredatorEagle(resources: ResourceManager): ChaserAnimatedRig {
    const spec = CHASER_CATALOG[ChaserType.PREDATOR_EAGLE];
    const g = new THREE.Group();
    const bodyRoot = new THREE.Group();

    const darkPlumageMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: spec.primaryColor,
        roughness: 0.72,
        metalness: 0.08,
        flatShading: true,
      }),
    );
    const chestPlumageMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x78350f,
        roughness: 0.78,
        metalness: 0.06,
        flatShading: true,
      }),
    );
    const crownFeathersMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        roughness: 0.52,
        metalness: 0.05,
        flatShading: true,
      }),
    );
    const tipFeatherMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x1c1917,
        roughness: 0.65,
        metalness: 0.12,
        flatShading: true,
      }),
    );
    const beakAndTalonMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: spec.accentColor,
        emissive: 0x92400e,
        emissiveIntensity: 0.35,
        roughness: 0.28,
        metalness: 0.32,
      }),
    );
    const eyeMat = resources.trackMaterial(
      new THREE.MeshBasicMaterial({ color: spec.eyeColor }),
    );

    // Tronco aerodinâmico e peitoral emplumado (sem shadow-map clipping de grande altitude)
    const torso = new THREE.Mesh(
      resources.trackGeometry(new THREE.CylinderGeometry(0.42, 0.28, 1.85, 8)),
      darkPlumageMat,
    );
    torso.rotation.x = Math.PI * 0.5;
    torso.scale.set(1.15, 1.0, 0.92);

    const breast = new THREE.Mesh(
      resources.trackGeometry(new THREE.SphereGeometry(0.46, 8, 8)),
      chestPlumageMat,
    );
    breast.scale.set(1.05, 0.85, 1.45);
    breast.position.set(0, -0.1, -0.35);

    const neck = new THREE.Mesh(
      resources.trackGeometry(new THREE.CylinderGeometry(0.28, 0.38, 0.55, 8)),
      crownFeathersMat,
    );
    neck.rotation.x = Math.PI * 0.44;
    neck.position.set(0, 0.14, -0.92);

    bodyRoot.add(torso, breast, neck);

    // Cabeça de águia: crânio, sobrancelha feroz, olhos dourados e bico adunco
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.26, -1.24);

    const skull = new THREE.Mesh(
      resources.trackGeometry(new THREE.BoxGeometry(0.56, 0.44, 0.62)),
      crownFeathersMat,
    );
    headGroup.add(skull);

    const beakUpper = new THREE.Mesh(
      resources.trackGeometry(new THREE.ConeGeometry(0.16, 0.52, 5)),
      beakAndTalonMat,
    );
    beakUpper.rotation.x = -Math.PI * 0.52;
    beakUpper.position.set(0, -0.02, -0.52);

    const beakHook = new THREE.Mesh(
      resources.trackGeometry(new THREE.ConeGeometry(0.08, 0.24, 5)),
      beakAndTalonMat,
    );
    beakHook.rotation.x = Math.PI * 0.9;
    beakHook.position.set(0, -0.14, -0.74);
    headGroup.add(beakUpper, beakHook);

    const browGeo = resources.trackGeometry(new THREE.BoxGeometry(0.22, 0.08, 0.28));
    const eyeGeo = resources.trackGeometry(new THREE.SphereGeometry(0.08, 8, 8));
    for (const side of [-1, 1]) {
      const brow = new THREE.Mesh(browGeo, darkPlumageMat);
      brow.position.set(side * 0.22, 0.14, -0.2);
      brow.rotation.z = side * 0.24;
      brow.rotation.y = side * -0.15;
      headGroup.add(brow);

      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(side * 0.24, 0.04, -0.22);
      headGroup.add(eye);
    }
    bodyRoot.add(headGroup);

    // Cauda em leque com penas em camadas
    const tailFan = new THREE.Group();
    tailFan.position.set(0, 0.05, 0.96);
    const tailFeatherGeo = resources.trackGeometry(new THREE.BoxGeometry(0.24, 0.05, 1.05));
    for (let i = -2; i <= 2; i++) {
      const feather = new THREE.Mesh(
        tailFeatherGeo,
        Math.abs(i) === 2 ? tipFeatherMat : darkPlumageMat,
      );
      feather.position.set(i * 0.19, -Math.abs(i) * 0.015, 0.42);
      feather.rotation.y = -i * 0.18;
      tailFan.add(feather);
    }
    bodyRoot.add(tailFan);

    // Asas articuladas em dois segmentos por lado + rémiges primárias na ponta
    const buildWing = (side: -1 | 1): EagleWingJoints => {
      const innerPivot = new THREE.Group();
      innerPivot.position.set(side * 0.42, 0.16, -0.22);

      const innerSpan = new THREE.Mesh(
        resources.trackGeometry(new THREE.BoxGeometry(1.55, 0.11, 0.95)),
        darkPlumageMat,
      );
      innerSpan.position.set(side * 0.78, 0, 0.1);
      innerPivot.add(innerSpan);

      const covertStrip = new THREE.Mesh(
        resources.trackGeometry(new THREE.BoxGeometry(1.45, 0.13, 0.36)),
        chestPlumageMat,
      );
      covertStrip.position.set(side * 0.74, 0.03, -0.18);
      innerPivot.add(covertStrip);

      const outerPivot = new THREE.Group();
      outerPivot.position.set(side * 1.52, 0, 0.04);

      const outerSpan = new THREE.Mesh(
        resources.trackGeometry(new THREE.BoxGeometry(1.38, 0.08, 0.72)),
        tipFeatherMat,
      );
      outerSpan.position.set(side * 0.66, 0, 0.16);
      outerSpan.rotation.y = side * -0.16;
      outerPivot.add(outerSpan);

      const primaryGeo = resources.trackGeometry(new THREE.BoxGeometry(0.55, 0.05, 0.15));
      for (let p = 0; p < 4; p++) {
        const primary = new THREE.Mesh(primaryGeo, tipFeatherMat);
        primary.position.set(side * (1.26 - p * 0.06), 0, -0.05 + p * 0.18);
        primary.rotation.y = side * (-0.34 + p * 0.11);
        outerPivot.add(primary);
      }

      innerPivot.add(outerPivot);
      bodyRoot.add(innerPivot);
      return { innerPivot, outerPivot };
    };

    const leftWing = buildWing(-1);
    const rightWing = buildWing(1);

    // Garras / gavião articuladas para o bote e mergulho
    const talonsGroup = new THREE.Group();
    talonsGroup.position.set(0, -0.34, 0.08);
    const legGeo = resources.trackGeometry(new THREE.CylinderGeometry(0.08, 0.06, 0.42, 6));
    const clawGeo = resources.trackGeometry(new THREE.ConeGeometry(0.05, 0.26, 4));
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, chestPlumageMat);
      leg.position.set(side * 0.24, -0.16, 0);
      leg.rotation.x = 0.25;
      talonsGroup.add(leg);

      for (const toeOffset of [-0.07, 0, 0.07]) {
        const claw = new THREE.Mesh(clawGeo, beakAndTalonMat);
        claw.position.set(side * 0.24 + toeOffset, -0.38, -0.08);
        claw.rotation.x = -Math.PI * 0.65;
        talonsGroup.add(claw);
      }
    }
    const carryDebrisRoot = new THREE.Group();
    carryDebrisRoot.position.set(0, -1.08, -0.06);
    const carryDebrisByType = buildDebrisVariantMap(resources);
    for (const variant of Object.values(carryDebrisByType)) {
      variant.visible = false;
      carryDebrisRoot.add(variant);
    }

    talonsGroup.add(carryDebrisRoot);
    bodyRoot.add(talonsGroup);

    g.add(bodyRoot);
    return {
      group: g,
      limbs: [],
      spinParts: [],
      serpentSegments: [],
      jawsOrHead: [headGroup],
      eagleMeta: {
        bodyRoot,
        leftWing,
        rightWing,
        tailFan,
        headGroup,
        talonsGroup,
        carryDebrisRoot,
        carryDebrisByType,
      },
    };
  }

  private buildWildBeast(resources: ResourceManager): ChaserAnimatedRig {
    const spec = CHASER_CATALOG[ChaserType.WILD_BEAST];
    const g = new THREE.Group();
    const limbs: THREE.Object3D[] = [];
    const jawsOrHead: THREE.Object3D[] = [];

    const furMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: spec.primaryColor,
        roughness: 0.78,
        metalness: 0.08,
        flatShading: true,
      }),
    );
    const hornMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: spec.accentColor,
        emissive: spec.accentColor,
        emissiveIntensity: 0.55,
        roughness: 0.3,
      }),
    );
    const eyeMat = resources.trackMaterial(
      new THREE.MeshBasicMaterial({ color: spec.eyeColor }),
    );

    const torso = new THREE.Mesh(
      resources.trackGeometry(new THREE.BoxGeometry(1.5, 1.15, 1.9)),
      furMat,
    );
    torso.position.y = 0.95;
    torso.castShadow = true;

    const headContainer = new THREE.Group();
    headContainer.position.set(0, 1.28, -1.15);

    const skull = new THREE.Mesh(
      resources.trackGeometry(new THREE.BoxGeometry(1.25, 0.9, 1.05)),
      furMat,
    );
    headContainer.add(skull);

    const hornGeo = resources.trackGeometry(new THREE.ConeGeometry(0.16, 0.85, 5));
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(hornGeo, hornMat);
      horn.position.set(side * 0.48, 0.5, 0.25);
      horn.rotation.x = 0.4;
      horn.rotation.z = side * -0.25;
      headContainer.add(horn);

      const eye = new THREE.Mesh(
        resources.trackGeometry(new THREE.BoxGeometry(0.18, 0.14, 0.12)),
        eyeMat,
      );
      eye.position.set(side * 0.36, 0.1, -0.51);
      headContainer.add(eye);
    }
    jawsOrHead.push(headContainer);

    const legGeo = resources.trackGeometry(new THREE.BoxGeometry(0.36, 0.8, 0.36));
    for (const sx of [-0.55, 0.55]) {
      for (const sz of [-0.6, 0.65]) {
        const leg = new THREE.Mesh(legGeo, furMat);
        leg.position.set(sx, 0.4, sz);
        g.add(leg);
        limbs.push(leg);
      }
    }

    g.add(torso, headContainer);
    return { group: g, limbs, spinParts: [], serpentSegments: [], jawsOrHead };
  }

  private buildRivalSerpent(resources: ResourceManager): ChaserAnimatedRig {
    const spec = CHASER_CATALOG[ChaserType.RIVAL_SERPENT];
    const g = new THREE.Group();
    const serpentSegments: THREE.Object3D[] = [];
    const jawsOrHead: THREE.Object3D[] = [];

    const bodyMat = resources.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: spec.primaryColor,
        emissive: 0x450a0a,
        emissiveIntensity: 0.35,
        roughness: 0.35,
        metalness: 0.25,
        clearcoat: 0.6,
      }),
    );
    const finMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: spec.accentColor,
        emissive: spec.accentColor,
        emissiveIntensity: 0.75,
        roughness: 0.25,
      }),
    );
    const eyeMat = resources.trackMaterial(
      new THREE.MeshBasicMaterial({ color: spec.eyeColor }),
    );

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.72, -0.9);
    const head = new THREE.Mesh(
      resources.trackGeometry(new THREE.BoxGeometry(1.15, 0.68, 1.35)),
      bodyMat,
    );
    headGroup.add(head);

    const hood = new THREE.Mesh(
      resources.trackGeometry(new THREE.BoxGeometry(1.75, 0.85, 0.28)),
      finMat,
    );
    hood.position.set(0, 0.1, 0.45);
    headGroup.add(hood);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(
        resources.trackGeometry(new THREE.SphereGeometry(0.14, 8, 8)),
        eyeMat,
      );
      eye.position.set(side * 0.45, 0.1, -0.55);
      headGroup.add(eye);
    }
    g.add(headGroup);
    jawsOrHead.push(headGroup);

    const segGeo = resources.trackGeometry(new THREE.BoxGeometry(0.92, 0.56, 0.75));
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Mesh(segGeo, bodyMat);
      seg.position.set((i % 2 === 0 ? 1 : -1) * 0.22, 0.48, i * 0.75);
      seg.scale.setScalar(1 - i * 0.14);
      g.add(seg);
      serpentSegments.push(seg);
    }
    return { group: g, limbs: [], spinParts: [], serpentSegments, jawsOrHead };
  }

  private buildMechGuardian(resources: ResourceManager): ChaserAnimatedRig {
    const spec = CHASER_CATALOG[ChaserType.MECH_GUARDIAN];
    const g = new THREE.Group();
    const spinParts: THREE.Object3D[] = [];
    const limbs: THREE.Object3D[] = [];

    const hullMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: spec.primaryColor,
        roughness: 0.28,
        metalness: 0.88,
      }),
    );
    const coreMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: spec.accentColor,
        emissive: spec.accentColor,
        emissiveIntensity: 1.0,
        roughness: 0.2,
      }),
    );
    const eyeMat = resources.trackMaterial(
      new THREE.MeshBasicMaterial({ color: spec.eyeColor }),
    );

    const chassis = new THREE.Mesh(
      resources.trackGeometry(new THREE.OctahedronGeometry(0.95, 0)),
      hullMat,
    );
    chassis.scale.set(1.2, 0.9, 1.4);
    chassis.position.set(0, 1.35, -0.3);

    const ring = new THREE.Mesh(
      resources.trackGeometry(new THREE.TorusGeometry(1.15, 0.08, 6, 20)),
      coreMat,
    );
    ring.rotation.x = Math.PI * 0.45;
    ring.position.set(0, 1.35, -0.3);
    spinParts.push(ring);

    const scanner = new THREE.Mesh(
      resources.trackGeometry(new THREE.BoxGeometry(0.95, 0.2, 0.22)),
      eyeMat,
    );
    scanner.position.set(0, 1.4, -1.45);

    const wingGeo = resources.trackGeometry(new THREE.BoxGeometry(0.22, 0.75, 1.3));
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(wingGeo, hullMat);
      wing.position.set(side * 1.15, 1.4, 0.1);
      wing.rotation.z = side * 0.35;
      g.add(wing);
      limbs.push(wing);
    }

    g.add(chassis, ring, scanner);
    return { group: g, limbs, spinParts, serpentSegments: [], jawsOrHead: [] };
  }

  private buildShadowStalker(resources: ResourceManager): ChaserAnimatedRig {
    const spec = CHASER_CATALOG[ChaserType.SHADOW_STALKER];
    const g = new THREE.Group();
    const spinParts: THREE.Object3D[] = [];
    const limbs: THREE.Object3D[] = [];

    const cloakMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: spec.primaryColor,
        emissive: 0x3b0764,
        emissiveIntensity: 0.55,
        roughness: 0.6,
        flatShading: true,
      }),
    );
    const wispMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: spec.accentColor,
        emissive: spec.accentColor,
        emissiveIntensity: 1.0,
        roughness: 0.2,
      }),
    );
    const eyeMat = resources.trackMaterial(
      new THREE.MeshBasicMaterial({ color: spec.eyeColor }),
    );

    const cloak = new THREE.Mesh(
      resources.trackGeometry(new THREE.ConeGeometry(1.05, 2.35, 6)),
      cloakMat,
    );
    cloak.position.set(0, 1.35, -0.2);

    const crown = new THREE.Mesh(
      resources.trackGeometry(new THREE.OctahedronGeometry(0.45, 0)),
      wispMat,
    );
    crown.position.set(0, 2.35, -0.4);
    spinParts.push(crown);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(
        resources.trackGeometry(new THREE.BoxGeometry(0.22, 0.12, 0.16)),
        eyeMat,
      );
      eye.position.set(side * 0.32, 1.65, -0.95);
      g.add(eye);

      const shard = new THREE.Mesh(
        resources.trackGeometry(new THREE.OctahedronGeometry(0.25, 0)),
        wispMat,
      );
      shard.position.set(side * 1.05, 1.5, -0.1);
      g.add(shard);
      limbs.push(shard);
    }

    g.add(cloak, crown);
    return { group: g, limbs, spinParts, serpentSegments: [], jawsOrHead: [] };
  }

  sync(
    active: boolean,
    phase: ChaserPhase,
    type: ChaserType,
    playerLaneX: number,
    playerDistanceS: number,
    distanceBehind: number,
    segments: readonly ActiveTrackSegment[],
    elapsedSeconds: number,
    dt: number,
    eagleState: EagleFlightState = 'NONE',
    eagleAltitudeMeters = 0,
    shadowForwardOffsetMeters = 0,
    carryingDebrisType: EagleDropDebrisType | null = null,
    dropHazards: readonly EagleDropHazard[] = [],
    visualForwardOffsetMeters = 20,
    lateralOffsetX = 0,
    bankAngleRad = 0,
    pitchAngleRad = -0.1,
    carryingDebrisSize: EagleDropSizeTier = 'MEDIUM',
  ): void {
    this.syncDropHazards(dropHazards, segments, elapsedSeconds);

    this.root.visible = active;
    if (!active) {
      this.currentLaneX = playerLaneX;
      this.eagleShadowRoot.visible = false;
      return;
    }

    this.currentLaneX = damp(this.currentLaneX, playerLaneX, 5.5, dt);
    const effectiveDist = phase === 'CAPTURED' ? 0.65 : distanceBehind;
    const urgency = clamp(1 - (effectiveDist - 1.2) / 48.0, 0, 1);

    const isEagle = type === ChaserType.PREDATOR_EAGLE;
    const hoverSway =
      phase === 'CAPTURED'
        ? 0
        : Math.sin(elapsedSeconds * (isEagle ? 2.8 : 4.2)) *
          (isEagle ? 0.45 - urgency * 0.15 : 0.28 - urgency * 0.1);

    if (isEagle) {
      const eagleS =
        phase === 'CAPTURED'
          ? Math.max(0, playerDistanceS - 0.65)
          : Math.max(0, playerDistanceS + visualForwardOffsetMeters);
      const flightBob =
        eagleState === 'DIVE_ATTACK' || phase === 'CAPTURED'
          ? 0
          : Math.sin(elapsedSeconds * 5.2) * 0.22;
      const altitude = Math.max(0.75, eagleAltitudeMeters + flightBob);
      const eagleX =
        phase === 'CAPTURED' ? playerLaneX : clamp(lateralOffsetX + hoverSway, -6.5, 6.5);

      const chaserPose = sampleTrackPathWorldPoseInto(segments, eagleS, eagleX, 0, this.poseScratch);

      this.root.position.set(chaserPose.x, chaserPose.y, chaserPose.z);
      this.root.rotation.y = chaserPose.yaw;
      this.root.rotation.x = 0;
      this.root.rotation.z = 0;
      this.root.scale.setScalar(phase === 'CAPTURED' ? 1.05 : 1.12);

      // Sombra dinâmica projetada diretamente na superfície do solo ou plataforma/rampa
      this.contactShadow.visible = false;
      const shadowS =
        eagleState === 'SHADOW_PASS' && shadowForwardOffsetMeters > 0
          ? Math.max(0, playerDistanceS + shadowForwardOffsetMeters)
          : eagleS;
      const shadowSurface = sampleTrackSurfaceStateInto(
        segments,
        shadowS,
        eagleX,
        altitude + 1.0,
        this.surfaceScratch,
      );
      const shadowPose = sampleTrackPathWorldPoseInto(
        segments,
        shadowS,
        eagleX,
        shadowSurface.floorY + 0.045,
        this.shadowPoseScratch,
      );
      const offTrackFade = clamp(1 - Math.max(0, Math.abs(eagleX) - 5.2) / 2.2, 0, 1);
      const altFade =
        eagleState === 'SHADOW_PASS'
          ? 0.54
          : eagleState === 'DIVE_ATTACK'
            ? clamp(0.68 - altitude * 0.025, 0.35, 0.7)
            : clamp(0.56 - altitude * 0.024, 0.16, 0.56);

      this.eagleShadowRoot.visible = offTrackFade > 0.04;
      this.eagleShadowRoot.position.set(shadowPose.x, shadowPose.y, shadowPose.z);
      this.eagleShadowRoot.rotation.y = shadowPose.yaw;
      this.eagleShadowSlope.rotation.x = shadowSurface.surfaceSlopeRad;

      const shadowSize =
        eagleState === 'SHADOW_PASS'
          ? 1.55
          : eagleState === 'DIVE_ATTACK'
            ? clamp(1.3 - altitude * 0.035, 0.85, 1.32)
            : clamp(1.42 - altitude * 0.03, 0.65, 1.45);
      this.eagleShadowMesh.scale.set(shadowSize, shadowSize * 0.95, 1);
      this.eagleShadowMat.opacity = altFade * offTrackFade;

      for (const [key, rig] of this.models.entries()) {
        const visible = key === type;
        rig.group.visible = visible;
        if (!visible || !rig.eagleMeta) continue;

        const meta = rig.eagleMeta;
        const groundOffsetY = Math.max(0, shadowSurface.floorY);
        meta.bodyRoot.position.y = groundOffsetY + altitude;
        meta.bodyRoot.rotation.x =
          phase === 'CAPTURED'
            ? -0.52
            : eagleState === 'DIVE_ATTACK'
              ? -0.48
              : pitchAngleRad;
        meta.bodyRoot.rotation.z = bankAngleRad + Math.sin(elapsedSeconds * 2.6) * 0.08;

        const flapSpeed =
          eagleState === 'DIVE_ATTACK' ? 2.5 : eagleState === 'RETREAT' ? 11.5 : 8.5;
        const flapAmp = eagleState === 'DIVE_ATTACK' ? 0.14 : 0.48;
        const flap = Math.sin(elapsedSeconds * flapSpeed) * flapAmp;
        const outerLag = Math.sin(elapsedSeconds * flapSpeed - 0.75) * (flapAmp * 0.85);
        const tuckYaw = eagleState === 'DIVE_ATTACK' ? 0.52 : 0.08;

        meta.leftWing.innerPivot.rotation.z = -flap;
        meta.leftWing.innerPivot.rotation.y = tuckYaw;
        meta.leftWing.outerPivot.rotation.z = -outerLag;

        meta.rightWing.innerPivot.rotation.z = flap;
        meta.rightWing.innerPivot.rotation.y = -tuckYaw;
        meta.rightWing.outerPivot.rotation.z = outerLag;

        meta.tailFan.rotation.x =
          eagleState === 'RETREAT' ? 0.25 : eagleState === 'DIVE_ATTACK' ? -0.18 : 0.05;
        meta.talonsGroup.rotation.x =
          eagleState === 'DIVE_ATTACK' || phase === 'CAPTURED' ? -0.68 : 0.22;

        if (carryingDebrisType) {
          meta.carryDebrisRoot.visible = true;
          const carryScale = getDropDebrisVisualScale(carryingDebrisType, carryingDebrisSize) * 0.72;
          meta.carryDebrisRoot.scale.setScalar(carryScale);
          for (const [dKey, meshGroup] of Object.entries(meta.carryDebrisByType)) {
            meshGroup.visible = dKey === carryingDebrisType;
          }
        } else {
          meta.carryDebrisRoot.visible = false;
        }
      }
      return;
    }

    this.eagleShadowRoot.visible = false;
    this.contactShadow.visible = true;

    const chaserS = Math.max(0, playerDistanceS - effectiveDist);
    const strideBob =
      phase === 'CAPTURED'
        ? 0.28
        : Math.abs(Math.sin(elapsedSeconds * (8 + urgency * 7))) * (0.16 + urgency * 0.2);

    const chaserPose = sampleTrackPathWorldPoseInto(
      segments,
      chaserS,
      this.currentLaneX + hoverSway,
      strideBob,
      this.poseScratch,
    );

    this.root.position.set(chaserPose.x, chaserPose.y, chaserPose.z);
    this.root.rotation.y = chaserPose.yaw;
    this.root.rotation.z = -hoverSway * 0.28;
    this.root.rotation.x = phase === 'CAPTURED' ? -0.44 : -urgency * 0.24;
    const farVisibilityBoost = effectiveDist > 26 ? 1.18 : 1.0;
    this.root.scale.setScalar(farVisibilityBoost);

    this.contactShadow.position.y = -strideBob + 0.03;
    this.contactShadow.scale.setScalar(clamp(1.15 - strideBob * 0.5, 0.7, 1.25));
    if (this.contactShadow.material instanceof THREE.MeshBasicMaterial) {
      this.contactShadow.material.opacity = 0.55;
    }

    for (const [key, rig] of this.models.entries()) {
      const visible = key === type;
      rig.group.visible = visible;
      if (!visible) continue;

      for (let i = 0; i < rig.limbs.length; i++) {
        const limb = rig.limbs[i];
        const phaseSign = i % 2 === 0 ? 1 : -1;
        limb.rotation.x = Math.sin(elapsedSeconds * (10 + urgency * 7)) * 0.55 * phaseSign;
      }

      for (let i = 0; i < rig.spinParts.length; i++) {
        rig.spinParts[i].rotation.z = elapsedSeconds * (3.5 + urgency * 3.0);
        rig.spinParts[i].rotation.y = elapsedSeconds * 2.4;
      }

      for (let i = 0; i < rig.serpentSegments.length; i++) {
        const seg = rig.serpentSegments[i];
        seg.position.x = Math.sin(elapsedSeconds * 9 - i * 0.85) * (0.26 + i * 0.04);
      }

      for (let i = 0; i < rig.jawsOrHead.length; i++) {
        rig.jawsOrHead[i].rotation.x =
          phase === 'CAPTURED' ? -0.3 : Math.sin(elapsedSeconds * 8) * (0.06 + urgency * 0.06);
      }
    }
  }

  private syncDropHazards(
    dropHazards: readonly EagleDropHazard[],
    segments: readonly ActiveTrackSegment[],
    elapsedSeconds: number,
  ): void {
    let slotIdx = 0;
    for (let i = 0; i < dropHazards.length && slotIdx < this.dropSlots.length; i++) {
      const drop = dropHazards[i];
      if (!drop.active) continue;

      const slot = this.dropSlots[slotIdx++];
      slot.debrisRoot.visible = true;
      slot.targetGroup.visible = true;

      // Posição real em voo parabólico e pouso
      const bodyPose = sampleTrackPathWorldPoseInto(
        segments,
        drop.currentS,
        drop.currentX,
        drop.currentHeightY,
        this.poseScratch,
      );
      slot.debrisRoot.position.set(bodyPose.x, bodyPose.y, bodyPose.z);
      slot.debrisRoot.rotation.y = bodyPose.yaw;

      const visualScale = getDropDebrisVisualScale(drop.debrisType, drop.sizeTier);
      const bounceSquash =
        drop.landingBounceTimer > 0
          ? 1 - Math.sin((drop.landingBounceTimer / 0.24) * Math.PI) * 0.22
          : 1;
      slot.debrisRoot.scale.set(
        visualScale * (2 - bounceSquash),
        visualScale * bounceSquash,
        visualScale * (2 - bounceSquash),
      );

      for (const [dKey, meshGroup] of Object.entries(slot.debrisByType)) {
        const isCurrent = dKey === drop.debrisType;
        meshGroup.visible = isCurrent;
        if (isCurrent) {
          if (drop.debrisType === 'CRYSTAL') {
            meshGroup.rotation.set(0, elapsedSeconds * 2.4, 0);
          } else if (!drop.landed) {
            meshGroup.rotation.set(elapsedSeconds * 3.1, elapsedSeconds * 1.4, elapsedSeconds * 2.2);
          } else {
            meshGroup.rotation.set(0, 0, 0);
          }
        }
      }

      // Alvo/sombra no chão ou topo da plataforma alinhado à superfície exata de impacto (curva + inclinação)
      const targetPose = sampleTrackPathWorldPoseInto(
        segments,
        drop.targetS,
        drop.laneX,
        drop.landingFloorY + 0.035,
        this.shadowPoseScratch,
      );
      slot.targetGroup.position.set(targetPose.x, targetPose.y, targetPose.z);
      slot.targetGroup.rotation.order = 'YXZ';
      slot.targetGroup.rotation.y = targetPose.yaw;
      slot.targetGroup.rotation.x = drop.landingSlopeRad ?? 0;

      const shadowScale = (drop.landed ? 1.06 : clamp(0.42 + drop.warningProgress * 0.72, 0.4, 1.15)) * visualScale;
      slot.shadowDisc.scale.setScalar(shadowScale);
      slot.warningRing.visible = !drop.landed;
      if (!drop.landed) {
        const pulse =
          (1.18 - drop.warningProgress * 0.28 + Math.sin(elapsedSeconds * 14) * 0.08) * visualScale;
        slot.warningRing.scale.setScalar(pulse);
      }
    }

    for (let i = slotIdx; i < this.dropSlots.length; i++) {
      this.dropSlots[i].debrisRoot.visible = false;
      this.dropSlots[i].targetGroup.visible = false;
    }
  }

  reset(): void {
    this.root.visible = false;
    this.eagleShadowRoot.visible = false;
    this.currentLaneX = 0;
    for (const slot of this.dropSlots) {
      slot.debrisRoot.visible = false;
      slot.targetGroup.visible = false;
    }
  }
}
