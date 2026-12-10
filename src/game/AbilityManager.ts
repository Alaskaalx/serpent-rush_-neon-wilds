import {
  ABILITY_CATALOG,
  ABILITY_MAX_LEVEL,
  ALL_ABILITY_IDS,
  AbilityId,
  clampAbilityLevel,
  getAbilityStatsAtLevel,
  type AbilityLevelStats,
} from '../config/abilityConfig';
import { PowerUpType } from '../config/economyConfig';
import { CurrencyManager } from '../economy/CurrencyManager';
import { InventoryManager } from '../economy/InventoryManager';
import { CollectibleType, type CollectibleInstance } from './Collectible';
import { getObstacleWorldHitbox, type ObstacleInstance } from './Obstacle';

export const NATIVE_CRYSTAL_MAGNET = {
  rangeMeters: 2.15,
  pullSpeed: 9.8,
} as const;

export interface PersistedAbilityEntry {
  readonly unlocked: boolean;
  readonly level: number;
}

export type PersistedAbilitiesRecord = Record<AbilityId, PersistedAbilityEntry>;

export type ShieldAvailabilityState =
  | 'UNOWNED'
  | 'AVAILABLE'
  | 'EQUIPPED'
  | 'ACTIVE'
  | 'CONSUMED';

export interface ActivePickupSnapshot {
  readonly abilityId: AbilityId;
  readonly name: string;
  readonly level: number;
  readonly remainingSeconds: number;
  readonly totalSeconds: number;
  readonly guardHitsRemaining: number;
}

export interface AbilityRuntimeSnapshot {
  readonly equippedId: AbilityId; // Sempre AbilityId.SHIELD (habilidade equipada via inventário)
  readonly level: number;
  readonly active: boolean; // Estado do Escudo em corrida
  readonly shieldEquipped: boolean;
  readonly shieldCount: number;
  readonly shieldConsumed: boolean;
  readonly shieldStatus: ShieldAvailabilityState;
  readonly remainingDurationSeconds: number | null; // null = Escudo ativo até sofrer colisão
  readonly totalDurationSeconds: number | null;
  readonly cooldownRemainingSeconds: number;
  readonly cooldownTotalSeconds: number;
  readonly readyToActivate: boolean;
  readonly guardHitsRemaining: number;
  readonly activePickups: readonly ActivePickupSnapshot[];
}

export type AbilityCollisionOutcome = 'NONE' | 'INVULNERABLE' | 'SHIELD_BROKEN' | 'GUARD_BLOCKED';

interface ActivePickupRuntime {
  abilityId: AbilityId;
  level: number;
  remainingSeconds: number;
  totalSeconds: number;
  guardHitsRemaining: number;
}

export function createDefaultAbilitiesRecord(): PersistedAbilitiesRecord {
  return {
    [AbilityId.SHIELD]: { unlocked: true, level: 1 },
    [AbilityId.MAGNET]: { unlocked: true, level: 1 },
    [AbilityId.SPEED_BOOST]: { unlocked: true, level: 1 },
    [AbilityId.CRYSTAL_MULTIPLIER]: { unlocked: true, level: 1 },
    [AbilityId.HIGH_JUMP]: { unlocked: true, level: 1 },
    [AbilityId.TIME_SLOW]: { unlocked: true, level: 1 },
    [AbilityId.OBSTACLE_GUARD]: { unlocked: true, level: 1 },
    [AbilityId.WIDE_COLLECT]: { unlocked: true, level: 1 },
    [AbilityId.PHASE_DASH]: { unlocked: true, level: 1 },
  };
}

export class AbilityManager {
  private readonly entries: PersistedAbilitiesRecord;
  private readonly inventory: InventoryManager;
  private equippedId: AbilityId = AbilityId.SHIELD;

  // Estado do Escudo comprado na Loja e equipado manualmente
  private shieldEquipped: boolean;
  private shieldConsumedNotice: boolean;
  private active = false;
  private cooldownRemainingSeconds = 0;
  private cooldownTotalSeconds = 26;
  private invulnerableTimer = 0;
  private usedAbilityThisRun = false;

