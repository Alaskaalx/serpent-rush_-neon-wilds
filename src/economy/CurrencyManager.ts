import type { PurchaseRecord } from '../storage/LocalStorageAdapter';
import { isNonNegativeInteger } from '../utils/validation';

export class CurrencyManager {
  private balance: number;
  private lifetimeEarned: number;
  private purchaseHistory: PurchaseRecord[];

  constructor(
    initialBalance = 0,
    initialLifetimeEarned = 0,
    initialHistory: readonly PurchaseRecord[] = [],
  ) {
    this.balance = isNonNegativeInteger(initialBalance) ? initialBalance : 0;
    this.lifetimeEarned = isNonNegativeInteger(initialLifetimeEarned)
      ? initialLifetimeEarned
      : 0;
    this.purchaseHistory = [...initialHistory];
  }

  getBalance(): number {
    return this.balance;
  }

  getLifetimeEarned(): number {
    return this.lifetimeEarned;
  }

  getPurchaseHistory(): readonly PurchaseRecord[] {
    return this.purchaseHistory;
  }

  canAfford(amount: number): boolean {
    return isNonNegativeInteger(amount) && this.balance >= amount;
  }

  earn(amount: number): number {
    if (!isNonNegativeInteger(amount) || amount === 0) return this.balance;
    this.balance += amount;
    this.lifetimeEarned += amount;
    return this.balance;
  }

  spend(
    amount: number,
    itemId: string,
    kind: 'POWERUP' | 'SKIN',
    transactionId?: string,
  ): { success: boolean; record?: PurchaseRecord } {
    if (!isNonNegativeInteger(amount) || amount <= 0) {
      return { success: false };
    }
    if (this.balance < amount) {
      return { success: false };
    }
    if (transactionId && this.purchaseHistory.some((r) => r.id === transactionId)) {
      return { success: false };
    }

    this.balance -= amount;
    const record: PurchaseRecord = {
      id: transactionId ?? `tx_${Date.now()}_${this.purchaseHistory.length + 1}`,
      itemId,
      kind,
      cost: amount,
      timestamp: Date.now(),
    };
    this.purchaseHistory = [record, ...this.purchaseHistory].slice(0, 100);
    return { success: true, record };
  }
}
