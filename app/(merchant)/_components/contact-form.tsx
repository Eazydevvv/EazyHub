"use client";

import { Check, Globe2, MapPin, Save } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type { Business } from "@/lib/business";
import { businessErrorMessage } from "@/lib/business-store";
import {
  nigerianStates, normalizeSocialLink, socialKeys, socialPlatforms, type PrivateBusinessLocation, type SocialLinks,
  type SocialPlatform,
} from "@/lib/contact";
import { loadBusinessLocation, saveBusinessContact } from "@/lib/contact-store";
import { RetryNotice, Spinner } from "./brand";

function ContactFields({ business, location }: { business: Business; location: PrivateBusinessLocation }) {
  const [showAddress, setShowAddress] = useState(location.showAddress);
  const [errors, setErrors] = useState<Partial<Record<SocialPlatform, string>>>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const form = event.currentTarget;
    const values = new FormData(form);
    const field = (name: string) => String(values.get(name) ?? "").trim();
    const socials: SocialLinks = {};
    const invalid: typeof errors = {};
    for (const platform of socialKeys) {
      const value = field(platform);
      if (!value) continue;
      const normalized = normalizeSocialLink(platform, value);
      if (normalized) socials[platform] = normalized;
      else invalid[platform] = platform === "website"
        ? "Enter a public website address." : `Enter a valid ${socialPlatforms[platform]} username or profile URL.`;
    }

    setErrors(invalid);
    setError("");
    setSaved(false);
    const firstInvalid = socialKeys.find((platform) => invalid[platform]);
    if (firstInvalid) {
      (form.elements.namedItem(firstInvalid) as HTMLInputElement | null)?.focus();
      return;
    }

    setSaving(true);
    try {
      await saveBusinessContact(business.ownerId, {
        address: field("address"), city: field("city"), state: field("state"), showAddress,
      }, socials);
      setSaved(true);
    } catch (problem) {
      setError(businessErrorMessage(problem));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="merchant-form business-form" noValidate onSubmit={save} onChange={() => setSaved(false)}>
      <h2 className="business-form-wide"><MapPin aria-hidden="true" size={21} /> Business location</h2>
      <div className="merchant-field business-form-wide">
        <label htmlFor="contact-address">Street address (optional)</label>
        <input id="contact-address" name="address" defaultValue={location.address} maxLength={160} autoComplete="street-address" />
      </div>
      <div className="merchant-field">
        <label htmlFor="contact-city">City (optional)</label>
        <input id="contact-city" name="city" defaultValue={location.city} maxLength={80} autoComplete="address-level2" />
      </div>
      <div className="merchant-field">
        <label htmlFor="contact-state">State (optional)</label>
        <select id="contact-state" name="state" defaultValue={location.state} autoComplete="address-level1">
          <option value="">Select state</option>
          {nigerianStates.map((state) => <option key={state}>{state}</option>)}
        </select>
      </div>
      <label className="merchant-contact-toggle business-form-wide">
        <input type="checkbox" checked={showAddress} onChange={(event) => setShowAddress(event.target.checked)} />
        <span>Show this address on my shop <small>Leave this off to keep your location private.</small></span>
      </label>

      <h2 className="business-form-wide"><Globe2 aria-hidden="true" size={21} /> Social links</h2>
      {socialKeys.map((platform) => (
        <div className="merchant-field" key={platform}>
          <label htmlFor={`contact-${platform}`}>{socialPlatforms[platform]} (optional)</label>
          <input id={`contact-${platform}`} name={platform} autoCapitalize="none" spellCheck={false}
            inputMode={platform === "website" ? "url" : "text"} maxLength={500}
            defaultValue={business.contact?.socials?.[platform]}
            placeholder={platform === "website" ? "https://example.com" : "@username or profile URL"}
            aria-invalid={Boolean(errors[platform])}
            aria-describedby={errors[platform] ? `contact-${platform}-error` : undefined} />
          {errors[platform] && <p className="merchant-field-error" id={`contact-${platform}-error`} role="alert">{errors[platform]}</p>}
        </div>
      ))}
      <div className="business-form-actions business-form-wide">
        {error && <p className="merchant-notice merchant-notice--error" role="alert">{error}</p>}
        {saved && <p className="merchant-notice merchant-inline-icon" role="status"><Check size={18} aria-hidden="true" /> Contact details saved.</p>}
        <button className="merchant-button" disabled={saving} type="submit">
          {saving ? <Spinner /> : <Save size={18} aria-hidden="true" />} {saving ? "Saving…" : "Save contact details"}
        </button>
      </div>
    </form>
  );
}

export function ContactForm({ business }: { business: Business }) {
  const [location, setLocation] = useState<PrivateBusinessLocation>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    loadBusinessLocation(business.ownerId).then(
      (value) => { if (active) setLocation(value); },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, [business.ownerId]);

  if (failed) return <RetryNotice message="Couldn’t load your contact details. Check that the latest Firestore rules are published." />;
  if (!location) return <p className="merchant-inline-icon" role="status"><Spinner /> Loading contact details…</p>;
  return <ContactFields business={business} location={location} />;
}
