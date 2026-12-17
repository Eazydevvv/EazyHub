import {
  collection, doc, onSnapshot, runTransaction, serverTimestamp, Timestamp, writeBatch,
} from "firebase/firestore";
import type { Business } from "./business";

export type FounderPayment = {
  startsAt: Timestamp;
  expiresAt: Timestamp;
  reference: string;
  confirmedAt: Timestamp;
  confirmedBy: string;
};
export type FounderSubscription = { paymentId: string; payment: FounderPayment };
export type FounderApproval = { approvedAt: Timestamp; approvedBy: string };
export type ModerationState = "flagged" | "blocked";
export type FounderRecords = {
  businesses: Business[];
  approvals: Record<string, FounderApproval>;
  subscriptions: Record<string, FounderSubscription>;
  holds: Record<string, ModerationState>;
};

export async function watchFounderRecords(onChange: (records: FounderRecords) => void, onError: () => void) {
  const { db } = await import("./firebase");
  let businesses: Business[] | undefined;
  let approvals: FounderRecords["approvals"] | undefined;
  let subscriptions: FounderRecords["subscriptions"] | undefined;
  let holds: FounderRecords["holds"] | undefined;

  function notify() {
    if (businesses && approvals && subscriptions && holds) onChange({ businesses, approvals, subscriptions, holds });
  }

  const stops = [
    onSnapshot(collection(db, "businesses"), (snapshot) => {
      businesses = snapshot.docs
        .map((shop) => ({ ...shop.data(), ownerId: shop.id }) as Business)
        .sort((left, right) => (right.createdAt?.toMillis() ?? 0) - (left.createdAt?.toMillis() ?? 0));
      notify();
    }, onError),
    onSnapshot(collection(db, "businessApprovals"), (snapshot) => {
      approvals = Object.fromEntries(snapshot.docs.map((entry) => [entry.id, entry.data() as FounderApproval]));
      notify();
    }, onError),
    onSnapshot(collection(db, "businessSubscriptions"), (snapshot) => {
      subscriptions = Object.fromEntries(snapshot.docs.map((entry) => [entry.id, entry.data() as FounderSubscription]));
      notify();
    }, onError),
    onSnapshot(collection(db, "businessModeration"), (snapshot) => {
      holds = Object.fromEntries(snapshot.docs.map((entry) => [entry.id, entry.get("state") as ModerationState]));
      notify();
    }, onError),
  ];

  return () => { for (const stop of stops) stop(); };
}

export async function setModeration(founderUid: string, ownerId: string, state: ModerationState | "clear") {
  const { db } = await import("./firebase");
  const ref = doc(db, "businesses", ownerId);
  const hold = doc(db, "businessModeration", ownerId);
  await runTransaction(db, async (transaction) => {
    const shop = await transaction.get(ref);
    if (!shop.exists()) throw new Error("This business is no longer available.");
    if (state === "clear") {
      transaction.delete(hold);
    } else {
      transaction.set(hold, { state, updatedAt: serverTimestamp(), updatedBy: founderUid });
      if (shop.get("status") === "live") transaction.update(ref, { status: "paused", updatedAt: serverTimestamp() });
    }
  });
}

export async function reviewShop(
  founderUid: string,
  ownerId: string,
  action: "approve" | "publish" | "pause" | "reactivate",
) {
  const { db } = await import("./firebase");
  const ref = doc(db, "businesses", ownerId);
  const approval = doc(db, "businessApprovals", ownerId);

  await runTransaction(db, async (transaction) => {
    const business = await transaction.get(ref);
    const approved = await transaction.get(approval);
    if (!business.exists()) throw new Error("This business is no longer available.");

    const status = (business.data() as Business).status;
    if (action === "approve") {
      if (!approved.exists()) transaction.set(approval, { approvedAt: serverTimestamp(), approvedBy: founderUid });
      return;
    }

    const expected = { publish: "draft", pause: "live", reactivate: "paused" } as const;
    if (status !== expected[action]) throw new Error("Shop status changed. Check its current status and try again.");
    if (action !== "pause" && !approved.exists()) {
      transaction.set(approval, { approvedAt: serverTimestamp(), approvedBy: founderUid });
    }
    transaction.update(ref, { status: action === "pause" ? "paused" : "live", updatedAt: serverTimestamp() });
  });
}

export function parseSubscriptionDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

export async function recordSubscriptionPayment(
  founderUid: string,
  ownerId: string,
  startsAt: Date,
  expiresAt: Date,
  reference: string,
) {
  const { db } = await import("./firebase");
  const subscription = doc(db, "businessSubscriptions", ownerId);
  const payment = doc(collection(subscription, "payments"));
  const record = {
    startsAt: Timestamp.fromDate(startsAt),
    expiresAt: Timestamp.fromDate(expiresAt),
    reference,
    confirmedAt: serverTimestamp(),
    confirmedBy: founderUid,
  };
  const batch = writeBatch(db);
  batch.set(payment, record);
  batch.set(subscription, { paymentId: payment.id, payment: record });
  await batch.commit();
}
