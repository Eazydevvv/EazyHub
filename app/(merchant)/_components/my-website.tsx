"use client";

import type { User } from "firebase/auth";
import { Eye, Globe2, Images, LayoutTemplate, Paintbrush, Store } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { Business } from "@/lib/business";
import { CustomerCare } from "@/app/_components/customer-care";
import { Workspace } from "./workspace";
import { DesignEditor } from "./merchant-design";
import { ShopPreview } from "./merchant-preview";
import { WebsiteSettings } from "./merchant-settings";
import { WebsiteEditor } from "./merchant-website";
import { WebsiteActivation, useWebsiteAddress } from "./website-activation";

const tabs = [
  { id: "business", label: "Business", icon: Store },
  { id: "branding", label: "Branding", icon: Images },
  { id: "design", label: "Design Studio", icon: Paintbrush },
  { id: "pages", label: "Pages", icon: LayoutTemplate },
  { id: "preview", label: "Preview", icon: Eye },
] as const;

function WebsiteWorkspace({ user, business, images, ai }: { user: User; business: Business; images: boolean; ai: boolean }) {
  const requested = useSearchParams().get("tab");
  const query = requested === "magic" ? "design" : requested;
  const address = useWebsiteAddress(business.slug);
  const plus = business.plan === "eazy-plus";
  const available = tabs.filter(({ id }) => id !== "pages" || plus);
  const active = available.find(({ id }) => id === query)?.id ?? (plus ? "pages" : "business");
  return <main className={`merchant-dashboard my-website${!plus && active === "design" ? " studio-workspace" : ""}`}>
    <header className="merchant-dashboard-intro"><h1>My Website</h1><p className="merchant-description">{business.name}</p></header>
    <WebsiteActivation user={user} business={business} />
    <nav aria-label="My Website sections" className="website-tabs" style={{display:"flex", flexWrap:"wrap", gap:"0.5rem"}}>
      {available.map(({ id, label, icon: Icon }) => <Link key={id} href={`/dashboard/website?tab=${id}`} aria-current={id === active ? "page" : undefined} scroll={false}>
        <Icon size={17} aria-hidden="true" /> {label}
      </Link>)}
    </nav>
    {active === "business" || active === "branding" ? <WebsiteSettings user={user} business={business} uploadsEnabled={images} magicAvailable={ai} brandingOnly={active === "branding"} />
      : plus ? <WebsiteEditor user={user} business={business} images={images} ai={ai} tab={active} />
        : active === "preview" ? <ShopPreview ownerId={user.uid} business={business} />
          : <DesignEditor images={images} business={business} user={user} />}
    {active === "business" && (
      <section className="merchant-settings-panel" style={{display:"grid", gap:"0.85rem"}}>
        <h2><Globe2 size={19} aria-hidden="true" /> Website address</h2>
        <p style={{overflowWrap:"anywhere"}}>{address} is included with your website.</p>
        <p>Want your own domain? Ask us to connect one you own or help you buy one. We’ll confirm any extra costs on WhatsApp.</p>
        <CustomerCare context={`requesting a personal domain for ${business.name}`} shop={address} label="Request my own domain" />
      </section>
    )}
  </main>;
}

export function MyWebsite({ images, ai }: { images: boolean; ai: boolean }) {
  return <Workspace>{(user, business) => <WebsiteWorkspace key={user.uid} user={user} business={business} images={images} ai={ai} />}</Workspace>;
}
