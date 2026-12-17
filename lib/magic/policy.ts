import "server-only";

import { randomUUID } from "node:crypto";
import { adminFirestore } from "../firebase-admin";
import type { DocumentSnapshot, Transaction } from "firebase-admin/firestore";
import { findActiveSubscription } from "../active-subscription";
import { subscriptionYear } from "../subscription-access";
import { MAGIC_ALLOWANCE, type MagicRequest } from "./types";
import { isPaidPlan } from "../plans";

const ATTEMPT_INTERVAL = 25_000;
const LEASE_DURATION = 90_000;

export class MagicError extends Error {
  constructor(readonly status: number, message: string, readonly retryAfter?: number) {
    super(message);
  }
}

type MagicSource = {
  request: MagicRequest;
  name: string;
  category: string;
  description: string;
};

type Reservation = {
  uid: string;
  year: string;
  id: string;
  source: MagicSource;
};

function requiresPlus(request: MagicRequest) {
  return request.action === "website" || (request.action === "writing" && !["business", "product"].includes(request.target));
}

async function currentYear(transaction: Transaction, subscription: DocumentSnapshot, now: number) {
  const window = await findActiveSubscription(transaction, subscription, now);
  if (!window) throw new MagicError(403, "Eazy Magic requires an active subscription.");
  return subscriptionYear(window.start, now);
}

function progressCount(count: unknown) {
  if (count === undefined) return 0;
  if (typeof count !== "number" || !Number.isInteger(count) || count < 0) {
    throw new MagicError(503, "Eazy Magic usage could not be verified. Try again later.");
  }
  return count;
}

export async function reserveMagic(uid: string, request: MagicRequest): Promise<Reservation> {
  const db = adminFirestore();
  const business = db.collection("businesses").doc(uid);
  const subscription = db.collection("businessSubscriptions").doc(uid);
  const usage = db.collection("magicUsage").doc(uid);
  const id = randomUUID();

  return db.runTransaction(async (transaction) => {
    const [shop, plan, lock] = await transaction.getAll(business, subscription, usage);
    const now = Date.now();
    if (!shop.exists || shop.get("ownerId") !== uid) {
      throw new MagicError(403, "Create an EazyHub shop before using Eazy Magic.");
    }
    if (!isPaidPlan(shop.get("plan")) || (requiresPlus(request) && shop.get("plan") !== "eazy-plus")) {
      throw new MagicError(403, "This Eazy Magic feature is unavailable on your plan.");
    }
    const year = await currentYear(transaction, plan, now);
    const active = lock.get("active") as { id?: string; until?: number } | undefined;
    if (active?.id && typeof active.until === "number" && active.until > now) {
      throw new MagicError(429, "A suggestion is already being generated.", Math.ceil((active.until - now) / 1000));
    }

    const period = usage.collection("years").doc(year);
    const previous = await transaction.get(period);
    if (progressCount(previous.get("successes")) >= MAGIC_ALLOWANCE) {
      throw new MagicError(429, "You’ve used your three Eazy Magic generations for this subscription year.");
    }

    const retryAt = lock.get("retryAt");
    if (typeof retryAt === "number" && retryAt > now) {
      throw new MagicError(429, "Please wait a moment before generating another suggestion.", Math.ceil((retryAt - now) / 1000));
    }

    const productId = request.action === "product" || request.action === "writing" ? request.productId : undefined;
    const item = productId
      ? await transaction.get(business.collection("products").doc(productId))
      : shop;
    if (!item.exists) throw new MagicError(404, "This product is no longer available in your shop.");
    const source = {
      request,
      name: String(item.get("name") ?? "").slice(0, 80),
      category: String(item.get("category") ?? "").slice(0, 50),
      description: String(item.get("description") ?? "").slice(0, 1000),
    };
    transaction.set(usage, { active: { id, until: now + LEASE_DURATION }, retryAt: now + ATTEMPT_INTERVAL });
    return { uid, year, id, source };
  });
}

export async function finishMagic(reservation: Reservation) {
  const db = adminFirestore();
  const subscription = db.collection("businessSubscriptions").doc(reservation.uid);
  const business = db.collection("businesses").doc(reservation.uid);
  const usage = db.collection("magicUsage").doc(reservation.uid);
  const period = usage.collection("years").doc(reservation.year);

  return db.runTransaction(async (transaction) => {
    const [lock, previous, plan, shop] = await transaction.getAll(usage, period, subscription, business);
    const now = Date.now();
    if (lock.get("active.id") !== reservation.id || !(lock.get("active.until") > now)) {
      throw new MagicError(409, "This suggestion timed out. Please try again.");
    }
    if (shop.get("ownerId") !== reservation.uid || !isPaidPlan(shop.get("plan"))
      || (requiresPlus(reservation.source.request) && shop.get("plan") !== "eazy-plus")
      || await currentYear(transaction, plan, now) !== reservation.year) {
      throw new MagicError(403, "Your subscription changed while the suggestion was generating. Please try again.");
    }

    const used = progressCount(previous.get("successes"));
    if (used >= MAGIC_ALLOWANCE) {
      throw new MagicError(429, "You’ve used your three Eazy Magic generations for this subscription year.");
    }
    transaction.set(period, { successes: used + 1 });
    transaction.update(usage, { active: null });
    return MAGIC_ALLOWANCE - used - 1;
  });
}

export async function releaseMagic(reservation: Reservation) {
  const db = adminFirestore();
  const usage = db.collection("magicUsage").doc(reservation.uid);
  await db.runTransaction(async (transaction) => {
    const lock = await transaction.get(usage);
    if (lock.get("active.id") === reservation.id) transaction.update(usage, { active: null });
  });
}
