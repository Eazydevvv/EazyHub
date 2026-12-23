"use client";

import type { User } from "firebase/auth";
import { ArrowRight, Check, Link2, LockKeyhole, Palette } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  businessCategories,
  DEFAULT_BRAND_COLOUR,
  isBrandColour,
  isBusinessCategory,
  normalizeNigerianPhone,
  normalizeShopSlug,
  SHOP_DOMAIN,
  validateShopSlug,
  type Business,
} from "@/lib/business";
import {
  businessErrorMessage,
  createBusiness,
  ShopSlugTakenError,
  updateBusiness,
} from "@/lib/business-store";
import type { ShopImage } from "@/lib/shop-image";
import { isPaidPlan } from "@/lib/plans";
import { industryStyles } from "@/lib/shop-design";
import { Spinner } from "./brand";
import { ImagePicker } from "./image-picker";
import { WritingAssist } from "./eazy-magic";
import { PlanSelection, type PlanOptions } from "./plan-selection";

type Field = "name" | "slug" | "category" | "whatsappNumber" | "description" | "colour";
type FieldErrors = Partial<Record<Field, string>>;

export function BusinessForm({ ownerId, business, media, magicAvailable = false, planOptions, brandingOnly = false }: {
  ownerId: string;
  business?: Business;
  media?: { user: User; enabled: boolean };
  magicAvailable?: boolean;
  planOptions?: PlanOptions;
  brandingOnly?: boolean;
}) {
  const [slugInput, setSlugInput] = useState(business?.slug ?? "");
  const [descriptionDraft, setDescriptionDraft] = useState(business?.description ?? "");
  const [colour, setColour] = useState(business?.brand.colour ?? DEFAULT_BRAND_COLOUR);
  const [colourChosen, setColourChosen] = useState(false);
  const [starterCategory, setStarterCategory] = useState(business?.category ?? "other");
  const [logo, setLogo] = useState<ShopImage[]>(business?.brand.logo ? [business.brand.logo] : []);
  const [cover, setCover] = useState<ShopImage[]>(business?.brand.cover ? [business.brand.cover] : []);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const uploading = uploadingLogo || uploadingCover;
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const slug = normalizeShopSlug(slugInput);

  function errorAttributes(field: Field, hint?: string) {
    return {
      "aria-invalid": errors[field] ? true as const : undefined,
      "aria-describedby": errors[field] ? `${field}-error` : hint,
    };
  }

  function fieldError(field: Field) {
    return errors[field] && <p className="merchant-field-error" id={`${field}-error`} role="alert">{errors[field]}</p>;
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || uploading) return;

    const form = event.currentTarget;
    const values = new FormData(form);
    const plan = values.get("plan");
    const name = brandingOnly && business ? business.name : String(values.get("name") ?? "").trim();
    const description = brandingOnly && business ? business.description : String(values.get("description") ?? "").trim();
    const category = brandingOnly && business ? business.category : String(values.get("category") ?? "");
    const whatsappNumber = normalizeNigerianPhone(brandingOnly && business ? business.whatsappNumber : String(values.get("whatsappNumber") ?? ""));
    const fieldErrors: FieldErrors = {};

    if (name.length < 2 || name.length > 80) fieldErrors.name = "Enter a name between 2 and 80 characters.";
    if (!business) {
      const slugError = validateShopSlug(slug);
      if (slugError) fieldErrors.slug = slugError;
    }
    if (!isBusinessCategory(category)) fieldErrors.category = "Choose your business category.";
    if (!whatsappNumber) fieldErrors.whatsappNumber = "Enter a Nigerian mobile number, such as 0801 234 5678.";
    if (!description || description.length > 500) fieldErrors.description = "Enter a description of up to 500 characters.";
    if (!isBrandColour(colour)) fieldErrors.colour = "Choose a valid brand colour.";

    setErrors(fieldErrors);
    setMessage("");
    setSaved(false);

    const firstInvalid = Object.keys(fieldErrors)[0];
    if (firstInvalid || !isBusinessCategory(category) || !whatsappNumber) {
      if (firstInvalid) {
        const field = form.elements.namedItem(firstInvalid);
        if (field instanceof HTMLElement) field.focus();
      }
      return;
    }

    setSaving(true);
    const settings = {
      name, category, whatsappNumber, description,
      brand: { colour, ...(logo[0] && { logo: logo[0] }), ...(cover[0] && { cover: cover[0] }) },
    };

    try {
      if (!business) {
        await createBusiness(ownerId, slug, settings, isPaidPlan(plan) ? plan : "eazy-order");
        return;
      }

      await updateBusiness(ownerId, brandingOnly ? { brand: settings.brand } : { name, category, whatsappNumber, description });
      setSaved(true);
    } catch (error) {
      if (error instanceof ShopSlugTakenError) {
        setErrors({ slug: "This shop address is already taken. Try another." });
        const slugField = form.elements.namedItem("slug");
        if (slugField instanceof HTMLElement) slugField.focus();
      } else {
        setMessage(businessErrorMessage(error));
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="merchant-form business-form" noValidate onSubmit={save}
      onChange={() => { if (saved) setSaved(false); }}>
      {planOptions && !business && <PlanSelection {...planOptions} />}
      {!brandingOnly && <>
      <div className="merchant-field">
        <label htmlFor="business-name">Business name</label>
        <input id="business-name" name="name" defaultValue={business?.name} placeholder="e.g. Ada’s Studio"
          autoComplete="organization" minLength={2} maxLength={80} required {...errorAttributes("name")} />
        {fieldError("name")}
      </div>

      {business ? (
        <div className="merchant-field">
          <label htmlFor="permanent-shop-address">Permanent shop address</label>
          <div className="business-input-icon">
            <LockKeyhole aria-hidden="true" size={17} />
            <input id="permanent-shop-address" readOnly value={`${SHOP_DOMAIN}/${business.slug}`} />
          </div>
        </div>
      ) : (
        <div className="merchant-field">
          <label htmlFor="business-slug">Shop address</label>
          <div className="business-slug-input">
            <span aria-hidden="true">{SHOP_DOMAIN}/</span>
            <input id="business-slug" name="slug" value={slugInput}
              placeholder="adas-studio" autoComplete="off" autoCapitalize="none" spellCheck={false}
              maxLength={40} required {...errorAttributes("slug", "slug-hint")}
              onChange={(event) => setSlugInput(event.target.value)}
              onBlur={() => setSlugInput(slug)} />
          </div>
          <p className="merchant-field-hint" id="slug-hint">Choose carefully. This address is permanent.</p>
          {fieldError("slug")}
        </div>
      )}

      <div className="merchant-field">
        <label htmlFor="business-category">Business category</label>
        <select id="business-category" name="category" defaultValue={business?.category ?? ""} required
          onChange={(event) => {
            const value = event.target.value;
            if (!business && isBusinessCategory(value)) {
              setStarterCategory(value);
              if (!colourChosen) setColour(industryStyles[value].design.colour);
            }
          }} {...errorAttributes("category")}>
          <option value="" disabled>Choose a category</option>
          {Object.entries(businessCategories).map(([value, label]) => (
            <option value={value} key={value}>{label}</option>
          ))}
        </select>
        {fieldError("category")}
      </div>

      <div className="merchant-field">
        <label htmlFor="business-whatsapp">Nigerian WhatsApp number</label>
        <input id="business-whatsapp" name="whatsappNumber" type="tel" inputMode="tel" autoComplete="tel"
          defaultValue={business?.whatsappNumber} placeholder="0801 234 5678" maxLength={32} required
          {...errorAttributes("whatsappNumber", "whatsapp-hint")} />
        <p className="merchant-field-hint" id="whatsapp-hint">Use the number where you want to receive orders.</p>
        {fieldError("whatsappNumber")}
      </div>

      <div className="merchant-field business-form-wide">
        <label htmlFor="business-description">Business description</label>
        <textarea id="business-description" name="description" rows={3} maxLength={500}
          value={descriptionDraft} onChange={(event) => setDescriptionDraft(event.target.value)} placeholder="Tell customers what you sell." required
          {...errorAttributes("description")} />
        {fieldError("description")}
        {business && media && <WritingAssist available={magicAvailable} user={media.user} target="business" value={descriptionDraft}
          apply={(value) => { setDescriptionDraft(value); setSaved(false); }} />}
      </div>
      </>}

      {(brandingOnly || !business) && <div className="merchant-field business-form-wide">
        <label htmlFor="business-colour">Brand colour</label>
        <div className="business-colour-choice">
          <input id="business-colour" name="colour" type="color" value={colour}
            onChange={(event) => { setColour(event.target.value); setColourChosen(true); }} {...errorAttributes("colour")} />
          <output htmlFor="business-colour"><Palette aria-hidden="true" size={16} /> {colour.toUpperCase()}</output>
        </div>
        {!business && <p className="merchant-field-hint">Your starting design: <strong>{industryStyles[starterCategory].name}</strong>. Change the colour or customize the full look in Design Studio later.</p>}
        {fieldError("colour")}
      </div>}

      {media && brandingOnly && (
        <>
          <ImagePicker user={media.user} kind="logo" label="Shop logo" images={logo} limit={1} enabled={media.enabled}
            onChange={(images) => { setLogo(images); setSaved(false); }} onBusyChange={setUploadingLogo} />
          <ImagePicker user={media.user} kind="cover" label="Cover image" images={cover} limit={1} enabled={media.enabled}
            onChange={(images) => { setCover(images); setSaved(false); }} onBusyChange={setUploadingCover} />
        </>
      )}

      {!business && (
        <div className="business-link-preview business-form-wide">
          <span className="business-feature-icon"><Link2 aria-hidden="true" size={19} /></span>
          <div>
            <p>Your future shop link</p>
            <output htmlFor="business-slug">{SHOP_DOMAIN}/{slug || "your-shop"}</output>
          </div>
        </div>
      )}

      <div className="business-form-actions business-form-wide">
        {message && <p className="merchant-notice merchant-notice--error" role="alert">{message}</p>}
        {saved && (
          <p className="merchant-notice merchant-inline-icon" role="status"><Check aria-hidden="true" size={18} /> Business settings saved.</p>
        )}
        <button type="submit" className="merchant-button" disabled={saving || uploading}>
          {saving ? <Spinner /> : business ? <Check aria-hidden="true" size={18} /> : <ArrowRight aria-hidden="true" size={18} />}
          {saving ? "Saving…" : business ? "Save changes" : "Create draft shop"}
        </button>
      </div>
    </form>
  );
}
