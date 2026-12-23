"use client";

import type { User } from "firebase/auth";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { Check, Eye, LayoutTemplate, Monitor, Paintbrush, RotateCcw, Save, SlidersHorizontal, Smartphone, Tablet, Type } from "lucide-react";
import { useRef, useState, type CSSProperties } from "react";
import { Storefront } from "@/app/_storefront/storefront";
import { businessCategories, isBrandColour, type Business, type BusinessCategory } from "@/lib/business";
import { fontStacks, heroLayout, heroLayouts, industryStyles, personalities, personalityType, productLayouts,
  shopDesign, studioChoices, typePresets, validShopDesign, type DesignSettings, type StudioSettings } from "@/lib/shop-design";
import { productForStorefront, shopForStorefront } from "@/lib/storefront";
import { Spinner } from "./brand";
import { useProducts } from "./use-products";
import { useProductCapacity } from "./use-product-capacity";
import { withinProductCapacity } from "@/lib/product-capacity";
import "./studio-editor.css";

const panels = [
  { id: "styles", label: "Styles", icon: LayoutTemplate },
  { id: "identity", label: "Colours & fonts", icon: Type },
  { id: "cover", label: "Header & cover", icon: Paintbrush },
  { id: "products", label: "Products & buttons", icon: SlidersHorizontal },
  { id: "sections", label: "Sections", icon: LayoutTemplate },
] as const;

