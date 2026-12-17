import { FirebaseError } from "firebase/app";
import {
  collection, doc, getDocFromServer, onSnapshot, runTransaction, serverTimestamp,
} from "firebase/firestore";
import { PRODUCT_SLOTS, type Product, type ProductInput } from "./product";

export class ProductLimitError extends Error {}

export async function watchProducts(
  ownerId: string,
  onChange: (products: Product[]) => void,
  onError: (error: unknown) => void,
) {
  const { db } = await import("./firebase");
  return onSnapshot(collection(db, "businesses", ownerId, "products"), { includeMetadataChanges: true }, (snapshot) => {
    if (snapshot.empty && snapshot.metadata.fromCache) return;
    const items = snapshot.docs.map((product) => ({
      ...(product.data() as Omit<Product, "id">),
      id: product.id,
    }));
    items.sort((left, right) => (right.createdAt?.toMillis() ?? 0) - (left.createdAt?.toMillis() ?? 0));
    onChange(items);
  }, onError);
}

export async function addProduct(ownerId: string, product: ProductInput) {
  const { db } = await import("./firebase");
  const products = collection(db, "businesses", ownerId, "products");
  const slots = PRODUCT_SLOTS.map((slot) => doc(products, slot));
  try {
    await runTransaction(db, async (transaction) => {
      const snapshots = await Promise.all(slots.map((slot) => transaction.get(slot)));
      const openSlot = snapshots.find((snapshot) => !snapshot.exists());
      if (!openSlot) throw new ProductLimitError();
      transaction.set(openSlot.ref, { ...product, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    });
  } catch (error) {
    if (error instanceof FirebaseError && error.code === "permission-denied") {
      const current = await Promise.all(slots.map((slot) => getDocFromServer(slot))).catch(() => null);
      if (current?.every((snapshot) => snapshot.exists())) throw new ProductLimitError();
    }
    throw error;
  }
}

export async function updateProduct(ownerId: string, id: string, product: ProductInput, createdAt: Product["createdAt"]) {
  const { db } = await import("./firebase");
  const ref = doc(db, "businesses", ownerId, "products", id);
  await runTransaction(db, async (transaction) => {
    const current = await transaction.get(ref);
    const storedDate = current.exists() ? (current.data() as Product).createdAt : null;
    if (!storedDate || !createdAt?.isEqual(storedDate)) {
      throw new Error("This product was removed. Reopen the product list and try again.");
    }
    transaction.update(ref, { ...product, updatedAt: serverTimestamp() });
  });
}

export async function removeProduct(ownerId: string, product: Product) {
  const { db } = await import("./firebase");
  const ref = doc(db, "businesses", ownerId, "products", product.id);
  await runTransaction(db, async (transaction) => {
    const current = await transaction.get(ref);
    if (!current.exists()) return;
    const createdAt = (current.data() as Product).createdAt;
    if (!createdAt || !product.createdAt?.isEqual(createdAt)) {
      throw new Error("This product was already removed. Refresh the list and try again.");
    }
    transaction.delete(ref);
  });
}

export function productErrorMessage(error: unknown, fallback: string) {
  if (error instanceof ProductLimitError) return "Your Eazy Order shop can hold 10 products. Delete a product to make room.";
  if (error instanceof FirebaseError) {
    if (error.code === "permission-denied") return "Firestore blocked this change. Check that the latest EazyHub rules are published.";
    if (error.code === "unavailable" || error.code === "deadline-exceeded") return "Check your internet connection and try again.";
    return fallback;
  }
  return error instanceof Error ? error.message : fallback;
}