  // Estado independente de poderes temporários coletados na pista
  private readonly activePickups = new Map<AbilityId, ActivePickupRuntime>();

  constructor(
    initialEntries?: Partial<PersistedAbilitiesRecord>,
    _initialEquippedId: AbilityId = AbilityId.SHIELD,
    inventory?: InventoryManager,
    initialShieldEquipped = false,
    initialShieldConsumedNotice = false,
  ) {
    this.entries = createDefaultAbilitiesRecord();
    if (initialEntries) {
      for (const id of ALL_ABILITY_IDS) {
        const entry = initialEntries[id];
        if (entry) {
          this.entries[id] = {
            unlocked: true,
            level: clampAbilityLevel(entry.level),
          };
        }
      }
    }
    this.inventory = inventory ?? new InventoryManager();
    const initialCount = this.inventory.getCount(PowerUpType.SHIELD);
    this.shieldEquipped = initialCount > 0 && initialShieldEquipped;
    this.shieldConsumedNotice = initialCount === 0 && initialShieldConsumedNotice;
    this.equippedId = AbilityId.SHIELD;
  }

  getAllEntries(): PersistedAbilitiesRecord {
    const copy = createDefaultAbilitiesRecord();
    for (const id of ALL_ABILITY_IDS) {
      copy[id] = { ...this.entries[id] };
    }
    return copy;
  }

  isUnlocked(id: AbilityId): boolean {
    return this.entries[id].unlocked;
  }

  getLevel(id: AbilityId): number {
    return this.entries[id].level;
  }

  getStats(id: AbilityId): AbilityLevelStats {
    return getAbilityStatsAtLevel(id, this.entries[id].level);
  }

  getEquippedId(): AbilityId {
    return this.equippedId;
  }

  getShieldCount(): number {
    return this.inventory.getCount(PowerUpType.SHIELD);
  }

  isShieldEquipped(): boolean {
    return this.shieldEquipped && this.getShieldCount() > 0;
  }

  isShieldConsumedNotice(): boolean {
    return this.shieldConsumedNotice && this.getShieldCount() === 0;
  }

  getShieldAvailability(): ShieldAvailabilityState {
    if (this.active) return 'ACTIVE';
    if (this.isShieldEquipped()) return 'EQUIPPED';
    if (this.getShieldCount() > 0) return 'AVAILABLE';
    if (this.shieldConsumedNotice) return 'CONSUMED';
    return 'UNOWNED';
  }

  equipShield(equip: boolean): boolean {
    if (!equip) {
      this.shieldEquipped = false;
      this.active = false;
      return true;
    }
    if (this.getShieldCount() <= 0) {
      this.shieldEquipped = false;
      return false;
    }
    this.shieldEquipped = true;
    this.shieldConsumedNotice = false;
    return true;
  }

  onShieldPurchased(): void {
    if (this.getShieldCount() > 0) {
      this.shieldConsumedNotice = false;
    }
  }

  /**
   * Somente o Escudo (AbilityId.SHIELD) pode ficar equipado via Inventário/Loja.
   * Demais poderes são coletáveis diretamente na pista durante a partida.
   */
  equipAbility(id: AbilityId): boolean {
    if (id !== AbilityId.SHIELD) return false;
    return this.equipShield(true);
  }

  unlockAbility(
    id: AbilityId,
    _currency: CurrencyManager,
  ): { ok: boolean; reason: 'SUCCESS' | 'ALREADY_UNLOCKED' | 'INSUFFICIENT_FUNDS' } {
    if (this.entries[id].unlocked) {
      return { ok: false, reason: 'ALREADY_UNLOCKED' };
    }
    this.entries[id] = { unlocked: true, level: 1 };
    return { ok: true, reason: 'SUCCESS' };
  }

