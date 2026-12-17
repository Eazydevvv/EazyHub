import { FirebaseError } from "firebase/app";
import {
  doc,
  getDocFromServer,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import type { Business, BusinessSettings } from "./business";

export class ShopSlugTakenError extends Error {}

export async function watchBusiness(
  ownerId: string,
  onChange: (business: Business | null) => void,
  onError: (error: unknown) => void,
) {
  const { db } = await import("./firebase");
  return onSnapshot(doc(db, "businesses", ownerId), { includeMetadataChanges: true }, (snapshot) => {
    if (snapshot.exists()) {
      onChange(snapshot.data() as Business);
    } else if (!snapshot.metadata.fromCache) {
      onChange(null);
    }
  }, onError);
}

export async function createBusiness(ownerId: string, slug: string, settings: BusinessSettings, plan: "eazy-order" | "eazy-plus" = "eazy-order") {
  const { db } = await import("./firebase");
  const businessRef = doc(db, "businesses", ownerId);
  const slugRef = doc(db, "shopSlugs", slug);

  try {
    await runTransaction(db, async (transaction) => {
      const existingBusiness = await transaction.get(businessRef);
      if (existingBusiness.exists()) return;

      const reservation = await transaction.get(slugRef);
      if (reservation.exists()) throw new ShopSlugTakenError();

      transaction.set(businessRef, {
        ...settings,
        ownerId,
        slug,
        plan,
        status: "draft",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      transaction.set(slugRef, { slug, createdAt: serverTimestamp() });
    });
  } catch (error) {
    // Rules may reject the losing transaction before Firestore retries its reads.
    if (error instanceof FirebaseError && error.code === "permission-denied") {
      const reservation = await getDocFromServer(slugRef).catch(() => null);
      if (reservation?.exists()) throw new ShopSlugTakenError();
    }
    throw error;
  }
}

export async function updateBusiness(ownerId: string, settings: Partial<BusinessSettings>) {
  const { db } = await import("./firebase");
  await updateDoc(doc(db, "businesses", ownerId), {
    ...settings,
    updatedAt: serverTimestamp(),
  });
}

export function businessErrorMessage(error: unknown) {
  if (error instanceof FirebaseError) {
    if (error.code === "permission-denied") {
      return "EazyHub couldn’t access your business data. If this continues, contact support.";
    }
    if (error.code === "unavailable" || error.code === "deadline-exceeded") {
      return "Check your internet connection and try again.";
    }
  }

  return "We couldn’t save your details. Please try again.";
}
