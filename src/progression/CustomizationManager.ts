import {
  BODY_EFFECT_CATALOG,
  BODY_SKIN_CATALOG,
  HAT_CATALOG,
  SECRET_CHARACTER_CATALOG,
  getBodyEffectById,
  getBodySkinById,
  getHatById,
  getSecretCharacterById,
  type BodyEffectSpec,
  type BodySkinSpec,
  type BodySkinVisualSpec,
  type HatSpec,
  type SecretWordCharacterSpec,
} from '../config/customizationConfig';
import { CurrencyManager } from '../economy/CurrencyManager';
import type { EnvironmentThemeId } from '../environments/themes/environmentCatalog';

export interface ActiveAppearanceLoadout {
  readonly skinId: string;
  readonly hatId: string;
  readonly effectId: string;
  readonly characterId: string | null;
  readonly skinVisual: BodySkinVisualSpec;
  readonly hat: HatSpec;
  readonly effect: BodyEffectSpec;
  readonly secretCharacter: SecretWordCharacterSpec | null;
}

export interface CustomizationProgressContext {
  readonly level: number;
  readonly currentBiomeId?: EnvironmentThemeId;
  readonly maxDistanceMeters?: number;
  readonly completedMissionsCount?: number;
  readonly totalChasesEscaped?: number;
  readonly totalEagleEscaped?: number;
  readonly totalFrontalDodged?: number;
  readonly unlockedSecretCharactersCount?: number;
}

export interface CosmeticUnlockAward {
  readonly kind: 'SKIN' | 'HAT' | 'EFFECT';
  readonly id: string;
  readonly name: string;
  readonly requirementText: string;
}

export class CustomizationManager {
  private readonly unlockedSkinIds = new Set<string>(['emerald']);
  private readonly unlockedHatIds = new Set<string>(['none']);
  private readonly unlockedEffectIds = new Set<string>(['none']);
  private readonly unlockedCharacterIds = new Set<string>();

  private selectedSkinId = 'emerald';
  private selectedHatId = 'none';
  private selectedEffectId = 'none';
  private selectedCharacterId: string | null = null;

  constructor(initial?: {
    unlockedSkins?: readonly string[];
    selectedSkinId?: string;
    unlockedHats?: readonly string[];
    selectedHatId?: string;
    unlockedEffects?: readonly string[];
    selectedEffectId?: string;
    unlockedCharacters?: readonly string[];
    selectedCharacterId?: string | null;
  }) {
    if (initial?.unlockedSkins) {
      for (const id of initial.unlockedSkins) {
        if (BODY_SKIN_CATALOG.some((s) => s.id === id)) this.unlockedSkinIds.add(id);
      }
    }
    if (initial?.selectedSkinId && this.unlockedSkinIds.has(initial.selectedSkinId)) {
      this.selectedSkinId = initial.selectedSkinId;
    }

    if (initial?.unlockedHats) {
      for (const id of initial.unlockedHats) {
        if (HAT_CATALOG.some((h) => h.id === id)) this.unlockedHatIds.add(id);
      }
    }
    if (initial?.selectedHatId && this.unlockedHatIds.has(initial.selectedHatId)) {
      this.selectedHatId = initial.selectedHatId;
    }

    if (initial?.unlockedEffects) {
      for (const id of initial.unlockedEffects) {
        if (BODY_EFFECT_CATALOG.some((e) => e.id === id)) this.unlockedEffectIds.add(id);
      }
    }
    if (initial?.selectedEffectId && this.unlockedEffectIds.has(initial.selectedEffectId)) {
      this.selectedEffectId = initial.selectedEffectId;
    }

    if (initial?.unlockedCharacters) {
      for (const id of initial.unlockedCharacters) {
        if (SECRET_CHARACTER_CATALOG.some((c) => c.id === id)) this.unlockedCharacterIds.add(id);
      }
    }
    if (
      initial?.selectedCharacterId &&
      this.unlockedCharacterIds.has(initial.selectedCharacterId)
    ) {
      this.selectedCharacterId = initial.selectedCharacterId;
    }
  }

  getUnlockedSkins(): string[] {
    return Array.from(this.unlockedSkinIds);
  }
  getUnlockedHats(): string[] {
    return Array.from(this.unlockedHatIds);
  }
  getUnlockedEffects(): string[] {
    return Array.from(this.unlockedEffectIds);
  }
  getUnlockedCharacters(): string[] {
    return Array.from(this.unlockedCharacterIds);
  }

  getSelectedSkinId(): string {
    return this.selectedSkinId;
  }
  getSelectedHatId(): string {
    return this.selectedHatId;
  }
  getSelectedEffectId(): string {
    return this.selectedEffectId;
  }
  getSelectedCharacterId(): string | null {
    return this.selectedCharacterId;
  }

