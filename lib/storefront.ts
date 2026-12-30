import { DEFAULT_BRAND_COLOUR, isBrandColour, normalizeNigerianPhone, type Business, type BusinessCategory } from "./business";
import { normalizeSocialLink, socialKeys, type PublicBusinessContact, type SocialLinks } from "./contact";
import { formatNaira, type Product } from "./product";
import { shopDesign, type ShopDesign } from "./shop-design";
import { isShopImage, type ShopImage } from "./shop-image";

export type StorefrontImage = ShopImage | string;
export type StorefrontProduct = Pick<Product, "id" | "name" | "description" | "priceKobo" | "category" | "available" | "sizes"> & {
  images: StorefrontImage[];
};

export type StorefrontShop = {
  checkout?: import("./orders").Choices;
  name: string;
  category?: BusinessCategory;
  description: string;
  colour: string;
  whatsappNumber: string;
  contact?: PublicBusinessContact;
  design?: ShopDesign;
  logo?: StorefrontImage;
  cover?: StorefrontImage;
  editorial?: {
    announcement: string;
    wordmark: string;
    collectionLabel: string;
    heading: string;
    headingAccent: string;
    aboutLabel: string;
    aboutHeading: string;
    aboutAccent: string;
    aboutDescription: string;
    footerLine: string;
  };
};

export type OrderItem = { product: StorefrontProduct; size: string; quantity: number };

export function shopForStorefront(business: Business): StorefrontShop {
  const socials: SocialLinks = {};
  for (const platform of socialKeys) {
    const value = business.contact?.socials?.[platform];
    const url = typeof value === "string" ? normalizeSocialLink(platform, value) : null;
    if (url) socials[platform] = url;
  }

  return {
    name: business.name,
    category: business.category,
    design: shopDesign(business.design, business.category),
    description: business.description,
    whatsappNumber: business.whatsappNumber,
    contact: { socials, location: business.contact?.location },
    colour: isBrandColour(business.brand.colour) ? business.brand.colour : DEFAULT_BRAND_COLOUR,
    logo: isShopImage(business.brand.logo) ? business.brand.logo : undefined,
    cover: isShopImage(business.brand.cover) ? business.brand.cover : undefined,
  };
}

export function productForStorefront(product: Product): StorefrontProduct {
  return {
    id: `${product.id}-${product.createdAt?.seconds ?? 0}-${product.createdAt?.nanoseconds ?? 0}`,
    name: product.name,
    description: product.description,
    priceKobo: product.priceKobo,
    category: product.category,
    available: product.available,
    sizes: product.sizes,
    images: product.images.filter(isShopImage),
  };
}

export function whatsappContact(shop: StorefrontShop) {
  const phone = normalizeNigerianPhone(shop.whatsappNumber)?.slice(1);
  if (!phone) return null;
  return `https://wa.me/${phone}?text=${encodeURIComponent(`Hello ${shop.name}! I have an enquiry about your products.`)}`;
}

export function whatsappOrder(shop: StorefrontShop, items: OrderItem[], shopUrl: string) {
  const phone = normalizeNigerianPhone(shop.whatsappNumber)?.slice(1);
  if (!items.length || !phone) return null;
  const details = items.map(({ product, size, quantity }) =>
    [
      `• ${product.name}`,
      size ? `  Size: ${size}` : null,
      `  Quantity: ${quantity}`,
      `  Price: ${formatNaira(product.priceKobo * quantity)}`,
    ].filter(Boolean).join("\n"));
  const total = items.reduce((sum, item) => sum + item.product.priceKobo * item.quantity, 0);
  const text = [
    `Hello ${shop.name}! I'd like to place an order.`,
    ...details,
    `Total: ${formatNaira(total)}`,
    `Shop: ${shopUrl}`,
  ].join("\n\n");

  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}


/** Pick only the merchant's actual, available product photos, at most three.
 * A cover uploaded by the owner always takes precedence in the storefront.
 */
export function heroProductPhotos(products: StorefrontProduct[]) {
  const seen = new Set<string>();
  return products.flatMap(product => {
    const asset = product.images[0];
    if (!product.available || !asset) return [];
    const key = typeof asset === "string" ? asset : `${asset.cloud}/${asset.publicId}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ asset, name: product.name }];
  }).slice(0, 3);
}
