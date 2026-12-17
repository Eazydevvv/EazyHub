import type { Timestamp } from "firebase/firestore";
import type { ShopImage } from "./shop-image";

export const PRODUCT_LIMIT = 10;
export const PRODUCT_SLOTS = Array.from({ length: PRODUCT_LIMIT }, (_, index) =>
  `slot-${String(index + 1).padStart(2, "0")}`);
export const SIZE_LIMIT = 8;

export type ProductInput = {
  name: string;
  description: string;
  priceKobo: number;
  category: string;
  sizes: string[];
  available: boolean;
  images: ShopImage[];
};

export type Product = ProductInput & {
  id: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
};

const naira = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatNaira(kobo: number) {
  return naira.format(kobo / 100);
}

export function parseNaira(value: string) {
  const price = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!price) return null;
  const kobo = Number(price[1]) * 100 + Number((price[2] ?? "").padEnd(2, "0"));
  return kobo > 0 ? kobo : null;
}
