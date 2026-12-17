export type ShopImage = { publicId: string; cloud: string };
export type ShopImageKind = "product" | "logo" | "cover";

export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const PRODUCT_IMAGE_LIMIT = 3;

export function imageUrl(image: ShopImage, width: number) {
  const publicId = image.publicId.split("/").map(encodeURIComponent).join("/");
  return `https://res.cloudinary.com/${encodeURIComponent(image.cloud)}/image/upload/w_${width},c_limit,f_auto,q_auto/${publicId}`;
}

export function isShopImage(value: unknown): value is ShopImage {
  if (!value || typeof value !== "object" || !("publicId" in value) || !("cloud" in value)) return false;
  return typeof value.cloud === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(value.cloud)
    && typeof value.publicId === "string"
    && /^eazyhub\/[a-zA-Z0-9_-]{1,128}\/(product|logo|cover)\/[a-f0-9]{32}$/.test(value.publicId);
}
