import { ALL_POWERUP_TYPES, POWERUP_CATALOG, PowerUpType } from '../config/economyConfig';

export class InventoryManager {
  private readonly items = new Map<PowerUpType, number>();

  constructor(initial?: Partial<Record<PowerUpType, number>>) {
    for (const type of ALL_POWERUP_TYPES) {
      const qty = initial?.[type];
      const safeQty =
        typeof qty === 'number' && Number.isInteger(qty) && qty >= 0
          ? Math.min(qty, POWERUP_CATALOG[type].maxStack)
          : 0;
      this.items.set(type, safeQty);
    }
  }

  getCount(type: PowerUpType): number {
    return this.items.get(type) ?? 0;
  }

  getAllCounts(): Record<PowerUpType, number> {
    return {
      [PowerUpType.MAGNET]: this.getCount(PowerUpType.MAGNET),
      [PowerUpType.SHIELD]: this.getCount(PowerUpType.SHIELD),
      [PowerUpType.SPEED_BOOST]: this.getCount(PowerUpType.SPEED_BOOST),
      [PowerUpType.CRYSTAL_MULTIPLIER]: this.getCount(PowerUpType.CRYSTAL_MULTIPLIER),
      [PowerUpType.HIGH_JUMP]: this.getCount(PowerUpType.HIGH_JUMP),
      [PowerUpType.TIME_SLOW]: this.getCount(PowerUpType.TIME_SLOW),
      [PowerUpType.REVIVE]: this.getCount(PowerUpType.REVIVE),
    };
  }

  addItem(type: PowerUpType, quantity = 1): boolean {
    if (!Number.isInteger(quantity) || quantity <= 0) return false;
    const current = this.getCount(type);
    const maxStack = POWERUP_CATALOG[type].maxStack;
    if (current >= maxStack) return false;
    this.items.set(type, Math.min(maxStack, current + quantity));
    return true;
  }

  consumeItem(type: PowerUpType, quantity = 1): boolean {
    if (!Number.isInteger(quantity) || quantity <= 0) return false;
    const current = this.getCount(type);
    if (current < quantity) return false;
    this.items.set(type, current - quantity);
    return true;
  }
}
