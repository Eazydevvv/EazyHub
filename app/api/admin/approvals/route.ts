import { FieldValue } from "firebase-admin/firestore";
import { findActiveSubscription } from "@/lib/active-subscription";
import { adminFirestore } from "@/lib/firebase-admin";
import { limitedJson, merchantSession, privateJson } from "@/lib/server-request";
import { moderationHold } from "@/lib/activation";

export async function POST(request: Request) {
  const session = await merchantSession(request);
  if (!session) return privateJson({ message: "Log in again to approve a business." }, 401);
  if (session.founder !== true) return privateJson({ message: "Founder access is required." }, 403);
  const input = await limitedJson(request, 1024).catch(() => null);
  const owner = input?.ownerId;
  if (typeof owner !== "string" || !/^[\w-]{1,128}$/.test(owner)) return privateJson({ message: "Invalid business reference." }, 400);
  try {
    const db = adminFirestore();
    const shopRef = db.doc(`businesses/${owner}`);
    const approvalRef = db.doc(`businessApprovals/${owner}`);
    const approved = await db.runTransaction(async (transaction) => {
      const shop = await transaction.get(shopRef);
      const approval = await transaction.get(approvalRef);
      const moderation = await transaction.get(db.doc(`businessModeration/${owner}`));
      if (shop.get("ownerId") !== owner) return false;
      const subscription = await transaction.get(db.doc(`businessSubscriptions/${owner}`));
      const active = await findActiveSubscription(transaction, subscription, Date.now());
      if (!approval.exists) transaction.create(approvalRef, { approvedAt: FieldValue.serverTimestamp(), approvedBy: session.uid });
      if (shop.get("status") === "draft" && shop.get("plan") === "eazy-order" && active && Date.now() < active.end && !moderationHold(shop, moderation)) {
        transaction.update(shopRef, { status: "live", updatedAt: FieldValue.serverTimestamp() });
      }
      return true;
    });
    return approved ? privateJson({ approved }) : privateJson({ message: "This business is unavailable." }, 404);
  } catch { return privateJson({ message: "Couldn’t approve this business. Try again shortly." }, 502); }
}
