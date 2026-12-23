import "server-only";

import { Timestamp, type DocumentSnapshot, type Transaction } from "firebase-admin/firestore";
import { subscriptionWindow, type PaymentWindow } from "./subscription-access";
import { paymentMode } from "./paystack-config";

function eligibleWindow(payment: (PaymentWindow & { mode?: unknown }) | undefined, now: number) {
  if (payment?.mode !== undefined && payment.mode !== paymentMode()) return null;
  return subscriptionWindow(payment, now);
}

export async function findActiveSubscription(transaction: Transaction, subscription: DocumentSnapshot, now: number) {
  const current = eligibleWindow(subscription.get("payment"), now);
  if (current || !subscription.exists) return current;

  // A future renewal can be the latest confirmed payment while the previous period is still active.
  const history = await transaction.get(
    subscription.ref.collection("payments").where("expiresAt", ">", Timestamp.fromMillis(now)),
  );
  let active: ReturnType<typeof subscriptionWindow> = null;
  for (const payment of history.docs) {
    const window = eligibleWindow(payment.data(), now);
    if (window && (!active || window.start > active.start)) active = window;
  }
  return active;
}
