import { SKIN_CATALOG, getSkinById, type SnakeSkinSpec } from '../config/economyConfig';

export class SkinManager {
  private readonly unlockedIds = new Set<string>(['emerald']);
  private selectedId = 'emerald';

  constructor(initialUnlocked: readonly string[] = ['emerald'], initialSelected = 'emerald') {
    for (const id of initialUnlocked) {
      if (SKIN_CATALOG.some((s) => s.id === id)) {
        this.unlockedIds.add(id);
      }
    }
    if (this.unlockedIds.has(initialSelected)) {
      this.selectedId = initialSelected;
    }
  }

  getAllSkins(): readonly SnakeSkinSpec[] {
    return SKIN_CATALOG;
  }

  getUnlockedIds(): string[] {
    return Array.from(this.unlockedIds);
  }

  isUnlocked(skinId: string): boolean {
    return this.unlockedIds.has(skinId);
  }

  getSelectedSkinId(): string {
    return this.selectedId;
  }

  getSelectedSkin(): SnakeSkinSpec {
    return getSkinById(this.selectedId);
  }

  unlockSkin(skinId: string): boolean {
    if (!SKIN_CATALOG.some((s) => s.id === skinId)) return false;
    if (this.unlockedIds.has(skinId)) return false;
    this.unlockedIds.add(skinId);
    return true;
  }

  selectSkin(skinId: string): boolean {
    if (!this.unlockedIds.has(skinId)) return false;
    this.selectedId = skinId;
    return true;
  }

  unlockByLevel(playerLevel: number): string[] {
    const newlyUnlocked: string[] = [];
    for (const skin of SKIN_CATALOG) {
      if (skin.price === 0 && playerLevel >= skin.unlockLevel && !this.unlockedIds.has(skin.id)) {
        this.unlockedIds.add(skin.id);
        newlyUnlocked.push(skin.id);
      }
    }
    return newlyUnlocked;
  }
}
