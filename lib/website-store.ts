import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { findActiveSubscription } from "./active-subscription";
import { adminFirestore } from "./firebase-admin";
import { plusPageLimit } from "./plans";
import { shopDesign } from "./shop-design";
import { newPage, validateWebsite, type Website } from "./website";
import { moderationHold } from "./activation";

export class WebsiteError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

type Operation = { action: "read" } | { action: "save"; site: unknown; revision: number }
  | { action: "publish" | "unpublish"; revision: number };

export async function manageWebsite(uid: string, operation: Operation) {
  const db = adminFirestore();
  const limit = plusPageLimit();
  return db.runTransaction(async (transaction) => {
    const shopRef = db.doc(`businesses/${uid}`);
    const shop = await transaction.get(shopRef);
    if (shop.get("ownerId") !== uid || shop.get("plan") !== "eazy-plus") throw new WebsiteError("The website builder requires Eazy Plus.", 403);
    const subscription = await transaction.get(db.doc(`businessSubscriptions/${uid}`));
    const active = await findActiveSubscription(transaction, subscription, Date.now());
    const moderation = await transaction.get(db.doc(`businessModeration/${uid}`));
    const held = moderationHold(shop, moderation);
    const siteRef = db.doc(`websites/${uid}`);
    const record = await transaction.get(siteRef);
    const revision = record.get("revision") as number | undefined ?? 0;
    const draft = (record.get("draft") as Website | undefined) ?? {
      pages: [{ ...newPage("home"), sections: [{
        kind: "intro", title: shop.get("name"), text: shop.get("description"),
        images: shop.get("brand.cover") ? [shop.get("brand.cover")] : [],
      }] }],
      design: shopDesign(shop.get("design")), colour: shop.get("brand.colour"),
    };
    if (operation.action === "read") return {
      draft, revision, limit, held, active: Boolean(active),
      published: Boolean(record.get("published")), publishedRevision: record.get("publishedRevision") ?? null,
    };
    if (operation.revision !== revision) throw new WebsiteError("This website changed in another tab. Reload the saved draft first.", 409);
    if (operation.action === "save") {
      const site = validateWebsite(operation.site, uid, limit, process.env.CLOUDINARY_CLOUD_NAME);
      if (!site) throw new WebsiteError("Check page addresses, the page limit and section contents.", 400);
      transaction.set(siteRef, { draft: site, revision: revision + 1, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      return { revision: revision + 1 };
    }
    if (held) throw new WebsiteError("Your website is on hold. Contact Customer Care.", 403);
    if (operation.action === "publish") {
      if (!active || Date.now() >= active.end) throw new WebsiteError("Activate your subscription in Billing to publish.", 403);
      const site = validateWebsite(record.get("draft"), uid, limit, process.env.CLOUDINARY_CLOUD_NAME);
      if (!site) throw new WebsiteError("Save a valid draft before publishing.", 400);
      transaction.update(siteRef, { published: site, publishedRevision: revision, publishedAt: FieldValue.serverTimestamp(), unpublishedByOwner: FieldValue.delete() });
      transaction.update(shopRef, { status: "live", updatedAt: FieldValue.serverTimestamp() });
      return { revision, published: true, publishedRevision: revision };
    }
    if (!record.get("published")) throw new WebsiteError("There is no published website to unpublish.", 409);
    transaction.update(siteRef, { published: FieldValue.delete(), publishedRevision: FieldValue.delete(), unpublishedByOwner: true });
    transaction.update(shopRef, { status: "draft", updatedAt: FieldValue.serverTimestamp() });
    return { revision, published: false, publishedRevision: null };
  }, operation.action === "read" ? { readOnly: true } : undefined);
}
