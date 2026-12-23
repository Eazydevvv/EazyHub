"use client";

import { ArrowLeft } from "lucide-react";
import type { User } from "firebase/auth";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Storefront } from "@/app/_storefront/storefront";
import { WebsiteView } from "@/app/_storefront/website-view";
import type { Business } from "@/lib/business";
import { watchBusiness } from "@/lib/business-store";
import { productForStorefront, shopForStorefront } from "@/lib/storefront";
import type { Website } from "@/lib/website";
import { RetryNotice, Spinner } from "../../../_components/brand";
import { useProducts } from "../../../_components/use-products";
import { useProductCapacity } from "../../../_components/use-product-capacity";
import { withinProductCapacity } from "@/lib/product-capacity";
import { FounderAccess, FounderHeader } from "../../founder-access";

function Preview({ ownerId, user }: { ownerId: string; user: User }) {
  const products = useProducts(ownerId);
  const capacity = useProductCapacity(ownerId);
  const [business, setBusiness] = useState<Business | null>();
  const [failed, setFailed] = useState(false);
  const [site, setSite] = useState<Website | null>();
  const [page, setPage] = useState("home");
  const [siteError, setSiteError] = useState(false);

  useEffect(() => {
    let active = true;
    let stop: (() => void) | undefined;
    function fail() { if (active) setFailed(true); }

    watchBusiness(ownerId, (shop) => { if (active) setBusiness(shop); }, fail).then((unsubscribe) => {
      if (active) stop = unsubscribe;
      else unsubscribe();
    }).catch(fail);

    return () => { active = false; stop?.(); };
  }, [ownerId]);

  const isPlus = business?.plan === "eazy-plus";
  useEffect(() => {
    if (!isPlus) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`/api/admin/website?owner=${encodeURIComponent(ownerId)}`, {
          headers: { Authorization: `Bearer ${await user.getIdToken()}` }, signal: controller.signal,
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted) setSite(data.draft as Website | null);
      } catch { if (!controller.signal.aborted) setSiteError(true); }
    }
    void load();
    return () => controller.abort();
  }, [isPlus, ownerId, user]);

  return (
    <>
      <FounderHeader />
      <main className="merchant-dashboard founder-main">
        <header className="merchant-page-heading">
          <div>
            <h1>Shop preview</h1>
            <p className="merchant-description">Founder review • Checkout is disabled in this preview.</p>
          </div>
          <Link href="/admin" className="merchant-logout"><ArrowLeft size={18} aria-hidden="true" /> Businesses</Link>
        </header>
        {business === null ? <p className="merchant-notice">This business is unavailable.</p>
          : failed || siteError || products.status === "error" ? <RetryNotice message="Couldn’t load this shop preview." />
            : !business || products.status === "loading" || (isPlus && site === undefined) ? <p role="status" className="merchant-inline-icon"><Spinner /> Loading the shop…</p>
              : <div className="merchant-preview-frame">
                {isPlus && site ? <WebsiteView site={site} page={page} slug={business.slug} select={setPage}
                  shop={shopForStorefront(business)} products={products.products.filter(product => withinProductCapacity(product.id, capacity.limit)).map(productForStorefront)} />
                  : <Storefront shop={shopForStorefront(business)} products={products.products.filter(product => withinProductCapacity(product.id, capacity.limit)).map(productForStorefront)} preview />}
              </div>}
      </main>
    </>
  );
}

export function FounderPreview() {
  const { ownerId } = useParams<{ ownerId: string }>();
  return (
    <FounderAccess>
      {(user) => /^[a-zA-Z0-9_-]{1,128}$/.test(ownerId)
        ? <Preview key={ownerId} ownerId={ownerId} user={user} />
        : <main className="merchant-gate"><p>Invalid shop reference.</p></main>}
    </FounderAccess>
  );
}
