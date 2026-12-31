"use client";
import {PolicyLinks} from "@/app/_policies/links";

import type { User } from "firebase/auth";
import { Check, CreditCard, Download, LockKeyhole, ReceiptText, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import type { Business } from "@/lib/business";
import { formatPlanPrice, isPaidPlan, planNames, type PaidPlan, type PaymentKind, type ChristmasOffer } from "@/lib/plans";
import { capacityTiers, MAX_PRODUCTS, type CapacityTier, type ProductCapacity } from "@/lib/product-capacity";
import { Spinner } from "./brand";
import { Workspace } from "./workspace";
import { CustomerCare } from "@/app/_components/customer-care";
import { WebsiteActivationLinks, useWebsiteAddress, type ActivationStatus } from "./website-activation";

type Payment = {
  reference: string;
  amountKobo?: number;
  start: number;
  end: number;
  paid: number;
  mode?: "test" | "live";
  kind?: PaymentKind;
  capacity?: number;
  additive?: boolean;
};

type Billing = ActivationStatus & {
  launch?: ChristmasOffer | null;
  expired: boolean;
  paidThrough?: number;
  prices: Record<PaidPlan, number>;
  setupPrices: Record<PaidPlan, number>;
  renewalPrices: Record<PaidPlan, number>;
  checkoutTypes: Record<PaidPlan, PaymentKind>;
  mode: "test" | "live";
  plan: Business["plan"];
  payments: Payment[];
  capacity: ProductCapacity;
  capacityPrices: Record<CapacityTier, number>;
};

const date = (value: number) =>
  new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeZone: "Africa/Lagos",
  }).format(value);

