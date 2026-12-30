"use client";

import { Image as ImageIcon, MessageCircle, Minus, Plus, Search, ShoppingBag, X } from "lucide-react";
import { Checkout } from "../_orders/checkout";
import { StoreContact } from "./store-contact";
import Image from "next/image";
import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { formatNaira } from "@/lib/product";
import { imageUrl } from "@/lib/shop-image";
import { heroProductPhotos, whatsappContact, whatsappOrder, type OrderItem, type StorefrontImage, type StorefrontProduct, type StorefrontShop } from "@/lib/storefront";
import "./storefront.css";
import { businessCategories } from "@/lib/business";
import { fontStacks, heroLayout, sequence, visible } from "@/lib/shop-design";
import "./studio-storefront.css";

type BagLine = { id: string; size: string; quantity: number };

function StorePhoto({ asset, alt, wide = false, thumbnail = false, eager = false }: {
  asset: StorefrontImage; alt: string; wide?: boolean; thumbnail?: boolean; eager?: boolean;
}) {
  const desktop = thumbnail ? 180 : wide ? 1600 : 820;
  const source = typeof asset === "string" ? asset : imageUrl(asset, desktop);
  return (
    <picture>
      {typeof asset !== "string" && !thumbnail && (
        <source media="(max-width: 640px)" srcSet={imageUrl(asset, wide ? 800 : 480)} />
      )}
      <Image unoptimized src={source} alt={alt} width={desktop} height={wide ? 900 : desktop}
        loading={eager ? "eager" : "lazy"} />
    </picture>
  );
}