  selectSkin(skinId: string): boolean {
    if (!this.unlockedSkinIds.has(skinId)) return false;
    this.selectedSkinId = skinId;
    this.selectedCharacterId = null;
    return true;
  }

  buySkin(
    skinId: string,
    currency: CurrencyManager,
  ): {
    ok: boolean;
    reason: 'SUCCESS' | 'ALREADY_OWNED' | 'INSUFFICIENT_FUNDS' | 'CHALLENGE_LOCKED' | 'INVALID';
  } {
    const spec: BodySkinSpec | undefined = BODY_SKIN_CATALOG.find((s) => s.id === skinId);
    if (!spec) return { ok: false, reason: 'INVALID' };
    if (this.unlockedSkinIds.has(skinId)) return { ok: false, reason: 'ALREADY_OWNED' };
    if (spec.unlockMethod !== 'PURCHASE' || spec.price <= 0) {
      return { ok: false, reason: 'CHALLENGE_LOCKED' };
    }
    const res = currency.spend(spec.price, skinId, 'SKIN');
    if (!res.success) return { ok: false, reason: 'INSUFFICIENT_FUNDS' };

    this.unlockedSkinIds.add(skinId);
    this.selectedSkinId = skinId;
    this.selectedCharacterId = null;
    return { ok: true, reason: 'SUCCESS' };
  }

  selectHat(hatId: string): boolean {
    if (!this.unlockedHatIds.has(hatId)) return false;
    this.selectedHatId = hatId;
    return true;
  }

  buyHat(
    hatId: string,
    currency: CurrencyManager,
  ): {
    ok: boolean;
    reason: 'SUCCESS' | 'ALREADY_OWNED' | 'INSUFFICIENT_FUNDS' | 'CHALLENGE_LOCKED' | 'INVALID';
  } {
    const spec: HatSpec | undefined = HAT_CATALOG.find((h) => h.id === hatId);
    if (!spec) return { ok: false, reason: 'INVALID' };
    if (this.unlockedHatIds.has(hatId)) return { ok: false, reason: 'ALREADY_OWNED' };
    if (spec.unlockMethod !== 'PURCHASE' || spec.price <= 0) {
      return { ok: false, reason: 'CHALLENGE_LOCKED' };
    }
    const res = currency.spend(spec.price, `hat_${hatId}`, 'SKIN');
    if (!res.success) return { ok: false, reason: 'INSUFFICIENT_FUNDS' };

    this.unlockedHatIds.add(hatId);
    this.selectedHatId = hatId;
    return { ok: true, reason: 'SUCCESS' };
  }

  selectEffect(effectId: string): boolean {
    if (!this.unlockedEffectIds.has(effectId)) return false;
    this.selectedEffectId = effectId;
    return true;
  }

  buyEffect(
    effectId: string,
    currency: CurrencyManager,
  ): {
    ok: boolean;
    reason: 'SUCCESS' | 'ALREADY_OWNED' | 'INSUFFICIENT_FUNDS' | 'CHALLENGE_LOCKED' | 'INVALID';
  } {
    const spec: BodyEffectSpec | undefined = BODY_EFFECT_CATALOG.find((e) => e.id === effectId);
    if (!spec) return { ok: false, reason: 'INVALID' };
    if (this.unlockedEffectIds.has(effectId)) return { ok: false, reason: 'ALREADY_OWNED' };
    if (spec.unlockMethod !== 'PURCHASE' || spec.price <= 0) {
      return { ok: false, reason: 'CHALLENGE_LOCKED' };
    }
    const res = currency.spend(spec.price, `effect_${effectId}`, 'SKIN');
    if (!res.success) return { ok: false, reason: 'INSUFFICIENT_FUNDS' };

    this.unlockedEffectIds.add(effectId);
    this.selectedEffectId = effectId;
    return { ok: true, reason: 'SUCCESS' };
  }

