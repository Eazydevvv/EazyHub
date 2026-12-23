// Shared client/server policy. Firestore rules independently enforce these exact slots.
export const BASE_PRODUCT_LIMIT = 10;
export const capacityTiers = [20, 50, 100] as const;
export type CapacityTier = typeof capacityTiers[number];
export const capacityPrices: Record<CapacityTier, number> = { 20: 200_000, 50: 500_000, 100: 1_000_000 };

export type ProductCapacity = { limit: number; expiresAt: number | null };
export function isCapacityTier(value: unknown): value is CapacityTier {
  return capacityTiers.some(tier => tier === value);
}

export function currentProductCapacity(value: unknown, now = Date.now()): ProductCapacity {
  if (value && typeof value === "object" && "limit" in value && "expiresAt" in value && isCapacityTier(value.limit)) {
    const expiry = value.expiresAt;
    const end = expiry && typeof expiry === "object" && "toMillis" in expiry &&
      typeof expiry.toMillis === "function" ? expiry.toMillis() : null;
    if (typeof end === "number" && Number.isFinite(end) && end > now) return { limit: value.limit, expiresAt: end };
  }
  return { limit: BASE_PRODUCT_LIMIT, expiresAt: null };
}

export function productSlot(index: number) {
  return `slot-${String(index).padStart(2, "0")}`;
}

export function slotNumber(id: string): number | null {
  if (!/^slot-(0[1-9]|[1-9][0-9]|100)$/.test(id)) return null;
  return Number(id.slice(5));
}

export function withinProductCapacity(id: string, limit: number) {
  const number = slotNumber(id);
  return number !== null && number <= limit;
}

export function nextCapacityPeriod(existing: ProductCapacity, tier: CapacityTier, now: number) {
  // Higher tiers start a fresh full year. Same-tier renewals preserve remaining time.
  // Never replace an active higher tier with a lower one.
  if (existing.limit > tier) return null;
  const start = existing.limit === tier ? Math.max(now, existing.expiresAt ?? 0) : now;
  const date = new Date(start);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCFullYear(date.getUTCFullYear() + 1);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, last));
  return { start, end: date.getTime() };
}
