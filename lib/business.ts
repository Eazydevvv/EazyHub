import type { Timestamp } from "firebase/firestore";
import type { PublicBusinessContact } from "./contact";
import type { ShopDesign } from "./shop-design";
import type { ShopImage } from "./shop-image";

export const SHOP_DOMAIN = "www.geteazyhub.com.ng";
export const DEFAULT_BRAND_COLOUR = "#235640";

export const businessCategories = {
  fashion: "Fashion & accessories",
  beauty: "Beauty & personal care",
  food: "Food & drinks",
  home: "Home & lifestyle",
  electronics: "Electronics",
  gifts: "Gifts & stationery",
  health: "Health & wellness",
  other: "Other",
} as const;

export type BusinessCategory = keyof typeof businessCategories;
export type BusinessSettings = {
  name: string;
  category: BusinessCategory;
  whatsappNumber: string;
  description: string;
  brand: { colour: string; logo?: ShopImage; cover?: ShopImage };
};

export type Business = BusinessSettings & {
  ownerId: string;
  contact?: PublicBusinessContact;
  design?: ShopDesign;
  slug: string;
  plan: "eazy-order" | "eazy-plus" | "eazy-custom";
  status: "draft" | "live" | "paused";
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
};

// Keep these names in sync with validSlug in firestore.rules.
const reservedSlugs = new Set([
  "about", "account", "admin", "api", "app", "assets", "auth", "billing",
  "blog", "cart", "checkout", "contact", "dashboard", "demo", "eazyhub",
  "favicon", "forgot-password", "help", "login", "logout", "onboarding",
  "orders", "pricing", "privacy", "products", "register", "robots", "settings",
  "shop", "shops", "signup", "sitemap", "static", "support", "terms", "www",
]);

export function normalizeShopSlug(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, "-");
}

export function validateShopSlug(slug: string) {
  if (slug.length < 3 || slug.length > 40 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return "Use 3 to 40 lowercase letters, numbers or single hyphens between words.";
  }
  if (reservedSlugs.has(slug)) return "This address is reserved. Choose another.";
}

export function normalizeNigerianPhone(value: string) {
  const digits = value.trim().replace(/[\s().-]/g, "");
  const number = /^(?:\+234|00234|234|0)?((?:70|71|72|80|81|90|91)[0-9]{8})$/.exec(digits);
  return number ? `+234${number[1]}` : null;
}

export function isBusinessCategory(value: string): value is BusinessCategory {
  return Object.hasOwn(businessCategories, value);
}

export function isBrandColour(value: string) {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}
