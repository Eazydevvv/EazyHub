import "server-only";
import type { Metadata } from "next";
import { cache } from "react";
import { connection } from "next/server";
import { validateShopSlug } from "./business";
import { findPublishedShop } from "./public-shop";
import { isShopImage, type ShopImage } from "./shop-image";

export const publishedStore = cache(async (slug: string) =>
  validateShopSlug(slug) ? null : findPublishedShop(slug));

function origin() {
  for (const input of [process.env.EAZYHUB_APP_ORIGIN, process.env.VERCEL_PROJECT_PRODUCTION_URL &&
    "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL]) {
    if (!input) continue;
    try {
      const url = new URL(input);
      if (url.protocol === "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
        return url.origin;
    } catch { /* Ignore malformed configuration. */ }
  }
  return process.env.NODE_ENV === "development" ? "http://localhost:3000" : "https://www.geteazyhub.com.ng";
}

function image(asset: ShopImage, transform: string) {
  return `https://res.cloudinary.com/${asset.cloud}/image/upload/${transform}/${asset.publicId}`;
}

export async function shopMetadata(slug: string, page?: string): Promise<Metadata> {
  await connection();
  const store = await publishedStore(slug);
  const entry = page ? store?.site?.pages.find(item => item.slug === page) : undefined;
  if (!store || (page && (!entry || page === "home"))) {
    return { title: "Website unavailable", robots: { index: false, follow: false } };
  }
  const { shop, site } = store;
  const base = origin();
  const url = base + "/" + slug + (page ? "/" + page : "");
  const title = entry ? entry.title + " | " + shop.name : shop.name;
  const description = shop.description?.trim() || "Visit " + shop.name + " online.";
  const logo = isShopImage(shop.logo) ? shop.logo : undefined;
  const fallback = base + "/api/shop-icon/" + slug + "?v=" +
    encodeURIComponent((site?.colour ?? shop.colour).slice(1) + shop.name.slice(0,1).replace(/[^a-z0-9]/gi,""));
  const icon = logo ? image(logo, "c_pad,w_96,h_96,b_white,f_png") : fallback;
  const apple = logo ? image(logo, "c_pad,w_180,h_180,b_white,f_png") : fallback;
  const cover = [shop.cover, site?.design.studio?.slides?.[0], shop.design?.studio?.slides?.[0]].find(isShopImage);
  const picture = cover ? image(cover, "c_pad,w_1200,h_630,b_auto,f_jpg,q_auto")
    : logo ? image(logo, "c_pad,w_600,h_600,b_white,f_png") : fallback;
  return {
    title, description, alternates: {canonical:url},
    icons: { icon: { url: icon, type: "image/png" }, apple },
    openGraph: { title, description, url, siteName: shop.name, type: "website",
      images: [{ url: picture, alt: shop.name, width: cover ? 1200 : logo ? 600 : 512, height: cover ? 630 : logo ? 600 : 512 }] },
    twitter: { card: cover ? "summary_large_image" : "summary", title, description, images: [picture] },
  };
}
