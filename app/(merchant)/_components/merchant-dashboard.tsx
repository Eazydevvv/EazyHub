"use client";

import type { User } from "firebase/auth";
import { ArrowRight, Globe2, Package } from "lucide-react";
import Link from "next/link";
import { businessCategories, type Business } from "@/lib/business";
import { Spinner } from "./brand";
import { useProducts } from "./use-products";
import { Workspace } from "./workspace";
import { WebsiteActivation } from "./website-activation";

function BusinessDashboard({ user, business }: { user: User; business: Business }) {
  const catalog = useProducts(user.uid);
  const firstName = user.displayName?.trim().split(/\s+/)[0];

  return (
    <main className="merchant-dashboard" id="overview">
      <header className="merchant-dashboard-intro">
        <p className="merchant-eyebrow">{businessCategories[business.category]}</p>
        <h1>{firstName ? `Welcome back, ${firstName}` : "Welcome back"}</h1>
        <p className="merchant-description">Manage <strong>{business.name}</strong> from here.</p>
      </header>

      <dl className="merchant-stats" aria-label="Shop overview">
        <div>
          <dt><Package aria-hidden="true" size={18} /> Total products</dt>
          <dd aria-live="polite">
            {catalog.status === "ready" ? catalog.products.length : catalog.status === "loading"
              ? <span className="merchant-inline-icon business-count-note"><Spinner /> Loading…</span>
              : <span className="business-count-note">Unavailable</span>}
          </dd>
        </div>
      </dl>

      <WebsiteActivation user={user} business={business} />

      <section className="merchant-setup" aria-labelledby="products-title">
        <span className="business-feature-icon"><Package aria-hidden="true" size={22} /></span>
        <div>
          <h2 id="products-title">{catalog.status === "ready" && catalog.products.length === 0 ? "Add your first product" : "Manage your collection"}</h2>
          <p>Set prices, update stock availability and add product photos.</p>
        </div>
        <Link href="/dashboard/products" className="merchant-logout">Products <ArrowRight aria-hidden="true" size={18} /></Link>
      </section>

      <div className="merchant-dialog-actions">
        <Link href="/dashboard/website" className="merchant-logout"><Globe2 aria-hidden="true" size={18} /> My Website</Link>
      </div>
    </main>
  );
}

export function MerchantDashboard() {
  return <Workspace>{(user, business) => <BusinessDashboard user={user} business={business} />}</Workspace>;
}
