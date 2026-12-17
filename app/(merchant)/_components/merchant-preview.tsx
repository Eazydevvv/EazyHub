"use client";

import { Paintbrush } from "lucide-react";
import Link from "next/link";
import { Storefront } from "@/app/_storefront/storefront";
import { productForStorefront, shopForStorefront } from "@/lib/storefront";
import type { Business } from "@/lib/business";
import { productErrorMessage } from "@/lib/product-store";
import { RetryNotice, Spinner } from "./brand";
import { useProducts } from "./use-products";
import { DevicePreview } from "./device-preview";

export function ShopPreview({ ownerId, business }: { ownerId: string; business: Business }) {
  const catalog = useProducts(ownerId);

  return (
    <section className="website-panel-stack">
      <header className="merchant-dashboard-intro merchant-page-heading">
        <div>
          <h2>Website preview</h2>
          <p className="merchant-description">Private to you. Saved changes appear here automatically.</p>
        </div>
        <Link href="/dashboard/website?tab=branding" className="merchant-logout">
          <Paintbrush size={18} aria-hidden="true" /> Edit branding
        </Link>
      </header>
      {catalog.status === "loading" && <p className="merchant-inline-icon" role="status"><Spinner /> Loading preview…</p>}
      {catalog.status === "error" && <RetryNotice message={productErrorMessage(catalog.error, "Couldn’t load your shop preview.")} />}
      {catalog.status === "ready" && (
        <DevicePreview>
          <Storefront shop={shopForStorefront(business)} products={catalog.products.map(productForStorefront)} preview />
        </DevicePreview>
      )}
    </section>
  );
}

