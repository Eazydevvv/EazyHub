import "server-only";
import { christmasOffer, EAZY_ORDER_LAUNCH_LIMIT as limit } from "./plans";

type Hold = { uid: string; reference: string; until: number };
type Ledger = { paid: string[]; holds: Hold[] };
export const offerPath = (mode: "test" | "live") => `launchOffers/order-${mode}`;

export function ledger(value: unknown, now = Date.now()): Ledger {
  if (value === undefined) return { paid: [], holds: [] };
  const x = value as Ledger;
  if (!x || !Array.isArray(x.paid) || !Array.isArray(x.holds) ||
      !x.paid.every(id => typeof id === "string") ||
      !x.holds.every(h => h && typeof h.uid === "string" &&
        typeof h.reference === "string" && Number.isFinite(h.until)) ||
      new Set(x.paid).size !== x.paid.length || x.paid.length > limit) {
    throw new Error("Invalid launch ledger");
  }
  return { paid: [...x.paid], holds: x.holds.filter(h => h.until > now) };
}

export function availability(state: Ledger) {
  return { limit, remaining: limit - state.paid.length,
    available: Math.max(0, limit - state.paid.length - state.holds.length) };
}

export function holidayQuote(state: Ledger) {
  const { remaining, available } = availability(state);
  return christmasOffer(remaining, available);
}

export function reserve(state: Ledger, uid: string, reference: string, now = Date.now()) {
  if (state.paid.includes(uid)) return "paid";
  if (state.holds.some(h => h.uid === uid)) return "pending";
  if (!availability(state).available) return "full";
  state.holds.push({ uid, reference, until: now + 15 * 60_000 });
  return "reserved";
}

export function confirm(state: Ledger, uid: string, reference: string) {
  if (state.paid.includes(uid)) return false;
  const held = state.holds.some(h => h.uid === uid && h.reference === reference);
  if (!held && (!availability(state).available || state.holds.some(h => h.uid === uid))) return false;
  if (state.paid.length >= limit) return false;
  state.holds = state.holds.filter(h => h.uid !== uid);
  state.paid.push(uid);
  return true;
}
