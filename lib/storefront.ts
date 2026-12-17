import { DEFAULT_BRAND_COLOUR, isBrandColour, type Business } from "./business";
import { normalizeSocialLink, socialKeys, type PublicBusinessContact, type SocialLinks } from "./contact";
import { formatNaira, type Product } from "./product";
import { shopDesign, type ShopDesign } from "./shop-design";
import { isShopImage, type ShopImage } from "./shop-image";

export type StorefrontImage = ShopImage | string;
export type StorefrontProduct = Pick<Product, "id" | "name" | "description" | "priceKobo" | "category" | "available" | "sizes"> & {
  images: StorefrontImage[];
};

export type StorefrontShop = {
  name: string;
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
    design: shopDesign(business.design),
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

export function whatsappOrder(shop: StorefrontShop, items: OrderItem[], shopUrl: string) {
  const phone = shop.whatsappNumber.replace(/^\+/, "");
  if (!items.length || !/^234\d{10}$/.test(phone)) return null;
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
