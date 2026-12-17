import Link from "next/link";
import { ArrowUpRight, Check, LayoutTemplate, Store } from "lucide-react";
import { LaunchCountdown } from "@/app/launch-countdown";
import {
  EAZY_CUSTOM_STARTING_PRICE_KOBO, EAZY_ORDER_LAUNCH_LIMIT,
  formatPlanPrice, planNames, renewalPlanPrice, type PaidPlan,
} from "@/lib/plans";

export type PlanOptions = { prices: Record<PaidPlan, number>; pageLimit: number };

export function PlanSelection({ prices }: PlanOptions) {
  return (
    <fieldset className="plan-picker business-form-wide" style={{ minWidth: 0 }}>
      <legend>Choose your plan</legend>
      <p>Build your own shop below or request a custom website.</p>
      <div className="plan-options" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,16rem),1fr))", gap: "1rem" }}>
        <label className="plan-option" style={{ minWidth: 0 }}>
          <input type="radio" name="plan" value="eazy-order" defaultChecked />
          <span className="plan-option-icon"><Store size={21} aria-hidden="true" /></span>
          <strong>{planNames["eazy-order"]}</strong>
          <span className="plan-price">{formatPlanPrice(prices["eazy-order"])} <small>setup</small></span>
          <span>Includes 12 months of hosting. Renew manually for {formatPlanPrice(renewalPlanPrice("eazy-order"))} per year.</span>
          {["Preview for free before paying", "Up to 10 products and WhatsApp ordering", "Optional personal domain for an extra fee"].map(feature => (
            <span className="plan-feature" key={feature}><Check size={14} aria-hidden="true" /> {feature}</span>
          ))}
        </label>
        <article className="plan-custom" style={{ minWidth: 0 }}>
          <span className="plan-option-icon"><LayoutTemplate size={21} aria-hidden="true" /></span>
          <strong>{planNames["eazy-custom"]}</strong>
          <span className="plan-price">From {formatPlanPrice(EAZY_CUSTOM_STARTING_PRICE_KOBO)}</span>
          <span>Get a multi-page website designed for your business. Agree on development, hosting and maintenance costs before work starts.</span>
          <Link className="merchant-inline-icon" href="/pricing/custom">Request a quote <ArrowUpRight size={15} aria-hidden="true" /></Link>
        </article>
      </div>
      <p>Eazy Order launch offer for the first {EAZY_ORDER_LAUNCH_LIMIT} paying businesses.</p>
      <LaunchCountdown />
    </fieldset>
  );
}
