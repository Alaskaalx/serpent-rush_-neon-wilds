export class ObjectPool<T> {
  private readonly available: T[] = [];
  private readonly active = new Set<T>();
  private readonly factory: () => T;
  private readonly onReset?: (item: T) => void;
  private readonly maxSize: number;

  constructor(
    factory: () => T,
    initialSize = 0,
    maxSize = 256,
    onReset?: (item: T) => void,
  ) {
    this.factory = factory;
    this.maxSize = Math.max(1, maxSize);
    this.onReset = onReset;

    const preload = Math.min(Math.max(0, initialSize), this.maxSize);
    for (let i = 0; i < preload; i++) {
      this.available.push(this.factory());
    }
  }

  acquire(): T {
    const item = this.available.length > 0 ? this.available.pop()! : this.factory();
    this.active.add(item);
    return item;
  }

  release(item: T): boolean {
    if (!this.active.delete(item)) {
      return false;
    }
    if (this.onReset) {
      this.onReset(item);
    }
    if (this.available.length + this.active.size < this.maxSize) {
      this.available.push(item);
    }
    return true;
  }

  releaseAll(): void {
    for (const item of this.active) {
      if (this.onReset) {
        this.onReset(item);
      }
      if (this.available.length < this.maxSize) {
        this.available.push(item);
      }
    }
    this.active.clear();
  }

  get activeCount(): number {
    return this.active.size;
  }

  get availableCount(): number {
    return this.available.length;
  }
}
