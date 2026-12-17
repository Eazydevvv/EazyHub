import "server-only";
import type { DocumentSnapshot } from "firebase-admin/firestore";

export function moderationHold(shop: DocumentSnapshot, moderation: DocumentSnapshot) {
  const state = moderation.get("state");
  return shop.get("status") === "paused" || (state != null && state !== "clear");
}