function receipt(name: string, payment: Payment) {
  const content = [
    payment.capacity ? "EazyHub product capacity receipt" : "EazyHub subscription receipt",
    name,
    `Reference: ${payment.reference}`,
    `Confirmed: ${date(payment.paid)}`,
    `${payment.capacity ? "Product allowance" : "Subscription"}: ${date(payment.start)} to ${date(payment.end)}`,
    payment.capacity ? `${payment.additive ? "Added" : "Previous plan limit"}: ${payment.capacity} products` : "",
    payment.kind === "setup" ? "Payment type: Website setup" : payment.kind === "renewal" ? "Payment type: Annual renewal" : "",
    payment.amountKobo === undefined ? "Payment confirmed manually" : `Amount: ${formatPlanPrice(payment.amountKobo)}`,
    payment.mode === "test" ? "Paystack test transaction" : "",
  ].filter(Boolean).join("\n");
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "eazyhub-receipt.txt";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function BillingPanel({ user, business }: { user: User; business: Business }) {
  const [data, setData] = useState<Billing>();
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [verified, setVerified] = useState(false);
  const [pack, setPack] = useState<CapacityTier>(10);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const signal=controller.signal;
        let token=await user.getIdToken();
        async function send(body?:string) {
          const run=()=>fetch("/api/billing", {
            method:body?"POST":"GET",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
            signal, cache:"no-store",body,
          });
          let response=await run();
          if(response.status===401 && !signal.aborted){
            token=await user.getIdToken(true);
            response=await run();
          }
          return response;
        }
        const reference=new URLSearchParams(window.location.search).get("reference");
        if(reference && /^eazy-[a-f0-9]{32}$/.test(reference)){
          const result=await send(JSON.stringify({action:"verify",reference})).then(r=>r.json()).catch(()=>null);
          if(signal.aborted)return;
          setVerified(result?.status==="paid");
          setMessage(result?.status==="paid"?"Payment verified.":result?.status==="review"?
            "Payment received and awaiting review. Contact Customer Care with reference "+reference+" before paying again.":
            "Payment is awaiting verification. Refresh Billing before trying another payment.");
        }
        const response=await send();
        if(signal.aborted)return;
        if(!response.ok){
          setVerified(false);setData(undefined);
          setMessage(response.status===401?"Your session could not be verified. Sign in again.":response.status===403?
            "Finish setting up your shop to see Billing.":"Billing is temporarily unavailable (HTTP "+response.status+"). Refresh shortly. If you just paid, do not pay again.");
          return;
        }
        const result=await response.json() as Billing;
        if(!signal.aborted)setData(result);
      } catch {
        if (!controller.signal.aborted) {
          setVerified(false);setData(undefined);
          setMessage("Could not connect to Billing. Refresh shortly. If you just paid, do not pay again.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [user, refresh]);

  async function checkout(plan: PaidPlan, capacity?: CapacityTier) {
    setVerified(false);
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/billing", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${await user.getIdToken()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(capacity ? { action: "initialize-capacity", capacity, displayedAmount: data?.capacityPrices[capacity] } : { action: "initialize", plan, displayedAmount: data?.prices[plan] }),
      });
      const result = await response.json();
      if (!response.ok) {
        setMessage(result.message ?? "Couldn’t start checkout.");
        return;
      }
      window.location.assign(result.url);
    } catch {
      setMessage("Couldn’t connect to checkout. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const plan = data && isPaidPlan(data.plan) ? data.plan : null;
  const isRenewal = Boolean(data && plan && data.checkoutTypes[plan] === "renewal");
  const due = data?.paidThrough ?? data?.active?.end;
  const locked = Boolean(data?.active || (due && !data?.expired));
  const renewalDate = locked && due ? date(due) : null;
  const sizes = capacityTiers.filter(size => size + (data?.capacity.limit ?? 10) <= MAX_PRODUCTS);
  const chosen = sizes.includes(pack) ? pack : 10;
  useEffect(() => {
    if (!locked || !due) return;
    const timeout = setTimeout(() => setRefresh(n => n + 1),
      Math.min(2147483647, due > Date.now() ? due - Date.now() + 250 : 60000));
    return () => clearTimeout(timeout);
  }, [due, locked, refresh]);
  const shop = useWebsiteAddress(business.slug);

  return (
    <main className="merchant-dashboard billing-page">
      <header className="merchant-dashboard-intro merchant-page-heading">
        <div>
          <h1>Billing</h1>
          <p className="merchant-description">Activate your website, renew your hosting, and find your receipts.</p>
        </div>
        <CustomerCare context="billing and website activation" shop={shop} label="Need billing help?" />
      </header>
      <PolicyLinks />
      {loading && <div className="merchant-skeleton activation-skeleton" role="status" aria-label="Loading billing" />}
      {message && (
        <p className={`merchant-notice${verified ? " merchant-success" : ""}`} role="status">
          {verified && <Check size={18} aria-hidden="true" />} {message}
        </p>
      )}

      {data && (
        <div className="billing-grid">
          <section className="merchant-settings-panel billing-card">
            <span className="business-feature-icon"><CreditCard size={21} aria-hidden="true" /></span>
            <h2>{planNames[data.plan]}</h2>

            {plan && (
              <>
                {data.launch?.active && !isRenewal && <p className="merchant-notice">New Year offer · Save {formatPlanPrice(data.launch.regularPrice - data.launch.price)} on setup.</p>}
                <p className="plan-price">
                  {data.launch?.active && !isRenewal && <del style={{ fontSize: ".75em", marginInlineEnd: ".5rem", opacity: .7 }}>{formatPlanPrice(data.launch.regularPrice)}</del>}
                  {formatPlanPrice(data.prices[plan])}{" "}
                  <small>{isRenewal ? "/ renewal year" : "setup"}</small>
                </p>
                <p className="merchant-description">
                  {isRenewal
                    ? "Renew hosting and keep your website active for another 12 months."
                    : "One-time website setup, including your first 12 months of hosting."}
                </p>
                <dl>
                  <div><dt>Current setup price</dt><dd>{formatPlanPrice(data.setupPrices[plan])}</dd></div>
                  <div><dt>Annual hosting renewal</dt><dd>{formatPlanPrice(data.renewalPrices[plan])}</dd></div>
                </dl>
                <p className="merchant-field-hint">
                  Renewals are paid manually. Custom domain registration and connection fees are separate.
                </p>
              </>
            )}

            <dl>
              <div><dt>Subscription</dt><dd>{data.active ? "Active" : data.expired ? "Expired" : "Awaiting payment"}</dd></div>
              <div>
                <dt>Renewal date</dt>
                <dd>{renewalDate ?? (data.paidThrough && data.expired ? `Expired ${date(data.paidThrough)}` : "Available after activation")}</dd>
              </div>
            </dl>

            {plan === "eazy-order" && (
              <CustomerCare context="requesting a personal domain for my Eazy Order website" shop={shop} label="Request my own domain" />
            )}
            {locked && due && !data.held ? (
              <button type="button" className="merchant-button" disabled>
                <LockKeyhole size={17} aria-hidden="true" /> Renewal opens {new Intl.DateTimeFormat("en-NG",
                  {dateStyle:"medium", timeStyle:"short", timeZone:"Africa/Lagos"}).format(due)} WAT
              </button>
            ) : data.launch?.active && data.launch.available === 0 && !data.held ? (
              <p className="merchant-notice">The remaining New Year spots are in checkout. Refresh Billing in a few minutes.</p>
            ) : data.ready && plan && !data.held ? (
              <div className="merchant-action-row">
                <button type="button" disabled={busy || loading} className="merchant-button" onClick={() => void checkout(plan)}>
                  {busy ? <Spinner /> : <CreditCard size={17} aria-hidden="true" />}
                  {isRenewal ? (data.active ? "Renew website" : "Renew & Reactivate Website") : "Pay & Activate Website"}
                  {" · "}{formatPlanPrice(data.prices[plan])}
                </button>
                {plan === "eazy-order" && (
                  <CustomerCare context="requesting a professionally designed custom website or personal domain" shop={shop} label="Ask about a custom website" />
                )}
                {data.mode === "test" && <p className="merchant-field-hint">Paystack sandbox checkout.</p>}
              </div>
            ) : (
              <p className="merchant-notice">
                {data.held
                  ? "Contact Customer Care about your website hold before checking out."
                  : "Checkout is temporarily unavailable. You can keep editing and previewing your website."}
              </p>
            )}
          </section>

          <section className="merchant-settings-panel billing-card activation-card">
            <span className="business-feature-icon">{data.live ? <Check size={21} aria-hidden="true" /> : <LockKeyhole size={21} aria-hidden="true" />}</span>
            <h2>{data.live ? "Your website is live" : data.held ? "Website on hold" : "Website link locked"}</h2>
            <p className="activation-address">{shop}</p>
            {data.live ? <WebsiteActivationLinks business={business} /> : (
              <p>
                {data.held
                  ? "Customer Care can explain the steps to bring your website back online."
                  : data.active
                    ? plan === "eazy-plus"
                      ? "Your plan is active. Publish updates from My Website."
                      : "Your plan is active. Customer Care can help bring your storefront online."
                    : "Your site stays private until payment is verified. You can build and preview it in My Website."}
              </p>
            )}
          </section>
        </div>
      )}

      {data?.plan === "eazy-order" && <section id="product-capacity" className="merchant-settings-panel">
        <h2>Product capacity</h2>
        <p className="merchant-description">Your plan includes 10 products. Your current allowance is <strong>{data.capacity.limit} products</strong>.
          {data.capacity.expiresAt && <> Next slot expiry is {date(data.capacity.expiresAt)}.</>}</p>
        <p className="merchant-field-hint">Each pack lasts 12 months from purchase. When it expires, extra products stay saved but hidden. No automatic charges.</p>
        {sizes.length ? <div style={{display:"grid", gap:12, maxWidth:440, marginTop:16}}>
          <label htmlFor="extra-slots"><strong>Extra product slots</strong></label>
          <select id="extra-slots" value={chosen} disabled={busy || loading}
            style={{width:"100%", minWidth:0, minHeight:48, fontSize:16, borderRadius:12, padding:10, background:"white", color:"#153e32", border:"1px solid #a2b9ae"}}
            onChange={event => setPack(Number(event.target.value) as CapacityTier)}>
            {sizes.map(size => <option key={size} value={size}>+{size} slots · {formatPlanPrice(data.capacityPrices[size])}</option>)}
          </select>
          <p>Your limit will increase from <strong>{data.capacity.limit}</strong> to <strong>{data.capacity.limit + chosen} products</strong>.</p>
          <button type="button" className="merchant-button" disabled={busy || loading || !data.active || !data.ready || data.held}
            onClick={() => void checkout("eazy-order", chosen)}>
            Add {chosen} slots · {formatPlanPrice(data.capacityPrices[chosen])}
          </button>
        </div> : <p>You’ve reached the maximum of {MAX_PRODUCTS} products.</p>}
        {!data.active && <p className="merchant-field-hint">Activate or renew your website before buying extra product slots.</p>}
      </section>}
      <section className="merchant-settings-panel">
        <h2 className="merchant-inline-icon"><ReceiptText size={20} aria-hidden="true" /> Payment history</h2>
        {data && (data.payments.length ? (
          <ul className="billing-receipts">
            {data.payments.map((payment) => (
              <li key={payment.reference}>
                <span>
                  {date(payment.paid)} · {payment.amountKobo === undefined ? "Manual payment" : formatPlanPrice(payment.amountKobo)}
                  {payment.capacity && ` · ${payment.additive ? "+" : "Previous limit: "}${payment.capacity} product slots`}
                  {payment.kind === "setup" && " · Setup"}
                  {payment.kind === "renewal" && " · Renewal"}
                  {payment.mode === "test" && " · Test"}
                </span>
                <button className="merchant-logout" type="button" onClick={() => receipt(business.name, payment)}>
                  <Download size={16} aria-hidden="true" /> Receipt
                </button>
              </li>
            ))}
          </ul>
        ) : <p>No confirmed payments yet.</p>)}
        <button
          type="button"
          className="merchant-logout"
          onClick={() => {
            setVerified(false);
            setLoading(true);
            setMessage("");
            setRefresh((value) => value + 1);
          }}
        >
          <RefreshCw size={16} aria-hidden="true" /> Refresh billing
        </button>
      </section>
    </main>
  );
}

export function MerchantBilling() {
  return <Workspace>{(user, business) => <BillingPanel key={user.uid} user={user} business={business} />}</Workspace>;
}
