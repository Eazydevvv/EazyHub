// Shared client/server policy. Firestore rules independently enforce these exact slots.
export const BASE_PRODUCT_LIMIT = 10;
export const MAX_PRODUCTS = 100;
export const capacityTiers = [10,20,30,40,50,60,70,80,90] as const;
export type CapacityTier = typeof capacityTiers[number];
export const capacityPrices = Object.fromEntries(
  capacityTiers.map(size => [size, size * 20_000])
) as Record<CapacityTier, number>;

export type ProductCapacity = { limit: number; expiresAt: number | null };
export function isCapacityTier(value: unknown): value is CapacityTier {
  return capacityTiers.some(tier => tier === value);
}

// One expiry per paid block of ten, longest-lived first. When the last
// block expires only the highest slots disappear. Products stay stored.
function millis(value: unknown): number {
  if (!value || typeof value !== "object" || !("toMillis" in value) || typeof value.toMillis !== "function") return 0;
  const n = value.toMillis();
  return Number.isSafeInteger(n) ? n : 0;
}

export function blockEnds(value: unknown, now: number): number[] {
  if (!value || typeof value !== "object" || !("limit" in value)) return [];
  if ("blocks" in value) {
    if (!Array.isArray(value.blocks) || value.blocks.length > 9) return [];
    return value.blocks.map(millis).filter(end => end > now).sort((a,b) => b-a);
  }
  if (!("expiresAt" in value)) return [];
  const end = millis(value.expiresAt);
  if (end <= now) return [];
  // Honour existing paid totals. Correct the old 20-slot sandbox purchase.
  const count = value.limit === 20 ? ("mode" in value && value.mode === "test" ? 2 : 1)
    : value.limit === 50 ? 4 : value.limit === 100 ? 9 : 0;
  return Array<number>(count).fill(end);
}

export function currentProductCapacity(value: unknown, now = Date.now()): ProductCapacity {
  const ends = blockEnds(value, now);
  return {limit: BASE_PRODUCT_LIMIT + ends.length * 10, expiresAt: ends.at(-1) ?? null};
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