  /**
   * Avalia e desbloqueia automaticamente skins, chapéus e efeitos cujos requisitos
   * de nível, bioma, missão, conquista, maestria ou palavras secretas tenham sido atingidos.
   */
  evaluateProgressionUnlocks(ctx: CustomizationProgressContext): CosmeticUnlockAward[] {
    const awarded: CosmeticUnlockAward[] = [];
    const secretCount = ctx.unlockedSecretCharactersCount ?? this.unlockedCharacterIds.size;

    for (const skin of BODY_SKIN_CATALOG) {
      if (this.unlockedSkinIds.has(skin.id) || skin.unlockMethod === 'PURCHASE') continue;
      const t = skin.unlockTrigger;
      if (!t) continue;
      const met =
        (t.level !== undefined && ctx.level >= t.level) ||
        (t.biomeId !== undefined && ctx.currentBiomeId === t.biomeId) ||
        (t.minDistance !== undefined && (ctx.maxDistanceMeters ?? 0) >= t.minDistance) ||
        (t.minMissions !== undefined && (ctx.completedMissionsCount ?? 0) >= t.minMissions) ||
        (t.minChasesEscaped !== undefined &&
          (ctx.totalChasesEscaped ?? 0) >= t.minChasesEscaped) ||
        (t.minEagleEscaped !== undefined &&
          (ctx.totalEagleEscaped ?? 0) >= t.minEagleEscaped) ||
        (t.minFrontalDodged !== undefined &&
          (ctx.totalFrontalDodged ?? 0) >= t.minFrontalDodged) ||
        (t.minSecretWords !== undefined && secretCount >= t.minSecretWords);

      if (met) {
        this.unlockedSkinIds.add(skin.id);
        awarded.push({
          kind: 'SKIN',
          id: skin.id,
          name: skin.name,
          requirementText: skin.unlockRequirementText,
        });
      }
    }

    for (const hat of HAT_CATALOG) {
      if (this.unlockedHatIds.has(hat.id) || hat.unlockMethod === 'PURCHASE') continue;
      const t = hat.unlockTrigger;
      if (!t) continue;
      const met =
        (t.level !== undefined && ctx.level >= t.level) ||
        (t.minMissions !== undefined && (ctx.completedMissionsCount ?? 0) >= t.minMissions) ||
        (t.minChasesEscaped !== undefined &&
          (ctx.totalChasesEscaped ?? 0) >= t.minChasesEscaped) ||
        (t.minFrontalDodged !== undefined &&
          (ctx.totalFrontalDodged ?? 0) >= t.minFrontalDodged);
      if (met) {
        this.unlockedHatIds.add(hat.id);
        awarded.push({
          kind: 'HAT',
          id: hat.id,
          name: hat.name,
          requirementText: hat.unlockRequirementText,
        });
      }
    }

    for (const eff of BODY_EFFECT_CATALOG) {
      if (this.unlockedEffectIds.has(eff.id) || eff.unlockMethod === 'PURCHASE') continue;
      const t = eff.unlockTrigger;
      if (!t) continue;
      const met =
        (t.level !== undefined && ctx.level >= t.level) ||
        (t.minMissions !== undefined && (ctx.completedMissionsCount ?? 0) >= t.minMissions) ||
        (t.minChasesEscaped !== undefined &&
          (ctx.totalChasesEscaped ?? 0) >= t.minChasesEscaped) ||
        (t.minFrontalDodged !== undefined &&
          (ctx.totalFrontalDodged ?? 0) >= t.minFrontalDodged);
      if (met) {
        this.unlockedEffectIds.add(eff.id);
        awarded.push({
          kind: 'EFFECT',
          id: eff.id,
          name: eff.name,
          requirementText: eff.unlockRequirementText,
        });
      }
    }

    return awarded;
  }

  /**
   * Personagens secretos só podem ser desbloqueados por conclusão da palavra secreta, nunca por compra direta.
   */
  unlockSecretCharacterFromWord(characterId: string): boolean {
    if (!SECRET_CHARACTER_CATALOG.some((c) => c.id === characterId)) return false;
    if (this.unlockedCharacterIds.has(characterId)) return false;
    this.unlockedCharacterIds.add(characterId);
    return true;
  }

  selectSecretCharacter(characterId: string | null): boolean {
    if (characterId === null) {
      this.selectedCharacterId = null;
      return true;
    }
    if (!this.unlockedCharacterIds.has(characterId)) return false;
    const spec = getSecretCharacterById(characterId);
    if (!spec) return false;
    this.selectedCharacterId = characterId;
    return true;
  }

  resolveAppearance(overrides?: {
    skinId?: string;
    hatId?: string;
    effectId?: string;
    characterId?: string | null;
  }): ActiveAppearanceLoadout {
    const charId =
      overrides && 'characterId' in overrides ? overrides.characterId ?? null : this.selectedCharacterId;
    const secretChar = getSecretCharacterById(charId);
    const skinId = overrides?.skinId ?? this.selectedSkinId;
    const hatId = overrides?.hatId ?? (secretChar ? secretChar.defaultHatId : this.selectedHatId);
    const effectId =
      overrides?.effectId ?? (secretChar ? secretChar.defaultEffectId : this.selectedEffectId);

    const skinSpec = getBodySkinById(skinId);
    return {
      skinId: skinSpec.id,
      hatId,
      effectId,
      characterId: secretChar?.id ?? null,
      skinVisual: secretChar ? secretChar.skinVisual : skinSpec.visual,
      hat: getHatById(hatId),
      effect: getBodyEffectById(effectId),
      secretCharacter: secretChar,
    };
  }
}
