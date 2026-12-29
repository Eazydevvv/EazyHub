import { isBrandColour } from "./business";
import { isShopImage, type ShopImage } from "./shop-image";
import { shopDesign, validShopDesign, type ShopDesign } from "./shop-design";

export const pageKinds = { home: "Home", about: "About", services: "Services", gallery: "Gallery", contact: "Contact", shop: "Shop" } as const;
export const sectionKinds = { intro: "Introduction", text: "Text", services: "Services", gallery: "Gallery", contact: "Contact", catalog: "Product catalog" } as const;
export type PageKind = keyof typeof pageKinds;
export type SectionKind = keyof typeof sectionKinds;
export type WebsiteSection = { kind: SectionKind; title: string; text: string; images: ShopImage[] };
export type WebsitePage = { kind: PageKind; title: string; slug: string; sections: WebsiteSection[] };
export type Website = { pages: WebsitePage[]; design: ShopDesign; colour: string };

export function websiteSlug(title: string) {
  return title.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).replace(/-$/, "");
}

const starterSections: Record<PageKind, SectionKind> = {
  home: "intro", about: "text", services: "services", gallery: "gallery", contact: "contact", shop: "catalog",
};

export function newSection(kind: SectionKind): WebsiteSection {
  return { kind, title: sectionKinds[kind], text: "", images: [] };
}

export function newPage(kind: PageKind): WebsitePage {
  return { kind, title: pageKinds[kind], slug: kind, sections: [newSection(starterSections[kind])] };
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function key<T extends object>(source: T, input: unknown): input is keyof T {
  return typeof input === "string" && Object.hasOwn(source, input);
}

function shortText(value: unknown, max: number) {
  return typeof value === "string" && value.length <= max && !value.includes("\0") ? value.trim() : null;
}

export function validateWebsite(value: unknown, uid: string, pageLimit: number, cloud?: string): Website | null {
  const site = record(value);
  if (!site || !validShopDesign(site.design) || typeof site.colour !== "string" || !isBrandColour(site.colour)
    || !Array.isArray(site.pages) || site.pages.length < 1 || site.pages.length > pageLimit) return null;
  if (site.design.studio?.slides?.some(image=>Object.keys(image).length!==2 || (cloud && image.cloud!==cloud) || !image.publicId.startsWith(`eazyhub/${uid}/cover/`))) return null;
  const pages: WebsitePage[] = [];
  const slugs = new Set<string>();
  const kinds = new Set<PageKind>();
  for (const pageValue of site.pages) {
    const page = record(pageValue);
    const title = shortText(page?.title, 45);
    if (!page || !title || !key(pageKinds, page.kind) || kinds.has(page.kind) || typeof page.slug !== "string"
      || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(page.slug) || page.slug.length > 40 || slugs.has(page.slug)
      || (page.slug === "home") !== (page.kind === "home") || !Array.isArray(page.sections)
      || page.sections.length < 1 || page.sections.length > 8) return null;
    const sections: WebsiteSection[] = [];
    for (const sectionValue of page.sections) {
      const section = record(sectionValue);
      const heading = shortText(section?.title, 80);
      const body = shortText(section?.text, 1400);
      if (!section || !heading || body === null || !key(sectionKinds, section.kind)
        || !Array.isArray(section.images) || section.images.length > 3
        || !section.images.every((image: unknown): image is ShopImage =>
          isShopImage(image) && (!cloud || image.cloud === cloud) && image.publicId.startsWith(`eazyhub/${uid}/cover/`))) return null;
      if ((section.kind === "contact" || section.kind === "catalog")
        && sections.some((entry) => entry.kind === section.kind)) return null;
      sections.push({ kind: section.kind, title: heading, text: body, images: section.images.map(({ publicId, cloud }) => ({ publicId, cloud })) });
    }
    slugs.add(page.slug); kinds.add(page.kind);
    pages.push({ kind: page.kind, title, slug: page.slug, sections });
  }
  return kinds.has("home") ? { pages, design: shopDesign(site.design), colour: site.colour } : null;
}