function textOnColour(hex: string) {
  const [red, green, blue] = [1, 3, 5].map((index) => {
    const channel = Number.parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue > 0.179 ? "#141c17" : "#fff";
}

// Black or white maintains stronger contrast on custom studio colours.
function studioInk(hex: string) {
  return textOnColour(hex) === "#fff" ? "#fff" : "#000";
}

function ProductCard({ product, selectedSize, featured, onSize, onAdd }: {
  product: StorefrontProduct;
  selectedSize?: string;
  featured: boolean;
  onSize: (size: string) => void;
  onAdd: () => void;
}) {
  const [photo, setPhoto] = useState(0);
  const image = product.images[photo] ?? product.images[0];
  const [needsSize, setNeedsSize] = useState(false);

  return (
    <article className="shop-product" data-available={product.available}>
      <div className="shop-product-image">
        {image ? <StorePhoto asset={image} alt={product.name} /> : <ImageIcon size={32} aria-hidden="true" />}
        <span>{product.available ? product.category : "Sold out"}</span>
      </div>
      {product.images.length > 1 && (
        <div className="shop-product-photos" aria-label={`Photos of ${product.name}`}>
          {product.images.map((asset, index) => (
            <button key={index} type="button" aria-pressed={(image ? product.images.indexOf(image) : 0) === index}
              aria-label={`View photo ${index + 1} of ${product.name}`} onClick={() => setPhoto(index)}>
              <StorePhoto asset={asset} alt="" thumbnail />
            </button>
          ))}
        </div>
      )}
      <h3>{product.name}</h3>
      <p className="shop-price">{formatNaira(product.priceKobo)}</p>
      {product.description && (featured || product.description.length <= 160
        ? <p className="shop-product-description">{product.description}</p>
        : <details className="shop-product-details"><summary>Product details</summary>
            <p className="shop-product-description">{product.description}</p>
          </details>)}
      {product.available && product.sizes.length > 0 && (
        <div className="shop-sizes" role="group" aria-label={`Size for ${product.name}`}>
          <p>Select size</p>
          {product.sizes.map((size) => (
            <button type="button" key={size} aria-pressed={selectedSize === size}
              onClick={() => { onSize(size); setNeedsSize(false); }}>{size}</button>
          ))}
          {needsSize && <p className="shop-size-error" role="alert">Please select a size first.</p>}
        </div>
      )}
      <button className="shop-add" type="button" disabled={!product.available} onClick={() => {
        if (product.sizes.length && !product.sizes.includes(selectedSize ?? "")) setNeedsSize(true);
        else onAdd();
      }}>
        <ShoppingBag aria-hidden="true" size={17} /> {product.available ? "Add to bag" : "Sold out"}
      </button>
    </article>
  );
}

function Bag({ options, open, close, items, change, remove, checkout, checkoutEnabled, preview }: {
  options?: StorefrontShop["checkout"];
  open: boolean;
  close: () => void;
  items: OrderItem[];
  change: (id: string, size: string, by: number) => void;
  remove: (id: string, size: string) => void;
  checkout: () => void;
  checkoutEnabled: boolean;
  preview: boolean;
}) {
  const [ordering,setOrdering]=useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = drawer.current;
    if (open && dialog && !dialog.open) dialog.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);

  const quantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const total = items.reduce((sum, item) => sum + item.quantity * item.product.priceKobo, 0);

  return (
    <dialog ref={drawer} className="shop-bag" aria-label="Your bag" onClose={close}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div className="shop-bag-panel">
        <header>
          <div><h2>Your bag</h2><p>{quantity} {quantity === 1 ? "item" : "items"}</p></div>
          <button className="shop-icon-button" type="button" onClick={close} aria-label="Close shopping bag"><X aria-hidden="true" size={22} /></button>
        </header>
        {ordering && options ? <Checkout items={items} options={options} back={()=>setOrdering(false)}/> : <>
        <div className="shop-bag-items">
          {items.length ? (
            <ul>
              {items.map(({ product, size, quantity }) => (
                <li key={JSON.stringify([product.id, size])}>
                  <div className="shop-bag-photo">
                    {product.images[0] ? <StorePhoto asset={product.images[0]} alt="" thumbnail /> : <ImageIcon size={24} aria-hidden="true" />}
                  </div>
                  <div>
                    <h3>{product.name}</h3>
                    {size && <p>Size: {size}</p>}
                    <p>{formatNaira(product.priceKobo * quantity)}</p>
                    <div className="shop-quantity">
                      <button type="button" className="shop-icon-button" onClick={() => change(product.id, size, -1)} aria-label="Decrease quantity">
                        <Minus size={16} aria-hidden="true" />
                      </button>
                      <span>{quantity}</span>
                      <button type="button" className="shop-icon-button" onClick={() => change(product.id, size, 1)}
                        disabled={quantity >= 99} aria-label="Increase quantity"><Plus size={16} aria-hidden="true" /></button>
                      <button type="button" className="shop-remove" onClick={() => remove(product.id, size)}>Remove</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="shop-bag-empty">
              <ShoppingBag size={34} aria-hidden="true" />
              <p>Your bag is empty</p>
              <button className="shop-add" type="button" onClick={close}>Continue shopping</button>
            </div>
          )}
        </div>
        {items.length > 0 && (
          <footer>
            <p className="shop-bag-total" aria-live="polite"><span>Total</span><strong>{formatNaira(total)}</strong></p>
            {options && <button type="button" className="shop-primary" onClick={()=>setOrdering(true)}>Checkout · delivery &amp; pickup</button>}
            {checkoutEnabled ? (
              <button className={options?"eh-chat":"shop-primary"} onClick={checkout} type="button">
                <MessageCircle size={18} aria-hidden="true" /> {options?"Quick order on WhatsApp":"Order on WhatsApp"}
              </button>
            ) : <p>{preview ? "Checkout is disabled in preview." : "WhatsApp ordering is unavailable for this shop."}</p>}
          </footer>
        )}</>}
      </div>
    </dialog>
  );
}

export function Storefront({ shop, products, preview = false, catalog }: {
  shop: StorefrontShop; products: StorefrontProduct[]; preview?: boolean; catalog?: { title: string; text: string };
}) {
  const [cart, setCart] = useState<BagLine[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const editorial = shop.editorial;
  const design = editorial ? undefined : shop.design;
  const studio = design?.studio;
  const showHero = visible(studio,"hero");
  const showAbout = visible(studio,"story");
  const showContact = !editorial && visible(studio,"contact");
  const hasStudio = studio && Object.keys(studio).length > 0;
  const chosenHero = design && heroLayout(design);
  const autoPhotos = !editorial && !catalog && !shop.cover && showHero ? heroProductPhotos(products) : [];
  const slides = shop.cover ? [shop.cover,...(studio?.slideShow ? studio.slides ?? [] : [])] : [];
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState<boolean>();
  const slideCount = slides.length;
  useEffect(() => {
    if (slideCount < 2 || paused || !showHero || (paused===undefined && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    const timer = window.setInterval(()=>setSlide(n=>(n+1)%slideCount), 4800);
    return ()=>window.clearInterval(timer);
  }, [paused,slideCount,showHero]);
  const heroCover = slides[slide % (slideCount || 1)] ?? (chosenHero === "overlay" ? autoPhotos[0]?.asset : undefined);
  const mosaic = !heroCover && autoPhotos.length > 0;
  const categoryLabel = shop.category && shop.category !== "other" ? businessCategories[shop.category] : undefined;
  const heroDescription = !editorial && showAbout && shop.description.length > 180
    ? `${shop.description.slice(0, 177).replace(/\s+\S*$/, "").trimEnd()}…` : shop.description;

  const categories = [...new Set(products.map((product) => product.category))];
  const activeCategory = categories.includes(category) ? category : "";
  const query = search.trim().toLowerCase();
  const visibleProducts = products.filter(product => (!activeCategory || product.category === activeCategory)
    && (!query || `${product.name} ${product.category} ${product.description}`.toLowerCase().includes(query)));
  const chat = whatsappContact(shop);
  const collectionTitle = shop.category === "food" ? "Our menu" :
    shop.category === "fashion" ? "The collection" :
    shop.category === "beauty" ? "Shop beauty" :
    shop.category === "electronics" ? "Shop electronics" : "Shop products";
  const items: OrderItem[] = cart.flatMap((line) => {
    const product = products.find((entry) => entry.id === line.id);
    return product?.available && (product.sizes.length ? product.sizes.includes(line.size) : !line.size)
      ? [{ product, size: line.size, quantity: line.quantity }]
      : [];
  });
  const count = items.reduce((sum, item) => sum + item.quantity, 0);

  function add(product: StorefrontProduct) {
    const size = product.sizes.length ? selectedSizes[product.id] : "";
    if (!product.available || (product.sizes.length && !product.sizes.includes(size))) return;
    setCart((current) => current.some((line) => line.id === product.id && line.size === size)
      ? current.map((line) => line.id === product.id && line.size === size
        ? { ...line, quantity: Math.min(99, line.quantity + 1) } : line)
      : [...current, { id: product.id, size, quantity: 1 }]);
    setCartOpen(true);
  }

  function change(id: string, size: string, by: number) {
    setCart((current) => current.map((line) => line.id === id && line.size === size
      ? { ...line, quantity: Math.min(99, line.quantity + by) } : line).filter((line) => line.quantity > 0));
  }

  function remove(id: string, size: string) {
    setCart((current) => current.filter((line) => line.id !== id || line.size !== size));
  }

  function checkout() {
    if (preview) return;
    const url = whatsappOrder(shop, items, window.location.origin + window.location.pathname);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  }

  const colour = {
    "--shop-brand": shop.colour, "--shop-on-brand": textOnColour(shop.colour),
    "--cover-fit": design?.coverFit ?? (design ? "contain" : "cover"),
    "--cover-position": `${design?.focusX ?? 50}% ${design?.focusY ?? 50}%`,
    ...(hasStudio && studio ? {
      "--s2-position": `${studio.mobileX ?? design?.focusX ?? 50}% ${studio.mobileY ?? design?.focusY ?? 50}%`,
      "--s2-light": 1-(studio.dim ?? 0)/100,
      "--s2-price": studio.priceColour,
      "--studio-button": studio.buttonColour ?? shop.colour,
      "--studio-on-button": studioInk(studio.buttonColour ?? shop.colour),
      ...(studio.headingFont ? { "--studio-heading": fontStacks[studio.headingFont] } : {}),
      ...(studio.bodyFont ? { "--studio-body": fontStacks[studio.bodyFont] } : {}),
      ...(studio.background ? { "--studio-paper": studio.background, "--studio-ink": studioInk(studio.background) } : {}),
      ...(studio.heroColour ? { "--studio-hero": studio.heroColour, "--studio-hero-ink": studioInk(studio.heroColour) } : {}),
      ...(studio.storyColour ? { "--studio-story": studio.storyColour, "--studio-story-ink": studioInk(studio.storyColour) } : {}),
      ...(studio.footerColour ? { "--studio-footer": studio.footerColour, "--studio-footer-ink": studioInk(studio.footerColour) } : {}),
    } : {}),
  } as CSSProperties;

  const sectionOrder = sequence(studio).filter(id=>visible(studio,id));
  const picks = products.filter(p=>studio?.featured?.includes(p.id));
  const splitSocial = Boolean(studio?.order || studio?.hidden || studio?.showSocials !== undefined);
  const shopNavigation = <>
    <a href="#shop">Shop</a>
    {showAbout && <a href="#about">Our story</a>}
    {showContact && <a href="#contact">Contact</a>}
  </>;

  return (
    <div className={`shopfront ${editorial ? "shop-editorial" : ""}`} style={colour}
      data-grid-mode={studio?.gridMode} data-corners={studio?.corners} data-depth={studio?.buttonDepth} data-custom-price={studio?.priceColour}
      data-personality={design?.personality} data-type={design?.typography} data-layout={design?.layout}
      data-hero={chosenHero} data-category={shop.category} data-motion={design?.motion || undefined}
      data-studio={hasStudio || undefined} data-paper={Boolean(studio?.background) || undefined}
      data-heading={studio?.headingFont} data-body={studio?.bodyFont}
      data-button-shape={studio?.buttonShape} data-button-style={studio?.buttonStyle}
      data-header={studio?.headerStyle} data-card={studio?.cardStyle} data-image-ratio={studio?.imageRatio}
      data-cover-height={studio?.coverHeight} data-space={studio?.spacing}
      data-hero-colour={Boolean(studio?.heroColour) || undefined}
      data-story-colour={Boolean(studio?.storyColour) || undefined}
      data-footer-colour={Boolean(studio?.footerColour) || undefined}>
      {editorial?.announcement && <p className="shop-announcement">{editorial.announcement}</p>}
      <header className="shop-header">
        <div className="shop-wrap shop-header-inner">
          <a href={catalog || !showHero ? "#shop" : "#home"} className="shop-wordmark">
            {shop.logo && <StorePhoto asset={shop.logo} alt="" thumbnail />}
            {preview ? <span key={shop.name} className="s2-word">{editorial?.wordmark??shop.name}</span> : (editorial?.wordmark ?? shop.name)}{editorial && <span>.</span>}
          </a>
          {!catalog && <nav aria-label="Shop navigation">{shopNavigation}</nav>}
          <button type="button" className="shop-cart-trigger" onClick={() => setCartOpen(true)}>
            <ShoppingBag aria-hidden="true" size={20} /> Bag <span>{count}</span>
          </button>
        </div>
      </header>

      {!catalog && !showHero && <h1 className="shop-sr-only">{shop.name}</h1>}
      {sectionOrder.map((section) => <Fragment key={section}>
        {!catalog && section==="announcement" && studio?.announcement?.trim() && <aside className="s2-announce" data-block={section}>{studio.announcement}</aside>}
        {!catalog && section==="hero" && showHero && <section id="home" className={`shop-hero ${heroCover ? "shop-hero-photo" : ""} ${mosaic ? "shop-hero-auto" : ""}`}
        data-no-photo={!heroCover && !mosaic || undefined}>
        {heroCover && <StorePhoto asset={heroCover} alt="" wide eager />}
        {slideCount > 1 && <div className="s2-slide">
          <button type="button" aria-label="Next cover photo" onClick={()=>setSlide(n=>(n+1)%slideCount)}>{slide%slideCount+1} / {slideCount} →</button>
          <button type="button" onClick={()=>setPaused(paused===undefined?window.matchMedia("(prefers-reduced-motion: reduce)").matches?false:true:!paused)}>{paused===undefined?<><span className="s2-play">Play</span><span className="s2-pause">Pause</span></>:paused?"Play":"Pause"}</button>
        </div>}
        <div className="shop-wrap shop-hero-copy">
          {editorial ? <p className="shop-kicker">{editorial.collectionLabel}</p>
            : categoryLabel && <p className="shop-kicker shop-industry-label">{categoryLabel}</p>}
          <h1>{editorial?.heading ?? shop.name}
            {editorial && <><br /><em>{editorial.headingAccent}</em></>}
          </h1>
          <p>{heroDescription}</p>
          <div className="shop-hero-links">
            <a href="#shop" className="shop-hero-action">{shop.category === "food" ? "Explore menu" : "Explore collection"}</a>
            {showContact && (chat && !preview
              ? <a href={chat} target="_blank" rel="noopener noreferrer" className="shop-whatsapp"><MessageCircle size={18} aria-hidden="true" /> Chat on WhatsApp</a>
              : <a href="#contact" className="shop-contact-jump">Contact us</a>)}
          </div>
        </div>
        {mosaic && <div className="shop-auto-visual" data-count={autoPhotos.length}>
          {autoPhotos.map(({ asset, name }, index) =>
            <figure key={index}><StorePhoto asset={asset} alt={name} eager={index === 0} /></figure>)}
        </div>}
      </section>}

        {!catalog && section==="featured" && picks.length>0 && <section className="shop-wrap s2-extra" data-block={section}>
          <h2>Featured products</h2><div className="shop-product-grid">
          {picks.map(product=><ProductCard key={product.id} product={product} selectedSize={selectedSizes[product.id]} featured={false}
            onSize={size=>setSelectedSizes(prev=>({...prev,[product.id]:size}))} onAdd={()=>add(product)}/>)}</div>
        </section>}
        {!catalog && (section==="reviews" || section==="faq" || section==="delivery") && studio?.[section]?.trim() &&
          <section className="shop-wrap s2-extra" data-block={section}>
            <h2>{{reviews:"Customer reviews",faq:"Frequently asked questions",delivery:"Delivery information"}[section]}</h2>
            {studio[section]?.split("\n").filter(line=>line.trim()).map((line,i)=>{
              const [title,...details] = line.split("|");
              return section==="faq" && details.length ? <details key={i}><summary>{title}</summary><p>{details.join("|")}</p></details>
                : section==="reviews" ? <blockquote key={i}>{title}{details.length>0 && <cite> — {details.join("|")}</cite>}</blockquote> : <p key={i}>{line}</p>;
            })}
          </section>}
        {!catalog && !editorial && splitSocial && section==="socials" && <StoreContact shop={shop} preview={preview} part="socials"/>}
        {section === "products" ? (
          <section id="shop" className="shop-wrap shop-collection">
        <header>
          <div>{editorial && <p className="shop-kicker">Curated for you</p>}<h2>{catalog?.title ?? (editorial ? "The collection" : collectionTitle)}</h2>
            {catalog?.text && <p className="shop-product-description">{catalog.text}</p>}
          </div>
          <p>{visibleProducts.length} {visibleProducts.length === 1 ? "product" : "products"}</p>
        </header>
        {!editorial && products.length > 6 && <label className="shop-search">
          <Search size={19} aria-hidden="true" /><input type="search" value={search} maxLength={100}
            onChange={event => setSearch(event.target.value)} placeholder="Search products" aria-label="Search products" />
        </label>}
        {categories.length > 1 && (
          <div className="shop-category-filter" role="group" aria-label="Filter by category">
            <button type="button" aria-pressed={!activeCategory} onClick={() => setCategory("")}>All products</button>
            {categories.map((entry) => <button key={entry} type="button" aria-pressed={entry === activeCategory}
              onClick={() => setCategory(entry)}>{entry}</button>)}
          </div>
        )}
        {visibleProducts.length ? (
          <div className="shop-product-grid" data-single={visibleProducts.length === 1 || undefined}>
            {visibleProducts.map((product) => (
              <ProductCard key={product.id} product={product} selectedSize={selectedSizes[product.id]} featured={visibleProducts.length === 1}
                onSize={(size) => setSelectedSizes((current) => ({ ...current, [product.id]: size }))}
                onAdd={() => add(product)} />
            ))}
          </div>
        ) : <p className="shop-empty"><ShoppingBag size={23} aria-hidden="true" /> {query || activeCategory ? "No matching products. Try a different search or category." : "No products in the collection yet."}</p>}
      </section>
        ) : section === "story" && !catalog && showAbout ? (
          <section id="about" className="shop-about">
        {editorial && <p className="shop-kicker">{editorial.aboutLabel}</p>}
        <h2>{editorial?.aboutHeading ?? `About ${shop.name}`}
          {editorial && <> <em>{editorial.aboutAccent}</em></>}
        </h2>
        <p>{editorial?.aboutDescription ?? shop.description}</p>
      </section>
        ) : section === "contact" && !catalog && showContact ? <StoreContact shop={shop} preview={preview} part={splitSocial ? "contact":undefined} /> : null}
      </Fragment>)}

      {!catalog && <>
      <footer className="shop-footer">
        <p>{editorial ? editorial.wordmark + "." : shop.name}</p>
        {editorial && <p>{editorial.footerLine}</p>}
        {!editorial && <nav aria-label="Footer">{shopNavigation}</nav>}
        <small>{editorial ? "© 2026 MÉRA STUDIO. ALL RIGHTS RESERVED." : "Powered by EazyHub"}</small>
      </footer></>}

      <Bag key={String(cartOpen)} options={preview?undefined:shop.checkout} open={cartOpen} close={() => setCartOpen(false)} items={items} change={change} remove={remove}
        checkout={checkout} checkoutEnabled={!preview && Boolean(chat)} preview={preview} />
    </div>
  );
}
