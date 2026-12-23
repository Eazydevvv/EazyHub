import "server-only";
import { adminFirestore } from "./firebase-admin";
import { moderationHold } from "./activation";

// Fixed-window limits scoped to verified accounts, durable across Vercel instances.
// Provider spending caps and App Check are still necessary against many-account abuse.
export async function reserveImageUpload(uid: string, now = Date.now()): Promise<"allowed" | "forbidden" | "limited"> {
  const db = adminFirestore();
  return db.runTransaction(async transaction => {
    const shop = await transaction.get(db.doc(`businesses/${uid}`));
    const moderation = await transaction.get(db.doc(`businessModeration/${uid}`));
    if (shop.get("ownerId") !== uid || moderationHold(shop, moderation)) return "forbidden";
    const ref = db.doc(`imageUploadLimits/${uid}`);
    const record = await transaction.get(ref);
    const window = Math.floor(now / 600_000);
    const day = Math.floor(now / 86_400_000);
    const count = record.get("window") === window ? Number(record.get("count")) : 0;
    const daily = record.get("day") === day ? Number(record.get("daily")) : 0;
    if (!Number.isFinite(count) || !Number.isFinite(daily) || count >= 30 || daily >= 150) return "limited";
    transaction.set(ref, { window, count: count + 1, day, daily: daily + 1 });
    return "allowed";
  });
}

export async function reservePaymentVerification(uid: string, now = Date.now()) {
  const db = adminFirestore();
  return db.runTransaction(async transaction => {
    const ref = db.doc(`paymentVerificationLimits/${uid}`);
    const record = await transaction.get(ref);
    const window = Math.floor(now / 60_000);
    const count = record.get("window") === window ? Number(record.get("count")) : 0;
    if (!Number.isFinite(count) || count >= 20) return false;
    transaction.set(ref, { window, count: count + 1 });
    return true;
  });
}
