"use client";

import { ArrowRight } from "lucide-react";
import { imageUrl, isShopImage } from "@/lib/shop-image";
import type { StorefrontProduct, StorefrontShop } from "@/lib/storefront";
import type { Website } from "@/lib/website";
import { heroLayout } from "@/lib/shop-design";
import { StoreContact } from "./store-contact";
import { Storefront } from "./storefront";
import "./website.css";

export function WebsiteView({ site, page, slug, shop, products, select }: {
  site: Website; page: string; slug: string; shop: StorefrontShop; products: StorefrontProduct[]; select?: (slug: string) => void;
}) {
  const current = site.pages.find((item) => item.slug === page);
  if (!current) return null;
  const styledShop = { ...shop, colour: site.colour, design: site.design };
  const home = `/${slug}`;
  return <div className="plus-site shopfront" data-personality={site.design.personality} data-type={site.design.typography}
    data-hero={heroLayout(site.design)} data-motion={site.design.motion || undefined}
    style={{ "--plus-accent": site.colour, "--plus-cover-fit": site.design.coverFit ?? "cover",
      "--plus-cover-position": `${site.design.focusX ?? 50}% ${site.design.focusY ?? 50}%` } as React.CSSProperties}>
    <header className="plus-site-header">
      <p className="plus-site-wordmark">
        {isShopImage(shop.logo) && (
          // Logos use a small source on mobile and for high-density displays.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl(shop.logo, 180)} alt="" width={88} height={44} decoding="async" />
        )}
        {shop.name}
      </p>
      <nav aria-label="Website pages">
        {site.pages.map((item) => select
          ? <button key={item.slug} type="button" aria-current={item.slug === page ? "page" : undefined} onClick={() => select(item.slug)}>{item.title}</button>
          : <a key={item.slug} aria-current={item.slug === page ? "page" : undefined} href={item.slug === "home" ? home : `${home}/${item.slug}`}>{item.title}</a>)}
      </nav>
    </header>
    <h1 className="plus-site-title">{current.kind === "home" ? shop.name : current.title}</h1>
    {current.sections.map((section, index) => section.kind === "catalog"
      ? <Storefront key={index} shop={styledShop} products={products} preview={Boolean(select)} catalog={section} />
      : <section key={index} className="plus-site-section" data-section={section.kind}>
          <div className="plus-site-section-copy"><h2>{section.title}</h2>{section.text && <p>{section.text}</p>}</div>
          {section.images.length > 0 && <div className="plus-site-images">
            {section.images.map((image, position) => (
              // Cloudinary delivers responsive compressed images directly.
              // eslint-disable-next-line @next/next/no-img-element
              <img key={position} alt="" src={imageUrl(image, 640)}
                srcSet={`${imageUrl(image, 400)} 400w, ${imageUrl(image, 640)} 640w, ${imageUrl(image, 1000)} 1000w`}
                sizes="(max-width: 660px) 92vw, 45vw" loading="lazy" decoding="async" />
            ))}
          </div>}
          {section.kind === "contact" && <StoreContact shop={styledShop} preview={Boolean(select)} />}
        </section>)}
    {!current.sections.some((section) => section.kind === "contact") &&
      <StoreContact shop={styledShop} preview={Boolean(select)} />}
    <footer className="plus-site-footer">
      <p>{shop.name}</p>
      {select ? <button type="button" onClick={() => select("home")}>Home <ArrowRight size={17} aria-hidden="true" /></button>
        : <a href={home}>Home <ArrowRight size={17} aria-hidden="true" /></a>}
    </footer>
  </div>;
}