function Choice({ label, value, options, onChange, theme = false }: {
  label: string; value: string; options: Record<string, string>; onChange: (value: string) => void; theme?: boolean;
}) {
  return <label className="studio-field">
    <span>{label}</span>
    <select value={value} onChange={(event) => onChange(event.target.value)}>
      {theme && <option value="">Theme default</option>}
      {Object.entries(options).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
    </select>
  </label>;
}

function Colour({ label, value, fallback, change, reset }: {
  label: string; value?: string; fallback: string; change: (value: string) => void; reset?: () => void;
}) {
  return <div className="studio-colour">
    <label>
      <span>{label}</span>
      <span className="studio-colour-input"><input type="color" value={value ?? fallback}
        onChange={(event) => change(event.target.value)} /><code>{value?.toUpperCase() ?? (reset ? "Theme" : fallback.toUpperCase())}</code></span>
    </label>
    {reset && value !== undefined && <button className="studio-text-button" type="button" onClick={reset}>Reset</button>}
  </div>;
}

function designSignature(draft: DesignSettings) {
  const { studio, ...base } = shopDesign(draft);
  return JSON.stringify([draft.colour, base, Object.entries(studio ?? {}).sort(([a], [b]) => a.localeCompare(b))]);
}

function initialDesign(business: Business): DesignSettings {
  return { ...shopDesign(business.design, business.category), colour: isBrandColour(business.brand.colour) ? business.brand.colour : "#235640" };
}

// Retain the old props so existing routes still compile. Manual design replaces AI suggestions.
export function DesignEditor({ business, user }: { business: Business; user: User; available?: boolean; magicOnly?: boolean }) {
  const [saved, setSaved] = useState<DesignSettings>(() => initialDesign(business));
  const [draft, setDraft] = useState<DesignSettings>(saved);
  const [panel, setPanel] = useState<typeof panels[number]["id"]>("styles");
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [device, setDevice] = useState<"auto" | "phone" | "tablet">("auto");
  const mobileToolbar = useRef<HTMLDivElement>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const catalog = useProducts(user.uid);
  const capacity = useProductCapacity(user.uid);
  const studio = draft.studio ?? {};
  const dirty = designSignature(saved) !== designSignature(draft);
  const saving = saveStatus === "saving";

  function switchMobileView(view: "edit" | "preview") {
    setMobileView(view);
    // Prevent a long list of controls from leaving the merchant at the bottom
    // of the page when the preview replaces it. Draft and cart state stay mounted.
    if (view === "preview") setDevice("auto");
    requestAnimationFrame(() => mobileToolbar.current?.parentElement?.scrollIntoView({ block: "start", behavior: "instant" }));
  }

  function change(values: Partial<DesignSettings>) {
    setDraft((current) => ({ ...current, ...values }));
    setSaveStatus("idle");
  }

  function changeStudio<K extends keyof StudioSettings>(key: K, value: StudioSettings[K]) {
    setDraft((current) => {
      const next: StudioSettings = { ...current.studio };
      if (value === undefined) delete next[key];
      else next[key] = value;
      return { ...current, studio: next };
    });
    setSaveStatus("idle");
  }

  function studioChoice<K extends keyof typeof studioChoices>(key: K, label: string) {
    return <Choice label={label} value={studio[key] ?? ""} options={studioChoices[key]} theme
      onChange={(value) => changeStudio(key, (value || undefined) as StudioSettings[K])} />;
  }

  function studioColour(key: "background" | "heroColour" | "storyColour" | "footerColour" | "buttonColour",
    label: string, fallback: string) {
    return <Colour label={label} value={studio[key]} fallback={fallback} change={(value) => changeStudio(key, value)}
      reset={() => changeStudio(key, undefined)} />;
  }

  function applyPreset(category: BusinessCategory) {
    const preset = industryStyles[category].design;
    setDraft({ ...preset, studio: { ...preset.studio } });
    setSaveStatus("idle");
  }

  async function save() {
    if (saving || !dirty || !isBrandColour(draft.colour) || !validShopDesign(draft)) return;
    setSaveStatus("saving");
    try {
      const { db } = await import("@/lib/firebase");
      await updateDoc(doc(db, "businesses", user.uid), {
        "brand.colour": draft.colour,
        design: shopDesign(draft),
        updatedAt: serverTimestamp(),
      });
      setSaved(draft);
      setSaveStatus("saved");
    } catch {
      setSaveStatus("error");
    }
  }

  const recommended = Object.hasOwn(industryStyles, business.category) ? business.category : "other";
  const presetOrder = [recommended, ...(Object.keys(industryStyles) as BusinessCategory[]).filter((key) => key !== recommended)];

  return <section className="merchant-design-page studio-editor" id="design-studio" data-mobile-view={mobileView}>
    <header className="studio-intro">
      <div><span className="studio-overline"><Paintbrush size={15} aria-hidden="true" /> Eazy Design Studio</span>
        <h2>Make it yours.</h2><p>Choose a starting style, then customize every detail. Your products and business information stay exactly as they are.</p></div>
    </header>
    <div className="studio-mobile-toolbar" ref={mobileToolbar}>
      <div className="studio-mobile-actions" role="group" aria-label="Editor view">
        <button type="button" aria-pressed={mobileView === "edit"} onClick={() => switchMobileView("edit")}><Paintbrush size={17} aria-hidden="true" /> Edit</button>
        <button type="button" aria-pressed={mobileView === "preview"} onClick={() => switchMobileView("preview")}><Eye size={17} aria-hidden="true" /> Preview</button>
        <button type="button" className="studio-mobile-save" disabled={saving || !dirty} onClick={() => void save()}>
          {saving ? <Spinner /> : <Save size={17} aria-hidden="true" />} Save
        </button>
      </div>
      <p role="status" className="studio-mobile-status">{saving ? "Saving…" : saveStatus === "saved" ? "Design saved." : saveStatus === "error" ? "Could not save. Try again." : dirty ? "Unsaved changes" : "All changes saved"}</p>
    </div>
    <div className="studio-layout">
      <div className="studio-controls">
        <div className="studio-panel" aria-label="Design controls">
          <nav className="studio-tabs" aria-label="Design categories">
            {panels.map(({ id, label, icon: Icon }) => <button type="button" key={id} aria-pressed={panel === id}
              onClick={() => setPanel(id)}><Icon size={16} aria-hidden="true" /> {label}</button>)}
          </nav>
          <fieldset className="studio-fields" disabled={saving}>
            {panel === "styles" && <>
              <div className="studio-section-heading"><h3>Find your business style</h3><p>Pick any starting point. You can change all its settings before saving.</p></div>
              <div className="studio-presets">
                {presetOrder.map((key) => {
                  const preset = industryStyles[key];
                  const colours = [preset.design.colour, preset.design.studio?.background ?? "#faf9f6", preset.design.studio?.storyColour ?? "#e8e6df"];
                  const selected = designSignature(draft) === designSignature(preset.design);
                  return <button key={key} type="button" aria-pressed={selected} className="studio-preset" onClick={() => applyPreset(key)}>
                    <span className="studio-preset-sample" style={{ background: colours[1], color: colours[0],
                      fontFamily: fontStacks[preset.design.studio?.headingFont ?? "modern"], "--sample-accent": colours[0] } as CSSProperties}>
                      <span>Aa</span><span className="studio-sample-swatches">{colours.map((colour, index) => <i key={index} style={{ background: colour }} />)}</span>
                    </span>
                    <span className="studio-preset-copy">
                      <small>{businessCategories[key]}{key === recommended && <b> · For your business</b>}</small>
                      <strong>{preset.name}</strong><span>{preset.description}</span>
                    </span>
                    {selected && <Check size={17} className="studio-preset-check" aria-hidden="true" />}
                  </button>;
                })}
              </div>
              <Choice label="Overall personality" value={draft.personality}
                options={Object.fromEntries(Object.entries(personalities).map(([key, item]) => [key, item.label]))}
                onChange={(value) => {
                  const personality = value as DesignSettings["personality"];
                  change({ personality, typography: personalityType[personality] });
                }} />
            </>}
            {panel === "identity" && <>
              <div className="studio-section-heading"><h3>Colours & typography</h3><p>Define your brand colours and give the text its own personality.</p></div>
              <div className="studio-colours">
                <Colour label="Brand accent" value={draft.colour} fallback="#235640" change={(colour) => change({ colour })} />
                {studioColour("background", "Page background", "#faf9f6")}
                {studioColour("buttonColour", "Button colour", draft.colour)}
              </div>
              <Choice label="Theme typography (default heading)" value={draft.typography} options={typePresets}
                onChange={(value) => change({ typography: value as DesignSettings["typography"] })} />
              {studioChoice("headingFont", "Heading font")}
              {studioChoice("bodyFont", "Body font")}
              <div className="studio-type-sample" style={{fontFamily: fontStacks[studio.bodyFont ?? "modern"]}}>
                <strong style={{ fontFamily: studio.headingFont ? fontStacks[studio.headingFont] : undefined }}>Your brand, your style.</strong>
                <span>Beautifully presented products and a simple way to order.</span>
              </div>
            </>}
            {panel === "cover" && <>
              <div className="studio-section-heading"><h3>First impressions</h3><p>Adjust your storefront header and cover. Upload or replace the image in Branding.</p></div>
              {studioChoice("headerStyle", "Header style")}
              <Choice label="Cover layout" value={heroLayout(draft)} options={heroLayouts}
                onChange={(value) => change({ hero: value as DesignSettings["hero"] })} />
              {studioChoice("coverHeight", "Cover height")}
              <Choice label="Image fit" value={draft.coverFit ?? "contain"} options={{ contain: "Fit entire photo (no cropping)", cover: "Fill frame (may crop edges)" }}
                onChange={(value) => change({ coverFit: value as DesignSettings["coverFit"] })} />
              <p className="studio-cover-hint">Fit keeps the complete photo visible. Fill covers the whole frame but can crop its edges when the screen and photo shapes differ.</p>
              {([["focusX", "Horizontal image position"], ["focusY", "Vertical image position"]] as const).map(([key,label]) =>
                <label className="studio-field" key={key}><span>{label} <output>{draft[key] ?? 50}%</output></span>
                  <input type="range" min={0} max={100} value={draft[key] ?? 50} onChange={(event) => change({ [key]: event.target.valueAsNumber })} />
                </label>)}
              {studioColour("heroColour", "Cover background", draft.colour)}
            </>}
            {panel === "products" && <>
              <div className="studio-section-heading"><h3>Products & buttons</h3><p>Give your catalogue a distinctive look. Ordering, availability and prices stay unchanged.</p></div>
              <Choice label="Product layout" value={draft.layout} options={productLayouts}
                onChange={(value) => change({ layout: value as DesignSettings["layout"] })} />
              {studioChoice("cardStyle", "Product card style")}
              {studioChoice("imageRatio", "Product image shape")}
              {studioChoice("buttonShape", "Button corners")}
              {studioChoice("buttonStyle", "Button fill")}
              {studioColour("buttonColour", "Button colour", draft.colour)}
            </>}
            {panel === "sections" && <>
              <div className="studio-section-heading"><h3>Arrange your storefront</h3><p>Keep essential shopping features visible and choose which other sections to show.</p></div>
              {studioChoice("sectionOrder", "Section order")}
              {studioChoice("spacing", "Section spacing")}
              <div className="studio-toggles">
                {([["showHero", "Cover and introduction"], ["showAbout", "Our story"], ["showContact", "Contact and socials"]] as const).map(([key, label]) =>
                  <label key={key} className="studio-toggle"><span>{label}</span>
                    <input type="checkbox" checked={studio[key] !== false} onChange={(event) => changeStudio(key, event.target.checked ? undefined : false)} />
                  </label>)}
                <label className="studio-toggle"><span>Subtle animations</span><input type="checkbox" checked={draft.motion ?? false}
                  onChange={(event) => change({ motion: event.target.checked })} /></label>
              </div>
              <div className="studio-colours">
                {studioColour("storyColour", "Story background", "#eeece6")}
                {studioColour("footerColour", "Footer background", draft.colour)}
              </div>
            </>}
          </fieldset>
          <div className="studio-savebar">
            <p role="status" className="studio-save-status">
              {saving ? "Saving design…" : saveStatus === "saved" ? "Design saved successfully." : dirty ? "You have unsaved changes." : "All changes saved."}
            </p>
            <div className="studio-save-actions">
              <button type="button" className="merchant-logout" disabled={saving || !dirty} onClick={() => { setDraft(saved); setSaveStatus("idle"); }}><RotateCcw size={16} aria-hidden="true" /> Reset</button>
              <button type="button" className="merchant-button" disabled={saving || !dirty} onClick={() => void save()}>
                {saving ? <Spinner /> : <Save size={17} aria-hidden="true" />} Save design
              </button>
            </div>
            {saveStatus === "error" && <p role="alert" className="merchant-notice merchant-notice--error">Could not save. Check your connection and publish the updated Firestore rules.</p>}
          </div>
        </div>
      </div>
      <section id="studio-preview" className="studio-preview" aria-label="Live storefront preview">
        <div className="studio-preview-heading"><div><h3>Live preview</h3><p>Private preview · checkout disabled</p></div></div>
        <div className="studio-device-options" role="group" aria-label="Preview width">
          <button type="button" aria-pressed={device === "auto"} onClick={() => setDevice("auto")}><Monitor size={16} aria-hidden="true" /> Available width</button>
          <button type="button" aria-pressed={device === "tablet"} onClick={() => setDevice("tablet")}><Tablet size={16} aria-hidden="true" /> Tablet</button>
          <button type="button" aria-pressed={device === "phone"} onClick={() => setDevice("phone")}><Smartphone size={16} aria-hidden="true" /> Phone</button>
        </div>
        <div className="merchant-preview-frame studio-frame" data-device={device}>
          {catalog.status === "loading" ? <p className="merchant-inline-icon" role="status"><Spinner /> Loading products…</p>
            : catalog.status === "error" ? <p className="merchant-notice" role="alert">Could not load products for the preview.</p>
              : <Storefront shop={{ ...shopForStorefront(business), colour: draft.colour, design: shopDesign(draft) }}
                products={catalog.products.filter(product => withinProductCapacity(product.id, capacity.limit)).map(productForStorefront)} preview />}
        </div>
      </section>
    </div>
  </section>;
}
