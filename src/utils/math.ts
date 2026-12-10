export interface AABB {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function sanitizeFinite(value: unknown, fallback = 0): number {
  return isFiniteNumber(value) ? value : fallback;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function lerp(start: number, end: number, alpha: number): number {
  const t = clamp(alpha, 0, 1);
  return start + (end - start) * t;
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  const safeDt = clamp(dt, 0, 0.25);
  const safeLambda = Math.max(0, sanitizeFinite(lambda, 0));
  return lerp(current, target, 1 - Math.exp(-safeLambda * safeDt));
}

export function aabbIntersects(a: AABB, b: AABB): boolean {
  return (
    a.minX <= b.maxX &&
    a.maxX >= b.minX &&
    a.minY <= b.maxY &&
    a.maxY >= b.minY &&
    a.minZ <= b.maxZ &&
    a.maxZ >= b.minZ
  );
}
