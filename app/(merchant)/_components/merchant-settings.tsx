"use client";

import type { User } from "firebase/auth";
import type { Business } from "@/lib/business";
import { ContactForm } from "./contact-form";
import { BusinessForm } from "./business-form";

export function WebsiteSettings({ user, business, uploadsEnabled, magicAvailable, brandingOnly }: {
  user: User; business: Business; uploadsEnabled: boolean; magicAvailable: boolean; brandingOnly: boolean;
}) {
  return (
        <div className="website-panel-stack">
          <header className="merchant-dashboard-intro merchant-page-heading">
            <div>
              <h2>{brandingOnly ? "Branding" : "Business information"}</h2>
              <p className="merchant-description">{brandingOnly ? "Set your brand colour and upload your logo and cover photo." : "Edit the business details customers see on your website."}</p>
            </div>
          </header>
          <section className="merchant-settings-panel" aria-label="Business details and branding">
            <BusinessForm key={String(brandingOnly)} ownerId={user.uid} business={business} media={{ user, enabled: uploadsEnabled }}
              magicAvailable={magicAvailable} brandingOnly={brandingOnly} />
          </section>
          {!brandingOnly && <section className="merchant-settings-panel" aria-label="Business location and social links">
            <ContactForm key={business.ownerId} business={business} />
          </section>}
        </div>
  );
}
