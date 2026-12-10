import { POWERUP_CATALOG, PowerUpType, getSkinById } from '../config/economyConfig';
import { SkinManager } from '../progression/SkinManager';
import { CurrencyManager } from './CurrencyManager';
import { InventoryManager } from './InventoryManager';

export interface PurchaseResult {
  readonly ok: boolean;
  readonly reason: 'SUCCESS' | 'INSUFFICIENT_FUNDS' | 'ALREADY_OWNED' | 'STACK_FULL' | 'DUPLICATE_TX' | 'INVALID_ITEM';
  readonly newBalance: number;
}

export class ShopManager {
  private readonly currency: CurrencyManager;
  private readonly inventory: InventoryManager;
  private readonly skins: SkinManager;
  private readonly processedTransactionKeys = new Set<string>();
  private transactionInProgress = false;

  constructor(
    currency: CurrencyManager,
    inventory: InventoryManager,
    skins: SkinManager,
  ) {
    this.currency = currency;
    this.inventory = inventory;
    this.skins = skins;
  }

  buyPowerUp(type: PowerUpType, txKey?: string): PurchaseResult {
    if (this.transactionInProgress) {
      return { ok: false, reason: 'DUPLICATE_TX', newBalance: this.currency.getBalance() };
    }
    if (txKey && this.processedTransactionKeys.has(txKey)) {
      return { ok: false, reason: 'DUPLICATE_TX', newBalance: this.currency.getBalance() };
    }

    const spec = POWERUP_CATALOG[type];
    if (!spec) {
      return { ok: false, reason: 'INVALID_ITEM', newBalance: this.currency.getBalance() };
    }

    if (this.inventory.getCount(type) >= spec.maxStack) {
      return { ok: false, reason: 'STACK_FULL', newBalance: this.currency.getBalance() };
    }

    if (!this.currency.canAfford(spec.price)) {
      return { ok: false, reason: 'INSUFFICIENT_FUNDS', newBalance: this.currency.getBalance() };
    }

    this.transactionInProgress = true;
    try {
      const spendRes = this.currency.spend(spec.price, type, 'POWERUP', txKey);
      if (!spendRes.success) {
        return { ok: false, reason: 'INSUFFICIENT_FUNDS', newBalance: this.currency.getBalance() };
      }

      const added = this.inventory.addItem(type, 1);
      if (!added) {
        // Refund safety rollback if stack suddenly rejected
        this.currency.earn(spec.price);
        return { ok: false, reason: 'STACK_FULL', newBalance: this.currency.getBalance() };
      }

      if (txKey) {
        this.processedTransactionKeys.add(txKey);
      }
      return { ok: true, reason: 'SUCCESS', newBalance: this.currency.getBalance() };
    } finally {
      this.transactionInProgress = false;
    }
  }

  buySkin(skinId: string, txKey?: string): PurchaseResult {
    if (this.transactionInProgress) {
      return { ok: false, reason: 'DUPLICATE_TX', newBalance: this.currency.getBalance() };
    }
    if (txKey && this.processedTransactionKeys.has(txKey)) {
      return { ok: false, reason: 'DUPLICATE_TX', newBalance: this.currency.getBalance() };
    }

    const spec = getSkinById(skinId);
    if (spec.id !== skinId) {
      return { ok: false, reason: 'INVALID_ITEM', newBalance: this.currency.getBalance() };
    }

    if (this.skins.isUnlocked(skinId)) {
      return { ok: false, reason: 'ALREADY_OWNED', newBalance: this.currency.getBalance() };
    }

    if (!this.currency.canAfford(spec.price)) {
      return { ok: false, reason: 'INSUFFICIENT_FUNDS', newBalance: this.currency.getBalance() };
    }

    this.transactionInProgress = true;
    try {
      const spendRes = this.currency.spend(spec.price, skinId, 'SKIN', txKey);
      if (!spendRes.success) {
        return { ok: false, reason: 'INSUFFICIENT_FUNDS', newBalance: this.currency.getBalance() };
      }

      this.skins.unlockSkin(skinId);
      this.skins.selectSkin(skinId);

      if (txKey) {
        this.processedTransactionKeys.add(txKey);
      }
      return { ok: true, reason: 'SUCCESS', newBalance: this.currency.getBalance() };
    } finally {
      this.transactionInProgress = false;
    }
  }
}