  upgradeAbility(
    id: AbilityId,
    currency: CurrencyManager,
  ): { ok: boolean; reason: 'SUCCESS' | 'LOCKED' | 'MAX_LEVEL' | 'INSUFFICIENT_FUNDS'; newLevel: number } {
    const entry = this.entries[id];
    if (!entry.unlocked) {
      return { ok: false, reason: 'LOCKED', newLevel: entry.level };
    }
    if (entry.level >= ABILITY_MAX_LEVEL) {
      return { ok: false, reason: 'MAX_LEVEL', newLevel: entry.level };
    }
    const stats = getAbilityStatsAtLevel(id, entry.level);
    const cost = stats.upgradeCostToNext ?? 0;
    if (cost > 0) {
      const res = currency.spend(cost, `ability_lvl_${id}_${entry.level + 1}`, 'POWERUP');
      if (!res.success) {
        return { ok: false, reason: 'INSUFFICIENT_FUNDS', newLevel: entry.level };
      }
    }
    const nextLevel = clampAbilityLevel(entry.level + 1);
    this.entries[id] = { unlocked: true, level: nextLevel };
    return { ok: true, reason: 'SUCCESS', newLevel: nextLevel };
  }

  resetRunState(): void {
    this.active = false;
    this.cooldownRemainingSeconds = 0;
    this.cooldownTotalSeconds = this.getStats(AbilityId.SHIELD).cooldownSeconds;
    this.invulnerableTimer = 0;
    this.usedAbilityThisRun = false;
    this.activePickups.clear();
    if (this.getShieldCount() <= 0) {
      this.shieldEquipped = false;
    }
  }

  hasUsedAbilityThisRun(): boolean {
    return this.usedAbilityThisRun;
  }

  canActivate(): boolean {
    return (
      !this.active &&
      this.cooldownRemainingSeconds <= 0 &&
      this.isShieldEquipped()
    );
  }

  /**
   * Ativa EXCLUSIVAMENTE o Escudo comprado na Loja e equipado no Inventário.
   */
  activateEquipped(isPlaying: boolean): boolean {
    if (!isPlaying) return false;
    if (!this.canActivate()) return false;

    const stats = this.getStats(AbilityId.SHIELD);
    this.active = true;
    this.cooldownTotalSeconds = stats.cooldownSeconds;
    this.cooldownRemainingSeconds = 0;
    this.usedAbilityThisRun = true;
    return true;
  }

  /**
   * Ativa um poder coletado na pista (MAGNET, SPEED_BOOST, CRYSTAL_MULTIPLIER, HIGH_JUMP,
   * TIME_SLOW, OBSTACLE_GUARD, WIDE_COLLECT, PHASE_DASH). Escudo NUNCA é concedido grátis.
   */
  collectTrackPickup(abilityId: AbilityId): ActivePickupSnapshot | null {
    if (abilityId === AbilityId.SHIELD) {
      return null;
    }

    const stats = this.getStats(abilityId);
    const totalSeconds = stats.durationSeconds ?? 8;
    const runtime: ActivePickupRuntime = {
      abilityId,
      level: stats.level,
      remainingSeconds: totalSeconds,
      totalSeconds,
      guardHitsRemaining: stats.guardHits,
    };
    this.activePickups.set(abilityId, runtime);

    return {
      abilityId,
      name: ABILITY_CATALOG[abilityId].name,
      level: stats.level,
      remainingSeconds: totalSeconds,
      totalSeconds,
      guardHitsRemaining: runtime.guardHitsRemaining,
    };
  }

  grantReviveInvulnerability(seconds = 2.4): void {
    this.invulnerableTimer = Math.max(this.invulnerableTimer, seconds);
  }

  interruptSpeedBoost(): boolean {
    return this.activePickups.delete(AbilityId.SPEED_BOOST);
  }

