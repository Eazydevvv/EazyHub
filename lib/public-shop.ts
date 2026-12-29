import "server-only";

import type { Business } from "./business";
import { adminFirestore } from "./firebase-admin";
import type { Product } from "./product";
import { currentProductCapacity, withinProductCapacity } from "./product-capacity";
import { productForStorefront, shopForStorefront } from "./storefront";
import { findActiveSubscription } from "./active-subscription";
import type { Website } from "./website";
import { moderationHold } from "./activation";

export async function findPublishedShop(slug: string, identityOnly = false) {
  const db = adminFirestore();
  return db.runTransaction(async (transaction) => {
    const shops = await transaction.get(
      db.collection("businesses").where("slug", "==", slug).where("status", "==", "live").limit(1),
    );
    const document = shops.docs[0];
    if (!document) return null;

    const business = document.data() as Business;
    if (business.ownerId !== document.id) return null;
    const moderation = await transaction.get(db.doc(`businessModeration/${document.id}`));
    if (moderationHold(document, moderation)) return null;
    const subscription = await transaction.get(db.collection("businessSubscriptions").doc(document.id));
    const window = await findActiveSubscription(transaction, subscription, Date.now());
    if (!window) return null;

    const allowance = !identityOnly && business.plan === "eazy-order"
      ? (await transaction.get(db.doc(`productCapacity/${document.id}`))).data()
      : undefined;
    const catalog = identityOnly ? null : await transaction.get(document.ref.collection("products"));
    let site: Website | undefined;
    if (business.plan === "eazy-plus") {
      site = (await transaction.get(db.doc(`websites/${document.id}`))).get("published") as Website | undefined;
    }
    if (Date.now() >= window.end) return null;

    const { limit } = currentProductCapacity(allowance);
    const products = (catalog?.docs ?? []).filter(item => withinProductCapacity(item.id, limit)).map((item) => ({ ...item.data(), id: item.id }) as Product)
      .sort((left, right) => (right.createdAt?.toMillis() ?? 0) - (left.createdAt?.toMillis() ?? 0));
    return { shop: shopForStorefront(business), products: products.map(productForStorefront), site };
  }, { readOnly: true });
}
