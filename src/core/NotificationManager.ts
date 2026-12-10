export type NoticePriority = 'HIGH' | 'MEDIUM' | 'LOW';

export interface ActiveNotice {
  readonly id: number;
  readonly priority: NoticePriority;
  readonly title: string;
  readonly subtitle?: string;
  readonly accentHex?: string;
  readonly remainingSeconds: number;
  readonly durationSeconds: number;
}

export interface CrystalBatchNotice {
  readonly gainedCount: number;
  readonly remainingSeconds: number;
}

interface QueuedNotice {
  readonly priority: NoticePriority;
  readonly title: string;
  readonly subtitle?: string;
  readonly accentHex?: string;
  readonly durationSeconds: number;
  readonly dedupeKey?: string;
}

const PRIORITY_RANK: Record<NoticePriority, number> = {
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

const DEFAULT_DURATION: Record<NoticePriority, number> = {
  HIGH: 3.4,
  MEDIUM: 2.1,
  LOW: 1.45,
};

export class NotificationManager {
  private nextId = 1;
  private active: ActiveNotice | null = null;
  private queue: QueuedNotice[] = [];
  private crystalBatchCount = 0;
  private crystalBatchTimer = 0;

  reset(): void {
    this.active = null;
    this.queue = [];
    this.crystalBatchCount = 0;
    this.crystalBatchTimer = 0;
  }

  /**
   * Consolida coletas sequenciais de cristais em um único contador silencioso
   * em vez de disparar banners repetitivos a cada cristal.
   */
  recordCrystalCollected(amount: number): void {
    const safe = Math.max(0, Math.floor(amount));
    if (safe <= 0) return;
    this.crystalBatchCount += safe;
    this.crystalBatchTimer = 1.45;
  }

  enqueue(input: {
    priority: NoticePriority;
    title: string;
    subtitle?: string;
    accentHex?: string;
    durationSeconds?: number;
    dedupeKey?: string;
  }): void {
    const duration = input.durationSeconds ?? DEFAULT_DURATION[input.priority];
    const item: QueuedNotice = {
      priority: input.priority,
      title: input.title,
      subtitle: input.subtitle,
      accentHex: input.accentHex,
      durationSeconds: duration,
      dedupeKey: input.dedupeKey,
    };

    if (item.dedupeKey) {
      this.queue = this.queue.filter((q) => q.dedupeKey !== item.dedupeKey);
    }

    // Se não há aviso ativo, exibe imediatamente
    if (!this.active) {
      this.activateNotice(item);
      return;
    }

    // Alta prioridade interrompe avisos de prioridade inferior (LOW/MEDIUM) para não perder eventos críticos
    if (PRIORITY_RANK[item.priority] > PRIORITY_RANK[this.active.priority]) {
      if (this.active.priority === 'MEDIUM' && this.active.remainingSeconds > 0.6) {
        this.queue.unshift({
          priority: this.active.priority,
          title: this.active.title,
          subtitle: this.active.subtitle,
          accentHex: this.active.accentHex,
          durationSeconds: Math.min(1.6, this.active.remainingSeconds),
        });
      }
      this.activateNotice(item);
      return;
    }

    // Evita acumular avisos LOW quando já existe fila relevante
    if (item.priority === 'LOW' && this.queue.length >= 2) {
      return;
    }

    // Insere mantendo ordem decrescente de prioridade e FIFO entre iguais
    let insertIdx = this.queue.length;
    for (let i = 0; i < this.queue.length; i++) {
      if (PRIORITY_RANK[item.priority] > PRIORITY_RANK[this.queue[i].priority]) {
        insertIdx = i;
        break;
      }
    }
    this.queue.splice(insertIdx, 0, item);

    if (this.queue.length > 6) {
      this.queue.length = 6;
    }
  }

  private activateNotice(item: QueuedNotice): void {
    this.active = {
      id: this.nextId++,
      priority: item.priority,
      title: item.title,
      subtitle: item.subtitle,
      accentHex: item.accentHex,
      remainingSeconds: item.durationSeconds,
      durationSeconds: item.durationSeconds,
    };
  }

  /**
   * Atualiza temporizadores da fila e do contador consolidado de cristais.
   * Retorna true se houve mudança de estado visível.
   */
  update(dt: number): boolean {
    let changed = false;

    if (this.crystalBatchTimer > 0) {
      this.crystalBatchTimer = Math.max(0, this.crystalBatchTimer - dt);
      if (this.crystalBatchTimer === 0 && this.crystalBatchCount > 0) {
        this.crystalBatchCount = 0;
        changed = true;
      }
    }

    if (this.active) {
      const nextRem = Math.max(0, this.active.remainingSeconds - dt);
      if (nextRem === 0) {
        this.active = null;
        if (this.queue.length > 0) {
          const next = this.queue.shift()!;
          this.activateNotice(next);
        }
        changed = true;
      } else {
        this.active = {
          ...this.active,
          remainingSeconds: nextRem,
        };
      }
    } else if (this.queue.length > 0) {
      this.activateNotice(this.queue.shift()!);
      changed = true;
    }

    return changed;
  }

  getActiveNotice(): ActiveNotice | null {
    return this.active;
  }

  getActiveText(): string | null {
    if (!this.active) return null;
    return this.active.subtitle ? `${this.active.title} — ${this.active.subtitle}` : this.active.title;
  }

  getCrystalBatchNotice(): CrystalBatchNotice | null {
    if (this.crystalBatchCount <= 0 || this.crystalBatchTimer <= 0) return null;
    return {
      gainedCount: this.crystalBatchCount,
      remainingSeconds: this.crystalBatchTimer,
    };
  }

  getQueueLength(): number {
    return this.queue.length;
  }
}