  update(dt: number): void {
    if (!Number.isFinite(dt) || dt <= 0) return;

    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt);
    }

    if (
      !this.active &&
      this.cooldownRemainingSeconds > 0 &&
      this.isShieldEquipped()
    ) {
      this.cooldownRemainingSeconds = Math.max(0, this.cooldownRemainingSeconds - dt);
    }

    // Atualiza pickups coletados na pista de forma independente
    for (const [id, pickup] of this.activePickups.entries()) {
      pickup.remainingSeconds -= dt;
      if (pickup.remainingSeconds <= 0) {
        this.activePickups.delete(id);
      }
    }
  }

  private consumeShieldUnitOnImpact(): void {
    const stats = this.getStats(AbilityId.SHIELD);
    this.active = false;
    this.inventory.consumeItem(PowerUpType.SHIELD, 1);
    const remaining = this.getShieldCount();
    this.cooldownTotalSeconds = stats.cooldownSeconds;
    if (remaining <= 0) {
      this.shieldEquipped = false;
      this.shieldConsumedNotice = true;
      this.cooldownRemainingSeconds = 0;
    } else {
      this.shieldEquipped = true;
      this.shieldConsumedNotice = false;
      this.cooldownRemainingSeconds = stats.cooldownSeconds;
    }
  }

  isActive(id?: AbilityId): boolean {
    if (id === undefined) {
      return this.active || this.activePickups.size > 0;
    }
    if (id === AbilityId.SHIELD) {
      return this.active;
    }
    return this.activePickups.has(id);
  }

  isShieldActive(): boolean {
    return this.active;
  }

  isInvulnerable(): boolean {
    if (this.invulnerableTimer > 0) return true;
    const phase = this.activePickups.get(AbilityId.PHASE_DASH);
    return phase !== undefined && this.getStats(AbilityId.PHASE_DASH).phaseInvulnerable;
  }

  consumeOnObstacleCollision(): AbilityCollisionOutcome {
    if (this.isInvulnerable()) {
      return 'INVULNERABLE';
    }

    const guard = this.activePickups.get(AbilityId.OBSTACLE_GUARD);
    if (guard && guard.guardHitsRemaining > 0) {
      guard.guardHitsRemaining -= 1;
      this.invulnerableTimer = Math.max(this.invulnerableTimer, 0.75);
      if (guard.guardHitsRemaining <= 0) {
        this.activePickups.delete(AbilityId.OBSTACLE_GUARD);
      }
      return 'GUARD_BLOCKED';
    }

    if (this.isShieldActive()) {
      this.consumeShieldUnitOnImpact();
      this.invulnerableTimer = Math.max(this.invulnerableTimer, 1.45);
      return 'SHIELD_BROKEN';
    }

    return 'NONE';
  }

  consumeShieldOnChaserCapture(): boolean {
    if (!this.isShieldActive()) return false;
    this.consumeShieldUnitOnImpact();
    this.invulnerableTimer = Math.max(this.invulnerableTimer, 1.6);
    return true;
  }

  getSpeedMultiplier(): number {
    let mult = 1;
    if (this.activePickups.has(AbilityId.SPEED_BOOST)) {
      mult *= this.getStats(AbilityId.SPEED_BOOST).speedMultiplier;
    }
    if (this.activePickups.has(AbilityId.PHASE_DASH)) {
      mult *= this.getStats(AbilityId.PHASE_DASH).speedMultiplier;
    }
    if (this.activePickups.has(AbilityId.TIME_SLOW)) {
      mult *= this.getStats(AbilityId.TIME_SLOW).speedMultiplier;
    }
    return mult;
  }

  getJumpMultiplier(): number {
    if (!this.activePickups.has(AbilityId.HIGH_JUMP)) return 1;
    return this.getStats(AbilityId.HIGH_JUMP).jumpMultiplier;
  }

  getCrystalMultiplier(): number {
    let mult = 1;
    if (this.activePickups.has(AbilityId.CRYSTAL_MULTIPLIER)) {
      mult = Math.max(mult, this.getStats(AbilityId.CRYSTAL_MULTIPLIER).crystalMultiplier);
    }
    return mult;
  }

  getCollectRadiusBonus(): number {
    let bonus = 0;
    if (this.activePickups.has(AbilityId.WIDE_COLLECT)) {
      bonus += this.getStats(AbilityId.WIDE_COLLECT).collectRadiusBonus;
    }
    if (this.activePickups.has(AbilityId.MAGNET)) {
      bonus += 0.35;
    }
    return bonus;
  }

  applyMagnetAttraction(
    dt: number,
    snakeTrackPos: { x: number; y: number; z: number },
    collectibles: readonly CollectibleInstance[],
    obstacles: readonly ObstacleInstance[],
  ): void {
    const hasMagnet = this.activePickups.has(AbilityId.MAGNET);
    const hasWide = this.activePickups.has(AbilityId.WIDE_COLLECT);

    const magnetStats = hasMagnet ? this.getStats(AbilityId.MAGNET) : null;
    const wideStats = hasWide ? this.getStats(AbilityId.WIDE_COLLECT) : null;
    const boostedRange = Math.max(
      magnetStats ? magnetStats.magnetRangeMeters : 0,
      wideStats ? 2.8 + wideStats.collectRadiusBonus : 0,
    );
    const boostedPullSpeed = magnetStats ? magnetStats.magnetPullSpeed : 18;

    for (let i = 0; i < collectibles.length; i++) {
      const col = collectibles[i];
      if (!col.active || col.collected) continue;

      const isCrystal =
        col.type === CollectibleType.COMMON_CRYSTAL || col.type === CollectibleType.RARE_CRYSTAL;
      const effectiveRange =
        hasMagnet || hasWide
          ? boostedRange
          : isCrystal
            ? NATIVE_CRYSTAL_MAGNET.rangeMeters
            : 0;
      if (effectiveRange <= 0) continue;

      const effectiveSpeed =
        hasMagnet || hasWide ? boostedPullSpeed : NATIVE_CRYSTAL_MAGNET.pullSpeed;

      const dx = snakeTrackPos.x - col.x;
      const dy = snakeTrackPos.y + 0.45 - col.y;
      const dz = snakeTrackPos.z - col.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq > effectiveRange * effectiveRange || distSq < 0.01) continue;

      // Impede que o ímã atravesse obstáculos sólidos na linha de coleta
      let blocked = false;
      const minZ = Math.min(snakeTrackPos.z, col.z);
      const maxZ = Math.max(snakeTrackPos.z, col.z);
      for (let j = 0; j < obstacles.length; j++) {
        const obs = obstacles[j];
        if (!obs.active) continue;
        const box = getObstacleWorldHitbox(obs);
        if (box.maxY <= 0.7 || box.maxZ < minZ || box.minZ > maxZ) continue;
        const obsZ = (box.minZ + box.maxZ) * 0.5;
        const t = Math.abs(dz) > 0.01 ? (obsZ - snakeTrackPos.z) / (col.z - snakeTrackPos.z) : 0.5;
        if (t < 0 || t > 1) continue;
        const xAtObs = snakeTrackPos.x + (col.x - snakeTrackPos.x) * t;
        if (xAtObs >= box.minX - 0.25 && xAtObs <= box.maxX + 0.25) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      const dist = Math.sqrt(distSq);
      const step = Math.min(dist, effectiveSpeed * dt);
      col.x += (dx / dist) * step;
      col.y += (dy / dist) * step;
      col.z += (dz / dist) * step;
    }
  }

  getRuntimeSnapshot(): AbilityRuntimeSnapshot {
    const shieldStats = this.getStats(AbilityId.SHIELD);
    const guardPickup = this.activePickups.get(AbilityId.OBSTACLE_GUARD);
    const activePickups: ActivePickupSnapshot[] = [];
    for (const pickup of this.activePickups.values()) {
      activePickups.push({
        abilityId: pickup.abilityId,
        name: ABILITY_CATALOG[pickup.abilityId].name,
        level: pickup.level,
        remainingSeconds: Math.round(pickup.remainingSeconds * 10) / 10,
        totalSeconds: pickup.totalSeconds,
        guardHitsRemaining: pickup.guardHitsRemaining,
      });
    }

    return {
      equippedId: AbilityId.SHIELD,
      level: shieldStats.level,
      active: this.active,
      shieldEquipped: this.isShieldEquipped(),
      shieldCount: this.getShieldCount(),
      shieldConsumed: this.isShieldConsumedNotice(),
      shieldStatus: this.getShieldAvailability(),
      remainingDurationSeconds: null,
      totalDurationSeconds: null,
      cooldownRemainingSeconds: Math.round(this.cooldownRemainingSeconds * 10) / 10,
      cooldownTotalSeconds: this.cooldownTotalSeconds,
      readyToActivate: this.canActivate(),
      guardHitsRemaining: guardPickup?.guardHitsRemaining ?? 0,
      activePickups,
    };
  }
}
