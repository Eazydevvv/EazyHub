"use client";

import type { User } from "firebase/auth";
import { ArrowUpRight, Check, Copy, Globe2, LockKeyhole, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Business } from "@/lib/business";
import { formatPlanPrice, isPaidPlan, type PaidPlan, type PaymentKind } from "@/lib/plans";
import { CustomerCare } from "@/app/_components/customer-care";

export type ActivationStatus = {
  held: boolean; live: boolean; ready: boolean;
  active: { start: number; end: number } | null;
};

type Summary = ActivationStatus & {
  plan: Business["plan"];
  prices: Record<PaidPlan, number>;
  checkoutTypes: Record<PaidPlan, PaymentKind>;
  renewalPrices: Record<PaidPlan, number>;
  launch?: { remaining: number; available: number } | null;
};

function useActivation(user: User, shopStatus: Business["status"]) {
  const [state, setState] = useState<Summary | null | undefined>();
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/billing?summary=1", {
          headers: { Authorization: `Bearer ${await user.getIdToken()}` }, signal: controller.signal,
        });
        if (!response.ok) throw new Error();
        const data = await response.json() as Summary;
        if (!controller.signal.aborted) setState(data);
      } catch {
        if (!controller.signal.aborted) setState(null);
      }
    }
    void load();
    window.addEventListener("focus", load);
    return () => { controller.abort(); window.removeEventListener("focus", load); };
  }, [user, shopStatus]);
  return state;
}

// Use the current application origin: localhost in development, the actual hosted
// address after deployment. The relative server snapshot avoids a hydration mismatch.
const subscribeToOrigin = () => () => {};
const browserOrigin = () => window.location.origin;
const serverOrigin = () => "";

export function useWebsiteAddress(slug: string) {
  const origin = useSyncExternalStore(subscribeToOrigin, browserOrigin, serverOrigin);
  return `${origin}/${encodeURIComponent(slug)}`;
}

export function WebsiteActivationLinks({ business }: { business: Business }) {
  const address = useWebsiteAddress(business.slug);
  const [message, setMessage] = useState("");
  async function copy() {
    const actualAddress = new URL(address, window.location.origin).href;
    try { await navigator.clipboard.writeText(actualAddress); setMessage("Website link copied."); }
    catch { setMessage(`Copy this link: ${actualAddress}`); }
  }
  return <>
    <div className="merchant-action-row">
      <a className="merchant-button" href={address} target="_blank" rel="noopener noreferrer"><ArrowUpRight size={17} aria-hidden="true" /> Visit website</a>
      <button className="merchant-logout" type="button" onClick={() => void copy()}><Copy size={17} aria-hidden="true" /> Copy website link</button>
      <a className="merchant-logout" href={`https://wa.me/?text=${encodeURIComponent(`Visit ${business.name}: ${address}`)}`}
        target="_blank" rel="noopener noreferrer"><MessageCircle size={17} aria-hidden="true" /> Share on WhatsApp</a>
    </div>
    {message && <p className="merchant-notice" role="status">{message}</p>}
  </>;
}

export function WebsiteActivation({ user, business }: { user: User; business: Business }) {
  const data = useActivation(user, business.status);
  const address = useWebsiteAddress(business.slug);
  if (data === undefined) return <div className="merchant-skeleton activation-skeleton" role="status" aria-label="Loading website status" />;
  const plan = data && isPaidPlan(data.plan) ? data.plan : null;
  const renewal = !!(plan && data?.checkoutTypes?.[plan] === "renewal");
  const blocked = data?.launch?.available === 0 && !renewal;
  const price = plan && data?.prices?.[plan] ? formatPlanPrice(data.prices[plan]) : "";
  const title = !data ? "Website activation" : data.held ? "Your website is on hold"
    : data.live ? "Your website is live" : data.active ? "Your website is private"
    : blocked ? "Launch availability" : renewal ? "Renew your website" : "Activate your website";
  return <section className="merchant-settings-panel activation-card">
    <div className="merchant-inline-icon"><span className="business-feature-icon">
      {data?.live ? <Check size={21} aria-hidden="true" /> : <Globe2 size={21} aria-hidden="true" />}
    </span><h2>{title}</h2></div>
    <p className="merchant-inline-icon activation-address">{!data?.live && <LockKeyhole size={16} aria-hidden="true" />}{address}</p>
    {!data ? <><p>Couldn’t load your subscription status.</p><Link href="/dashboard/billing">Check billing</Link></>
      : data.held ? <CustomerCare context="checking the hold on my website" shop={address} />
      : <>
        {data.live && <WebsiteActivationLinks business={business} />}
        {data.active && !data.live && (business.plan === "eazy-plus"
          ? <Link href="/dashboard/website?tab=pages" className="merchant-button">Open website editor</Link>
          : <CustomerCare context="activating my paid storefront" shop={address} />)}
        {blocked ? <p>{data.launch?.remaining === 0 ? "The launch offer is closed." : "The remaining spots are in checkout. Check again shortly."}</p>
          : plan && data.renewalPrices?.[plan] ? (
            <p>{renewal ? "" : "Your setup includes the first 12 months. "}Hosting renewal is {formatPlanPrice(data.renewalPrices[plan])} per year.</p>
          ) : null}
        <div className="merchant-action-row">
          <Link href="/dashboard/billing" className={data.live ? "merchant-logout" : "merchant-button"}>
            {data.ready && !blocked && price && (!data.active || renewal)
              ? `${renewal ? "Renew website" : "Pay & activate"} · ${price}` : "View billing"}
          </Link>
        </div>
      </>}
  </section>;
}
