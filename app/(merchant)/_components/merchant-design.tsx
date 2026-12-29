"use client";

import type { User } from "firebase/auth";

import {
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ChevronDown,
  Shuffle,
  Undo2,
  Redo2,
  Check,
  Eye,
  LayoutTemplate,
  Monitor,
  Paintbrush,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  Type,
} from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Storefront } from "@/app/_storefront/storefront";
import { businessCategories, isBrandColour, type Business } from "@/lib/business";
import { ImagePicker } from "./image-picker";
import { ProductEditor } from "./product-manager";
import { WebsiteActivation } from "./website-activation";
import Link from "next/link";
import { imageUrl, type ShopImage } from "@/lib/shop-image";
import {
  copyLimits,
  type Section,
  sequence,
  sections,
  visible,
  studioColourFields,
  extraStyles,
  fontStacks,
  heroLayout,
  heroLayouts,
  industryStyles,
  personalities,
  personalityType,
  productLayouts,
  shopDesign,
  studioChoices,
  typePresets,
  validShopDesign,
  type DesignSettings,
  type StudioSettings,
} from "@/lib/shop-design";
import { productForStorefront, shopForStorefront } from "@/lib/storefront";
import { Spinner } from "./brand";
import { useProducts } from "./use-products";
import { useProductCapacity } from "./use-product-capacity";
import { withinProductCapacity } from "@/lib/product-capacity";
import "./studio-editor.css";

const panels = [
  { id: "styles", label: "Styles", icon: LayoutTemplate },
  { id: "identity", label: "Fonts", icon: Type },
  { id: "cover", label: "Images", icon: Paintbrush },
  { id: "products", label: "Products", icon: SlidersHorizontal },
  { id: "sections", label: "Sections", icon: LayoutTemplate },
] as const;

