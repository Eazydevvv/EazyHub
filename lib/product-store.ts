import { FirebaseError } from "firebase/app";
import {
  collection, doc, getDocsFromServer, onSnapshot, runTransaction, serverTimestamp,
} from "firebase/firestore";
import { type Product, type ProductInput } from "./product";
import { currentProductCapacity, productSlot, withinProductCapacity } from "./product-capacity";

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
  // Read occupied slots once; a transaction checks the selected slot and paid
  // allowance again, preventing simultaneous creates from overwriting each other.
  const capacityRef = doc(db, "productCapacity", ownerId);
  for (let attempt = 0; attempt < 4; attempt++) {
    const occupied = new Set((await getDocsFromServer(products)).docs.map(item => item.id));
    const result = await runTransaction(db, async (transaction) => {
      const capacity = currentProductCapacity((await transaction.get(capacityRef)).data());
      const slot = Array.from({ length: capacity.limit }, (_, index) => productSlot(index + 1))
        .find(id => !occupied.has(id));
      if (!slot) throw new ProductLimitError();
      const ref = doc(products, slot);
      if ((await transaction.get(ref)).exists()) return false;
      if (!withinProductCapacity(slot, capacity.limit)) throw new ProductLimitError();
      transaction.set(ref, { ...product, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      return true;
    });
    if (result) return;
  }
  throw new Error("Your product list changed. Try adding the product again.");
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
  if (error instanceof ProductLimitError) return "You’ve reached your product limit. Upgrade in Billing or delete a product to make room.";
  if (error instanceof FirebaseError) {
    if (error.code === "permission-denied") return "Firestore blocked this change. Check that the latest EazyHub rules are published.";
    if (error.code === "unavailable" || error.code === "deadline-exceeded") return "Check your internet connection and try again.";
    return fallback;
  }
  return error instanceof Error ? error.message : fallback;
}
