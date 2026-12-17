"use client";

import type { User } from "firebase/auth";
import { ArrowDown, ArrowUp, Globe2, MessageCircle, Plus, Save, Sparkles, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { WebsiteView } from "@/app/_storefront/website-view";
import { SHOP_DOMAIN, type Business } from "@/lib/business";
import { heroLayout, heroLayouts, personalities, personalityType, productLayouts, typePresets, type ShopDesign } from "@/lib/shop-design";
import { productForStorefront, shopForStorefront } from "@/lib/storefront";
import { newPage, newSection, pageKinds, sectionKinds, websiteSlug, type PageKind, type SectionKind, type Website, type WebsitePage, type WebsiteSection } from "@/lib/website";
import { Spinner } from "./brand";
import { DevicePreview } from "./device-preview";
import { MagicStatus, WritingAssist, useEazyMagic } from "./eazy-magic";
import { ImagePicker } from "./image-picker";
import { useProducts } from "./use-products";
import { supportLink } from "@/lib/support";
import "./website-editor.css";

type State = { draft: Website; revision: number; limit: number; active: boolean; held: boolean; published: boolean; publishedRevision: number | null };

function reorder<T>(list: T[], from: number, by: number) {
  const to = from + by;
  if (from < 0 || to < 0 || to >= list.length) return list;
  const copy = [...list];
  [copy[from], copy[to]] = [copy[to], copy[from]];
  return copy;
}

export function WebsiteEditor({ user, business, images, ai, tab }: {
  user: User; business: Business; images: boolean; ai: boolean; tab: "pages" | "design" | "magic" | "preview";
}) {
  const [state, setState] = useState<State>();
  const [draft, setDraft] = useState<Website>();
  const [selected, setSelected] = useState<PageKind>("home");
  const [previewPage, setPreviewPage] = useState("home");
  const [nextPage, setNextPage] = useState<PageKind>("about");
  const [nextSection, setNextSection] = useState<SectionKind>("text");
  const [brief, setBrief] = useState("");
  const [changes, setChanges] = useState("");
  const [suggestion, setSuggestion] = useState<Website>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [reload, setReload] = useState(0);
  const products = useProducts(user.uid);
  const magic = useEazyMagic(user);
  const frozen = busy || uploading || magic.busy || Boolean(suggestion);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/website", { headers: { Authorization: `Bearer ${await user.getIdToken()}` }, signal: controller.signal });
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok) { setNotice(data.message); return; }
        setState(data); setDraft(data.draft); setDirty(false);
      } catch {
        if (!controller.signal.aborted) setNotice("Couldn’t load your saved website.");
      }
    }
    void load(); return () => controller.abort();
  }, [user, reload]);

  function edit(site: Website) { setDraft(site); setDirty(true); setNotice(""); }

  async function submit(action: "save" | "publish" | "unpublish") {
    if (!state || !draft || frozen) return;
    setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/website", { method: "POST",
        headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ action, revision: state.revision, ...(action === "save" ? { site: draft } : {}) }),
      });
      const result = await response.json();
      if (!response.ok) { setNotice(result.message ?? "Couldn’t update your website."); return; }
      setState({ ...state, ...result }); setDirty(false);
      setNotice(action === "save" ? "Draft saved." : action === "publish" ? "Website published." : "Website unpublished.");
    } catch { setNotice("Couldn’t update your website. Try again."); }
    finally { setBusy(false); }
  }

  if (!state || !draft) return <section className="website-panel-stack"><h2>Website editor</h2>
    <p role="status">{notice || <><Spinner /> Loading your website…</>}</p>
    <Link href="/dashboard/billing" className="merchant-logout">View plans and billing</Link>
  </section>;

  const page = draft.pages.find((entry) => entry.kind === selected) ?? draft.pages[0];
  const display = suggestion ?? draft;
  const displayPage = display.pages.some((entry) => entry.slug === previewPage) ? previewPage : "home";
  const choices = Object.keys(pageKinds).filter((kind) => !draft.pages.some((entry) => entry.kind === kind)) as PageKind[];
  const addKind = choices.includes(nextPage) ? nextPage : choices[0];
  const sectionChoices = (Object.keys(sectionKinds) as SectionKind[]).filter((kind) =>
    (kind !== "contact" && kind !== "catalog") || !page.sections.some((section) => section.kind === kind));
  const addSection = sectionChoices.includes(nextSection) ? nextSection : sectionChoices[0];
  const finishing = supportLink(`Hello EazyHub, I’d like professional finishing for https://${SHOP_DOMAIN}/${business.slug}.${
    changes.trim() ? `\n\nRequested changes:\n${changes.trim()}` : ""
  }`);

  function editPage(value: WebsitePage) {
    if (!draft) return;
    edit({ ...draft, pages: draft.pages.map((entry) => entry.kind === page.kind ? value : entry) });
  }
  function editSection(index: number, value: WebsiteSection) {
    editPage({ ...page, sections: page.sections.map((section, position) => position === index ? value : section) });
  }
  function editDesign(values: Partial<ShopDesign>) {
    if (draft) edit({ ...draft, design: { ...draft.design, ...values } });
  }

  return <section className="website-panel-stack">
    <header className="merchant-dashboard-intro"><h2>{tab === "pages" ? "Your pages" : tab === "design" ? "Website design" : tab === "magic" ? "Eazy Magic" : "Private preview"}</h2>
      <p className="merchant-description">{state.held ? "On hold" : state.active && business.status === "live" ? "Live" : "Private draft"} · {draft.pages.length} of {state.limit} pages</p>
    </header>
    <div className="website-editor" data-preview-only={tab === "preview" || undefined}>
      {tab !== "preview" && <div className="website-editor-controls">
        {tab === "pages" && <><section className="merchant-settings-panel">
          <h2>Pages</h2>
          <fieldset disabled={frozen} className="website-editor-stack">
            <ol className="website-page-list">
              {draft.pages.map((entry, index) => <li key={entry.kind}>
                <button type="button" className="merchant-logout" aria-pressed={page.kind === entry.kind}
                  onClick={() => { setSelected(entry.kind); setPreviewPage(entry.slug); }}>{entry.title}</button>
                <button type="button" className="merchant-icon-button" aria-label={`Move ${entry.title} up`} disabled={!index}
                  onClick={() => edit({ ...draft, pages: reorder(draft.pages, index, -1) })}><ArrowUp size={16} /></button>
                <button type="button" className="merchant-icon-button" aria-label={`Move ${entry.title} down`} disabled={index === draft.pages.length - 1}
                  onClick={() => edit({ ...draft, pages: reorder(draft.pages, index, 1) })}><ArrowDown size={16} /></button>
                {entry.kind !== "home" && <button type="button" className="merchant-icon-button" aria-label={`Remove ${entry.title}`}
                  onClick={() => edit({ ...draft, pages: draft.pages.filter((item) => item.kind !== entry.kind) })}><Trash2 size={16} /></button>}
              </li>)}
            </ol>
            {addKind && draft.pages.length < state.limit && <label className="merchant-field">New page type
              <select value={addKind} onChange={(event) => setNextPage(event.target.value as PageKind)}>
                {choices.map((kind) => <option value={kind} key={kind}>{pageKinds[kind]}</option>)}
              </select>
              <button type="button" className="merchant-logout" onClick={() => {
                const added = newPage(addKind); edit({ ...draft, pages: [...draft.pages, added] }); setSelected(addKind); setPreviewPage(added.slug);
              }}><Plus size={17} aria-hidden="true" /> Add page</button>
            </label>}
          </fieldset>
        </section>
        <section className="merchant-settings-panel">
          <h2>Edit {pageKinds[page.kind]}</h2>
          <fieldset disabled={frozen} className="website-editor-stack">
            <label className="merchant-field">Page name<input value={page.title} maxLength={45} onChange={(event) => editPage({ ...page, title: event.target.value })} /></label>
            {page.kind !== "home" && <label className="merchant-field">Page address<input value={page.slug} maxLength={40}
              onChange={(event) => { editPage({ ...page, slug: event.target.value }); setPreviewPage(event.target.value); }}
              onBlur={(event) => {
                const slug = websiteSlug(event.target.value);
                if (slug !== page.slug) { editPage({ ...page, slug }); setPreviewPage(slug); }
              }} /></label>}
            {page.sections.map((section, index) => <div className="website-section-editor website-editor-stack" key={`${page.kind}-${index}`}>
              <strong>{sectionKinds[section.kind]}</strong>
              <label className="merchant-field">Heading<input value={section.title} maxLength={80}
                onChange={(event) => editSection(index, { ...section, title: event.target.value })} /></label>
              <WritingAssist available={ai} user={user} target="headline" value={section.title}
                apply={(title) => editSection(index, { ...section, title })} />
              <label className="merchant-field">Text<textarea rows={4} value={section.text} maxLength={1400}
                onChange={(event) => editSection(index, { ...section, text: event.target.value })} /></label>
              <WritingAssist available={ai} user={user} target={section.kind === "services" || page.kind === "services" ? "service" : page.kind === "about" ? "about" : "section"}
                value={section.text} apply={(text) => editSection(index, { ...section, text })} />
              {section.kind !== "catalog" && <ImagePicker user={user} kind="cover" label="Section images" images={section.images}
                limit={3} enabled={images} onBusyChange={setUploading} onChange={(value) => editSection(index, { ...section, images: value })} />}
              <div className="device-preview-controls">
                <button type="button" className="merchant-logout" disabled={!index} onClick={() => editPage({ ...page, sections: reorder(page.sections, index, -1) })}>
                  <ArrowUp size={16} /> Move up
                </button>
                <button type="button" className="merchant-logout" disabled={page.sections.length === 1} onClick={() => editPage({ ...page, sections: page.sections.filter((_, position) => position !== index) })}>
                  <Trash2 size={16} /> Remove
                </button>
              </div>
            </div>)}
            {page.sections.length < 8 && <label className="merchant-field">New section type
              <select value={addSection} onChange={(event) => setNextSection(event.target.value as SectionKind)}>
                {sectionChoices.map((kind) => <option key={kind} value={kind}>{sectionKinds[kind]}</option>)}
              </select>
              <button type="button" className="merchant-logout" onClick={() => editPage({ ...page, sections: [...page.sections, newSection(addSection)] })}>
                <Plus size={17} /> Add section
              </button>
            </label>}
          </fieldset>
        </section></>}
        {tab === "design" && <section className="merchant-settings-panel">
          <h2>Website design</h2>
          <fieldset className="website-editor-stack" disabled={frozen}>
            <label className="merchant-field">Personality<select value={draft.design.personality} onChange={(event) => {
              const personality = event.target.value as ShopDesign["personality"]; editDesign({ personality, typography: personalityType[personality] });
            }}>{Object.entries(personalities).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}</select></label>
            <label className="merchant-field">Typography<select value={draft.design.typography} onChange={(event) => editDesign({ typography: event.target.value as ShopDesign["typography"] })}>
              {Object.entries(typePresets).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
            <label className="merchant-field">Hero layout<select value={heroLayout(draft.design)} onChange={(event) => editDesign({ hero: event.target.value as ShopDesign["hero"] })}>
              {Object.entries(heroLayouts).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
            <label className="merchant-field">Product layout<select value={draft.design.layout} onChange={(event) => editDesign({ layout: event.target.value as ShopDesign["layout"] })}>
              {Object.entries(productLayouts).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
            <label className="merchant-field">Brand colour<input type="color" value={draft.colour} onChange={(event) => edit({ ...draft, colour: event.target.value })} /></label>
            <label className="merchant-field">Cover image fit<select value={draft.design.coverFit ?? "cover"}
              onChange={(event) => editDesign({ coverFit: event.target.value as ShopDesign["coverFit"] })}>
              <option value="cover">Fill the space</option><option value="contain">Show the whole image</option>
            </select></label>
            {([["focusX", "Horizontal focal point"], ["focusY", "Vertical focal point"]] as const).map(([key, label]) =>
              <label className="merchant-field" key={key}>{label} · {draft.design[key] ?? 50}%
                <input type="range" min={0} max={100} value={draft.design[key] ?? 50} onChange={(event) => editDesign({ [key]: event.target.valueAsNumber })} />
              </label>)}
            <label><input type="checkbox" checked={draft.design.motion ?? false}
              onChange={(event) => editDesign({ motion: event.target.checked })} /> Subtle transitions</label>
          </fieldset>
        </section>}
        {tab === "magic" && <section className="merchant-settings-panel website-editor-stack">
          <h2>Eazy Magic</h2>
          <label className="merchant-field">Describe the website you want<textarea rows={4} maxLength={1000}
            disabled={frozen || !ai} value={brief} onChange={(event) => setBrief(event.target.value)} /></label>
          <button className="merchant-logout" type="button" disabled={frozen || !ai || !brief.trim() || magic.remaining === 0} onClick={async () => {
            const result = await magic.generate({ action: "website", brief });
            if (result?.action === "website") { setSuggestion(result.site); setPreviewPage("home"); }
          }}><Sparkles size={17} aria-hidden="true" /> {magic.busy ? "Generating…" : "Suggest a website"}</button>
          <MagicStatus available={ai} error={magic.error} remaining={magic.remaining} />
          {suggestion && <div className="device-preview-controls">
            <button className="merchant-button" type="button" onClick={() => { edit(suggestion); setSuggestion(undefined); setSelected("home"); }}>Use suggested draft</button>
            <button className="merchant-logout" type="button" onClick={() => setSuggestion(undefined)}>Discard</button>
          </div>}
        </section>}
        {tab === "pages" && <section className="merchant-settings-panel website-editor-stack">
          <h2>Professional finishing</h2>
          <label className="merchant-field">Requested changes<textarea value={changes} maxLength={600} rows={3}
            onChange={(event) => setChanges(event.target.value)} /></label>
          <a className="merchant-logout" href={finishing} target="_blank" rel="noopener noreferrer"><MessageCircle size={17} /> Review in WhatsApp</a>
        </section>}
      </div>}
      <section className="website-editor-preview" aria-label="Website preview and publishing">
        <div className="merchant-settings-panel website-editor-stack">
          <h2>{suggestion ? "Suggested website preview" : "Website preview"}</h2>
          <div className="device-preview-controls">
            <button className="merchant-button" type="button" disabled={frozen || !dirty} onClick={() => void submit("save")}><Save size={17} /> Save draft</button>
            <button className="merchant-logout" type="button" disabled={frozen || dirty || !state.revision || !state.active || state.held || state.publishedRevision === state.revision}
              onClick={() => void submit("publish")}><Globe2 size={17} /> Publish</button>
            {state.published && <button className="merchant-logout" type="button" disabled={frozen || dirty || state.held}
              onClick={() => { if (window.confirm("Take this website offline?")) void submit("unpublish"); }}>Unpublish</button>}
            <button className="merchant-logout" type="button" disabled={frozen} onClick={() => {
              if (!dirty || window.confirm("Discard unsaved changes and reload your draft?")) setReload((value) => value + 1);
            }}>Reload draft</button>
          </div>
          {state.held ? <p>Contact Customer Care about this website hold.</p>
            : !state.active && <p>Save and preview your draft here. <Link href="/dashboard/billing">Activate in Billing</Link> when you’re ready to go live.</p>}
          {notice && <p role="status">{notice}</p>}
        </div>
        <DevicePreview><WebsiteView site={display} page={displayPage} slug={business.slug}
          shop={shopForStorefront(business)} products={products.status === "ready" ? products.products.map(productForStorefront) : []}
          select={setPreviewPage} /></DevicePreview>
      </section>
    </div>
  </section>;
}