function Choice({
  label,
  value,
  options,
  onChange,
  theme = false,
}: {
  label: string;
  value: string;
  options: Record<string, string>;
  onChange: (value: string) => void;
  theme?: boolean;
}) {
  return (
    <label className="studio-field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {theme && <option value="">Theme default</option>}
        {Object.entries(options).map(([key, name]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

function Colour({
  label,
  value,
  fallback,
  change,
  reset,
}: {
  label: string;
  value?: string;
  fallback: string;
  change: (value: string) => void;
  reset?: () => void;
}) {
  return (
    <div className="studio-colour">
      <label>
        <span>{label}</span>
        <span className="studio-colour-input">
          <input type="color" value={value ?? fallback} onChange={(event) => change(event.target.value)} />
          <code>{value?.toUpperCase() ?? (reset ? "Theme" : fallback.toUpperCase())}</code>
        </span>
      </label>
      {reset && value !== undefined && (
        <button className="studio-text-button" type="button" onClick={reset}>
          Reset
        </button>
      )}
    </div>
  );
}

function designSignature(draft: DesignSettings) {
  const { studio, ...base } = shopDesign(draft);
  return JSON.stringify([
    draft.colour,
    base,
    Object.entries(studio ?? {}).sort(([a], [b]) => a.localeCompare(b)),
  ]);
}

function initialDesign(business: Business): DesignSettings {
  return {
    ...shopDesign(business.design, business.category),
    colour: isBrandColour(business.brand.colour) ? business.brand.colour : "#235640",
  };
}

type Draft = DesignSettings & { name: string; description: string; logo?: ShopImage; cover?: ShopImage };
type Panel = (typeof panels)[number]["id"];
const themes = { ...industryStyles, ...extraStyles };
const names = { ...businessCategories, sneakers: "Sneakers", hair: "Hair & wigs", jewellery: "Jewellery" };
const hints = {
  announcement: "A short message above your shop",
  reviews: "One genuine review per line: Review | Customer",
  faq: "One per line: Question | Answer",
  delivery: "Where you deliver, timing and fees",
};
const visibility = {
  hero: "showHero",
  story: "showAbout",
  contact: "showContact",
  socials: "showSocials",
} as const;

function snapshot(b: Business): Draft {
  return {
    ...initialDesign(b),
    name: b.name,
    description: b.description,
    logo: b.brand.logo,
    cover: b.brand.cover,
  };
}
function same(a: Draft, b: Draft) {
  return (
    designSignature(a) === designSignature(b) &&
    a.name === b.name &&
    a.description === b.description &&
    JSON.stringify([a.logo, a.cover]) === JSON.stringify([b.logo, b.cover])
  );
}
function Reveal({
  business,
  user,
  close,
  preview,
}: {
  business: Business;
  user: User;
  close: () => void;
  preview: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog className="s2-reveal" ref={ref} onCancel={close} aria-label="Saved storefront">
      <div className="s2-party" aria-hidden>
        {Array.from({ length: 28 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 37) % 100) + "%",
              animationDelay: (i % 8) * 0.09 + "s",
              background: ["#61b28a", "#e6aa44", "#bed960"][i % 3],
            }}
          />
        ))}
      </div>
      <div className="s2-done">
        <Check /> Design saved
      </div>
      <h2>{business.name} is ready to preview!</h2>
      <p>Your design is saved. Check your website status below.</p>
      <div className="merchant-action-row">
        <button className="merchant-button" onClick={preview}>
          Preview website
        </button>
        <button className="merchant-logout" onClick={close}>
          Continue editing
        </button>
      </div>
      <WebsiteActivation user={user} business={business} />
    </dialog>
  );
}
export function DesignEditor({
  business,
  user,
  images = false,
}: {
  business: Business;
  user: User;
  images?: boolean;
  available?: boolean;
  magicOnly?: boolean;
}) {
  const [saved, setSaved] = useState(() => snapshot(business));
  const [draft, setDraft] = useState(saved);
  const [before, setBefore] = useState<Draft[]>([]);
  const [after, setAfter] = useState<Draft[]>([]);
  const [panel, setPanel] = useState<Panel>("styles");
  const [view, setView] = useState(false);
  const [device, setDevice] = useState<"auto" | "phone" | "tablet">("auto");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [done, setDone] = useState(false);
  const [mobile, setMobile] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const last = useRef(0);
  useEffect(() => () => window.clearTimeout(last.current), []);
  const [activeSection, setActiveSection] = useState<Section>();
  const catalog = useProducts(user.uid);
  const capacity = useProductCapacity(user.uid);
  const products =
    catalog.status === "ready"
      ? catalog.products.filter((p) => withinProductCapacity(p.id, capacity.limit)).map(productForStorefront)
      : [];
  const studio = draft.studio ?? {};
  const dirty = !same(saved, draft);
  const locked = saving || busy;
  const order = sequence(studio);
  const recommended = Object.hasOwn(industryStyles, business.category) ? business.category : "other";
  const presetOrder = [
    recommended,
    ...Object.keys(themes).filter((k) => k !== recommended),
  ] as (keyof typeof themes)[];
  useEffect(() => {
    if (!dirty) return;
    function guard(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty]);
  function change(values: Partial<Draft>, merge = false) {
    const next = { ...draft, ...values };
    if (same(draft, next)) return;
    if (!merge || !last.current) setBefore((old) => [...old.slice(-39), draft]);
    window.clearTimeout(last.current);
    last.current = merge
      ? window.setTimeout(() => {
          last.current = 0;
        }, 500)
      : 0;
    setAfter([]);
    setDraft(next);
    setError("");
  }
  function travel(back: boolean) {
    const src = back ? before : after;
    if (!src.length) return;
    (back ? setAfter : setBefore)((old) => [...old, draft]);
    (back ? setBefore : setAfter)(src.slice(0, -1));
    setDraft(src[src.length - 1]);
    window.clearTimeout(last.current);
    last.current = 0;
    setError("");
  }
  function changeStudio<K extends keyof StudioSettings>(key: K, value: StudioSettings[K], merge = false) {
    const next = { ...studio };
    if (value === undefined) delete next[key];
    else next[key] = value;
    change({ studio: next }, merge);
  }
  function choose(id: Panel, scroll = true, section?: Section) {
    if (locked) return;
    setActiveSection(section);
    if (section)
      requestAnimationFrame(() => {
        const row = sheet.current?.querySelector('[data-row="' + section + '"]');
        if (row && sheet.current)
          sheet.current.scrollTop +=
            row.getBoundingClientRect().top - sheet.current.getBoundingClientRect().top - 50;
      });
    setPanel(id);
    setView(false);
    sheet.current?.scrollTo(0, 0);
    if (scroll && id !== "sections")
      requestAnimationFrame(() => {
        const el = frame.current?.querySelector(
          id === "products" ? "#shop" : id === "cover" ? "#home" : ".shop-header",
        );
        if (el && frame.current)
          frame.current.scrollTop +=
            el.getBoundingClientRect().top - frame.current.getBoundingClientRect().top;
      });
  }
  function applyPreset(key: keyof typeof themes) {
    const preset = themes[key].design;
    const keep = { ...studio };
    for (const k of [...Object.keys(studioChoices), ...studioColourFields])
      if (k !== "sectionOrder") delete keep[k as keyof StudioSettings];
    frame.current?.scrollTo(0, 0);
    change({
      ...preset,
      studio: { ...keep, ...preset.studio },
      coverFit: draft.coverFit ?? "contain",
      focusX: draft.focusX ?? 50,
      focusY: draft.focusY ?? 50,
    });
  }
  function surprise() {
    const options = presetOrder.filter((k) => themes[k].design.colour !== draft.colour);
    applyPreset(options[crypto.getRandomValues(new Uint32Array(1))[0] % options.length]);
  }
  function toggle(id: Section) {
    const enabled = visible(studio, id);
    const next = { ...studio, hidden: (studio.hidden ?? []).filter((x) => x !== id) };
    if (enabled) next.hidden.push(id);
    if (id in visibility) next[visibility[id as keyof typeof visibility]] = !enabled;
    if (id === "contact") next.showSocials = visible(studio, "socials");
    change({ studio: next });
  }
  function move(i: number, d: number) {
    const next = [...order];
    next.splice(i + d, 0, ...next.splice(i, 1));
    changeStudio("order", next);
  }
  async function save() {
    if (locked || !dirty) return;
    if (draft.name.trim().length < 2 || !draft.description.trim()) {
      choose("cover");
      setError("Enter a name (2+ letters) and description in Images.");
      return;
    }
    if (!validShopDesign(draft) || !isBrandColour(draft.colour)) {
      setError("Review your colour and design settings.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const next = { ...draft, name: draft.name.trim(), description: draft.description.trim() };
      const response = await fetch("/api/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + (await user.getIdToken()) },
        body: JSON.stringify({
          ...(next.name !== saved.name ? { name: next.name } : {}),
          ...(next.description !== saved.description ? { description: next.description } : {}),
          ...(next.logo !== saved.logo ? { logo: next.logo ?? null } : {}),
          ...(next.cover !== saved.cover ? { cover: next.cover ?? null } : {}),
          ...(next.colour !== saved.colour ? { colour: next.colour } : {}),
          design: shopDesign(next),
        }),
      });
      if (!response.ok) {
        setError((await response.json()).message ?? "Could not save.");
        return;
      }
      setSaved(next);
      setDraft(next);
      setDone(true);
    } catch (e) {
      setError(
        (e as { code?: string }).code === "permission-denied"
          ? "Save denied. Check your account and Studio rules."
          : "Could not save. Check your connection and retry.",
      );
    } finally {
      setSaving(false);
    }
  }
  function studioChoice<K extends keyof typeof studioChoices>(key: K, label: string) {
    return (
      <Choice
        label={label}
        value={studio[key] ?? ""}
        options={studioChoices[key]}
        theme
        onChange={(value) => changeStudio(key, (value || undefined) as StudioSettings[K])}
      />
    );
  }

  function studioColour(
    key: "priceColour" | "background" | "heroColour" | "storyColour" | "footerColour" | "buttonColour",
    label: string,
    fallback: string,
  ) {
    return (
      <Colour
        label={label}
        value={studio[key]}
        fallback={fallback}
        change={(value) => changeStudio(key, value)}
        reset={() => changeStudio(key, undefined)}
      />
    );
  }

  const current = {
    ...business,
    name: draft.name,
    description: draft.description,
    brand: { colour: draft.colour, logo: draft.logo, cover: draft.cover },
    design: shopDesign(draft),
  };
  const px = mobile ? (studio.mobileX ?? draft.focusX ?? 50) : (draft.focusX ?? 50);
  const py = mobile ? (studio.mobileY ?? draft.focusY ?? 50) : (draft.focusY ?? 50);
  function showCover() {
    requestAnimationFrame(() => {
      const photo = frame.current?.querySelector("#home > picture");
      if (photo && frame.current)
        frame.current.scrollTop +=
          photo.getBoundingClientRect().top - frame.current.getBoundingClientRect().top;
    });
  }
  function focus(x: number, y: number) {
    showCover();
    if (mobile) change({ studio: { ...studio, mobileX: x, mobileY: y } }, true);
    else change({ focusX: x, focusY: y }, true);
  }
  function drag(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const pct = (n: number) => Math.max(0, Math.min(100, Math.round(100 * n)));
    focus(pct((e.clientX - r.left) / r.width), pct((e.clientY - r.top) / r.height));
  }
  return (
    <section className="s2" data-view={view} aria-label="Design Studio">
      <div className="s2-tools">
        <Link
          aria-label="Back to My Website"
          href="/dashboard/website?tab=business"
          onClick={(e) => {
            if (locked || (dirty && !confirm("Discard your unsaved design changes?"))) e.preventDefault();
          }}
        >
          <ArrowLeft />
        </Link>
        <strong>
          Studio <small>2.0</small>
        </strong>
        <button aria-label="Undo" disabled={!before.length || locked} onClick={() => travel(true)}>
          <Undo2 />
        </button>
        <button aria-label="Redo" disabled={!after.length || locked} onClick={() => travel(false)}>
          <Redo2 />
        </button>
        <button aria-label="Reset to saved design" disabled={!dirty || locked} onClick={() => change(saved)}>
          <RotateCcw />
        </button>
        <button className="s2-save" disabled={!dirty || locked} onClick={save}>
          {saving ? <Spinner /> : <Save />}
          {saving ? "Saving" : "Save"}
        </button>
      </div>
      <div role="status" className="s2-status" data-error={!!error}>
        {error ||
          (busy
            ? "Uploading image…"
            : saving
              ? "Saving design…"
              : dirty
                ? "Unsaved changes · Tap Save to keep them"
                : "Preview · Checkout disabled")}
      </div>
      {saving && (
        <div className="s2-progress" aria-hidden="true">
          <span>Preparing your storefront…</span>
          <span>Applying brand colours…</span>
          <span>Arranging your catalogue…</span>
          <span>Finishing your preview…</span>
        </div>
      )}
      <div className="s2-main">
        <div className="s2-stage">
          <div className="studio-device-options">
            {(
              [
                ["auto", Monitor],
                ["tablet", Tablet],
                ["phone", Smartphone],
              ] as const
            ).map(([id, Icon]) => (
              <button key={id} aria-label={id} aria-pressed={device === id} onClick={() => setDevice(id)}>
                <Icon size={18} />
                {id}
              </button>
            ))}
          </div>
          <div
            className="studio-frame s2-frame"
            data-device={device}
            ref={frame}
            onClickCapture={(e) => {
              if (view || !(e.target instanceof Element)) return;
              const target = e.target.closest(
                ".shop-header,#home,#shop,#contact,#about,#socials,.s2-extra,.s2-announce,.shop-footer",
              );
              if (!target || e.target.closest(".s2-slide")) return;
              e.preventDefault();
              e.stopPropagation();
              const block =
                target.getAttribute("data-block") ?? (target.id === "about" ? "story" : target.id);
              choose(
                target.matches(".shop-header,#home")
                  ? "cover"
                  : target.id === "shop"
                    ? "products"
                    : "sections",
                false,
                block as Section,
              );
            }}
          >
            {catalog.status === "loading" ? (
              <p role="status">Loading your products…</p>
            ) : catalog.status === "error" ? (
              <p role="alert">Could not load your products. Refresh to try again.</p>
            ) : (
              <Storefront shop={shopForStorefront(current)} products={products} preview />
            )}
          </div>
        </div>
        {!view && (
          <div className="s2-sheet" ref={sheet}>
            <div className="s2-title">
              <strong>{panels.find((p) => p.id === panel)?.label}</strong>
              <button aria-label="Expand preview" disabled={locked} onClick={() => setView(true)}>
                <ChevronDown />
              </button>
            </div>
            <fieldset className="studio-fields" disabled={locked}>
              {panel === "styles" && (
                <>
                  <div className="studio-section-heading">
                    <h3>Find your business style</h3>
                    <p>Pick any starting point. You can change all its settings before saving.</p>
                  </div>
                  <button className="s2-shuffle" type="button" onClick={surprise}>
                    <Shuffle size={18} /> Surprise me
                  </button>
                  <div className="studio-presets">
                    {presetOrder.map((key) => {
                      const preset = themes[key];
                      const colours = [
                        preset.design.colour,
                        preset.design.studio?.background ?? "#faf9f6",
                        preset.design.studio?.storyColour ?? "#e8e6df",
                      ];
                      const selected =
                        draft.colour === preset.design.colour &&
                        draft.personality === preset.design.personality &&
                        draft.hero === preset.design.hero;
                      return (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={selected}
                          className="studio-preset"
                          onClick={() => applyPreset(key)}
                        >
                          <span
                            className="studio-preset-sample"
                            style={
                              {
                                background: colours[1],
                                color: colours[0],
                                fontFamily: fontStacks[preset.design.studio?.headingFont ?? "modern"],
                                "--sample-accent": colours[0],
                              } as CSSProperties
                            }
                          >
                            <span>Aa</span>
                            <span className="studio-sample-swatches">
                              {colours.map((colour, index) => (
                                <i key={index} style={{ background: colour }} />
                              ))}
                            </span>
                          </span>
                          <span className="studio-preset-copy">
                            <small>
                              {names[key]}
                              {key === recommended && <b> · For your business</b>}
                            </small>
                            <strong>{preset.name}</strong>
                            <span>{preset.description}</span>
                          </span>
                          {selected && <Check size={17} className="studio-preset-check" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                  <Choice
                    label="Overall personality"
                    value={draft.personality}
                    options={Object.fromEntries(
                      Object.entries(personalities).map(([key, item]) => [key, item.label]),
                    )}
                    onChange={(value) => {
                      const personality = value as DesignSettings["personality"];
                      change({ personality, typography: personalityType[personality] });
                    }}
                  />
                </>
              )}
              {panel === "identity" && (
                <>
                  <div className="studio-section-heading">
                    <h3>Colours & typography</h3>
                    <p>Define your brand colours and give the text its own personality.</p>
                  </div>
                  <div className="studio-colours">
                    <Colour
                      label="Brand accent"
                      value={draft.colour}
                      fallback="#235640"
                      change={(colour) => change({ colour })}
                    />
                    {studioColour("background", "Page background", "#faf9f6")}
                    {studioColour("buttonColour", "Button colour", draft.colour)}
                  </div>
                  <Choice
                    label="Theme typography (default heading)"
                    value={draft.typography}
                    options={typePresets}
                    onChange={(value) => change({ typography: value as DesignSettings["typography"] })}
                  />
                  {studioChoice("headingFont", "Heading font")}
                  {studioChoice("bodyFont", "Body font")}
                  <div
                    className="studio-type-sample"
                    style={{ fontFamily: fontStacks[studio.bodyFont ?? "modern"] }}
                  >
                    <strong
                      style={{ fontFamily: studio.headingFont ? fontStacks[studio.headingFont] : undefined }}
                    >
                      Your brand, your style.
                    </strong>
                    <span>Beautifully presented products and a simple way to order.</span>
                  </div>
                </>
              )}
              {panel === "cover" && (
                <>
                  <div className="studio-section-heading">
                    <h3>First impressions</h3>
                    <p>Adjust your storefront header and cover. Changes appear in your preview.</p>
                  </div>
                  <label className="studio-field">
                    Business name
                    <input
                      value={draft.name}
                      maxLength={80}
                      onChange={(e) => {
                        frame.current?.scrollTo(0, 0);
                        change({ name: e.target.value }, true);
                      }}
                    />
                  </label>
                  <label className="studio-field">
                    Your story
                    <textarea
                      value={draft.description}
                      maxLength={500}
                      onChange={(e) => change({ description: e.target.value }, true)}
                    />
                  </label>
                  <ImagePicker
                    user={user}
                    kind="logo"
                    label="Logo"
                    images={draft.logo ? [draft.logo] : []}
                    enabled={images}
                    limit={1}
                    onBusyChange={setBusy}
                    onChange={(photos) => {
                      frame.current?.scrollTo(0, 0);
                      change({ logo: photos[0] });
                    }}
                  />
                  <ImagePicker
                    user={user}
                    kind="cover"
                    label="Cover photos · first is the main cover"
                    images={draft.cover ? [draft.cover, ...(studio.slides ?? [])] : []}
                    enabled={images}
                    limit={3}
                    onBusyChange={setBusy}
                    onChange={(photos) => {
                      change({
                        cover: photos[0],
                        studio: { ...studio, slides: photos.slice(1), slideShow: photos.length > 1 },
                      });
                      showCover();
                    }}
                  />
                  {!!studio.slides?.length && (
                    <label className="studio-toggle">
                      Rotate cover photos
                      <input
                        type="checkbox"
                        checked={!!studio.slideShow}
                        onChange={(e) => changeStudio("slideShow", e.target.checked)}
                      />
                    </label>
                  )}
                  {studioChoice("headerStyle", "Header style")}
                  <Choice
                    label="Cover layout"
                    value={heroLayout(draft)}
                    options={heroLayouts}
                    onChange={(value) => change({ hero: value as DesignSettings["hero"] })}
                  />
                  {studioChoice("coverHeight", "Cover height")}
                  <Choice
                    label="Image fit"
                    value={draft.coverFit ?? "contain"}
                    options={{
                      contain: "Fit entire photo (no cropping)",
                      cover: "Fill frame (may crop edges)",
                    }}
                    onChange={(value) => change({ coverFit: value as DesignSettings["coverFit"] })}
                  />
                  <p className="studio-cover-hint">
                    Fit keeps the complete photo visible. Fill covers the whole frame but can crop its edges
                    when the screen and photo shapes differ.
                  </p>
                  <label className="studio-toggle">
                    Edit phone position
                    <input
                      type="checkbox"
                      checked={mobile}
                      onChange={(e) => {
                        showCover();
                        setMobile(e.target.checked);
                        setDevice(e.target.checked ? "phone" : "auto");
                      }}
                    />
                  </label>
                  {draft.cover && (
                    <div
                      className="s2-focus"
                      style={{ backgroundImage: 'url("' + imageUrl(draft.cover, 600) + '")' }}
                      onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        drag(e);
                      }}
                      onPointerMove={(e) => {
                        if (e.currentTarget.hasPointerCapture(e.pointerId)) drag(e);
                      }}
                    >
                      <i style={{ left: px + "%", top: py + "%" }} />
                    </div>
                  )}
                  <p className="studio-cover-hint">
                    Drag the dot or use the sliders. Fill shows the effect best. Phone settings apply up to
                    640px.
                  </p>
                  <label className="studio-field">
                    Horizontal · {px}%
                    <input type="range" value={px} onChange={(e) => focus(+e.target.value, py)} />
                  </label>
                  <label className="studio-field">
                    Vertical · {py}%
                    <input type="range" value={py} onChange={(e) => focus(px, +e.target.value)} />
                  </label>
                  <label className="studio-field">
                    Darken photo · {studio.dim ?? 0}%
                    <input
                      type="range"
                      value={studio.dim ?? 0}
                      onChange={(e) => {
                        showCover();
                        changeStudio("dim", +e.target.value, true);
                      }}
                    />
                  </label>
                  <button
                    className="studio-text-button"
                    onClick={() => {
                      const next = { ...studio };
                      delete next.mobileX;
                      delete next.mobileY;
                      change({ studio: next });
                    }}
                  >
                    Use the same position on all screens
                  </button>
                  {studioColour("heroColour", "Cover background", draft.colour)}
                </>
              )}
              {panel === "products" && (
                <>
                  <div className="studio-section-heading">
                    <h3>Products & buttons</h3>
                    <p>
                      Give your catalogue a distinctive look. Ordering, availability and prices stay
                      unchanged.
                    </p>
                  </div>
                  <Choice
                    label="Product layout"
                    value={draft.layout}
                    options={productLayouts}
                    onChange={(value) => {
                      const next = { ...studio };
                      delete next.gridMode;
                      change({ studio: next, layout: value as DesignSettings["layout"] });
                    }}
                  />
                  <button
                    className="s2-shuffle"
                    disabled={catalog.status !== "ready" || products.length >= capacity.limit}
                    onClick={() => setAdding(true)}
                  >
                    Add a product · {products.length}/{capacity.limit}
                  </button>
                  <p className="studio-cover-hint">
                    Product changes save separately and appear immediately. Undo applies to design changes
                    only.
                  </p>
                  <Choice
                    label="Columns"
                    value={studio.gridMode ?? ""}
                    options={studioChoices.gridMode}
                    theme
                    onChange={(v) => {
                      const next = { ...studio };
                      if (v) next.gridMode = v as StudioSettings["gridMode"];
                      else delete next.gridMode;
                      change({ studio: next, layout: "grid" });
                    }}
                  />
                  {studioChoice("corners", "Image corners")}
                  {studioChoice("buttonDepth", "Button shadow")}
                  {studioColour("priceColour", "Price colour", draft.colour)}
                  {studioChoice("cardStyle", "Product card style")}
                  {studioChoice("imageRatio", "Product image shape")}
                  {studioChoice("buttonShape", "Button corners")}
                  {studioChoice("buttonStyle", "Button fill")}
                  {studioColour("buttonColour", "Button colour", draft.colour)}
                </>
              )}
              {panel === "sections" && (
                <>
                  <div className="studio-section-heading">
                    <h3>Arrange your storefront</h3>
                    <p>Keep essential shopping features visible and choose which other sections to show.</p>
                  </div>
                  {studioChoice("spacing", "Section spacing")}
                  <label className="studio-toggle">
                    Subtle animations
                    <input
                      type="checkbox"
                      checked={!!draft.motion}
                      onChange={(e) => change({ motion: e.target.checked })}
                    />
                  </label>
                  <p className="studio-cover-hint">
                    Move sections with the arrows. Empty sections stay hidden until you add content. The
                    catalogue stays available.
                  </p>
                  {order.map((id, i) => (
                    <div className="s2-row" data-row={id} data-selected={activeSection === id} key={id}>
                      <div>
                        <label>
                          <input
                            type="checkbox"
                            disabled={id === "products"}
                            checked={visible(studio, id)}
                            onChange={() => toggle(id)}
                          />
                          {sections[id]}
                        </label>
                        <button
                          aria-label={"Move " + sections[id] + " up"}
                          disabled={!i}
                          onClick={() => move(i, -1)}
                        >
                          <ArrowUp />
                        </button>
                        <button
                          aria-label={"Move " + sections[id] + " down"}
                          disabled={i === order.length - 1}
                          onClick={() => move(i, 1)}
                        >
                          <ArrowDown />
                        </button>
                      </div>
                      {visible(studio, id) &&
                        (id === "announcement" || id === "reviews" || id === "faq" || id === "delivery") && (
                          <label className="studio-field">
                            {hints[id]}
                            <textarea
                              maxLength={copyLimits[id]}
                              value={studio[id] ?? ""}
                              onChange={(e) => changeStudio(id, e.target.value, true)}
                            />
                          </label>
                        )}
                      {visible(studio, id) && id === "featured" && (
                        <details>
                          <summary>Select up to four products</summary>
                          {products.length === 0 && <p>Add a product first.</p>}
                          {products.map((p) => {
                            const ids = (studio.featured ?? []).filter((key) =>
                              products.some((item) => item.id === key),
                            );
                            return (
                              <label key={p.id}>
                                <input
                                  type="checkbox"
                                  checked={ids.includes(p.id)}
                                  disabled={!ids.includes(p.id) && ids.length >= 4}
                                  onChange={(e) =>
                                    changeStudio(
                                      "featured",
                                      e.target.checked ? [...ids, p.id] : ids.filter((key) => key !== p.id),
                                    )
                                  }
                                />
                                {p.name}
                              </label>
                            );
                          })}
                        </details>
                      )}
                    </div>
                  ))}
                  <div className="studio-colours">
                    {studioColour("storyColour", "Story background", "#eeece6")}
                    {studioColour("footerColour", "Footer background", draft.colour)}
                  </div>
                </>
              )}
            </fieldset>
          </div>
        )}
      </div>
      <nav className="s2-dock" aria-label="Studio tools">
        {panels.map(({ id, label, icon: Icon }) => (
          <button key={id} disabled={locked} aria-pressed={!view && panel === id} onClick={() => choose(id)}>
            <Icon />
            {label}
          </button>
        ))}
        <button
          aria-pressed={view}
          disabled={locked}
          onClick={() => {
            setView(!view);
            if (!view) frame.current?.scrollTo(0, 0);
          }}
        >
          {view ? <Paintbrush /> : <Eye />}
          {view ? "Edit" : "Preview"}
        </button>
      </nav>
      {adding && (
        <ProductEditor
          user={user}
          product={null}
          uploadsEnabled={images}
          magicAvailable={false}
          onClose={() => setAdding(false)}
        />
      )}
      {done && (
        <Reveal
          business={current}
          user={user}
          close={() => setDone(false)}
          preview={() => {
            setDone(false);
            setView(true);
            frame.current?.scrollTo(0, 0);
            if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
              frame.current?.animate(
                [
                  { opacity: 0.35, transform: "scale(.94)" },
                  { opacity: 1, transform: "scale(1)" },
                ],
                { duration: 450, easing: "ease-out" },
              );
          }}
        />
      )}
    </section>
  );
}
