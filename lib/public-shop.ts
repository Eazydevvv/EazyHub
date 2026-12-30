import "server-only";
import type { Transaction } from "firebase-admin/firestore";
import { choices, defaults, type Settings } from "./orders";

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
  return db.runTransaction(async tx => {
    const result = await readShop(tx, slug, identityOnly);
    if (!result) return null;
    return {shop:result.shop,products:result.products,site:result.site};
  }, {readOnly:true});
}

export async function readShop(transaction:Transaction,slug:string,identityOnly=false,slots?:string[]) {
    const db = adminFirestore();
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
    const collection = document.ref.collection("products");
    const catalog = identityOnly ? [] : slots
      ? await transaction.getAll(...slots.map(slot => collection.doc(slot)))
      : (await transaction.get(collection)).docs;
    const settings = identityOnly ? defaults : (await transaction.get(db.doc("orderSettings/"+document.id))).data() as Settings | undefined ?? defaults;
    let site: Website | undefined;
    if (business.plan === "eazy-plus") {
      site = (await transaction.get(db.doc(`websites/${document.id}`))).get("published") as Website | undefined;
    }
    if (Date.now() >= window.end) return null;

    const { limit } = currentProductCapacity(allowance);
    const products = catalog.filter(item => item.exists && withinProductCapacity(item.id, limit)).map((item) => ({ ...item.data(), id: item.id }) as Product)
      .sort((left, right) => (right.createdAt?.toMillis() ?? 0) - (left.createdAt?.toMillis() ?? 0));
    return {owner:document.id, shop:{...shopForStorefront(business), checkout:choices(slug,settings)},
      products:products.map(productForStorefront), site};
}
