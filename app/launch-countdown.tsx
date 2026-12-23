"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { ArrowRight, Gift, Sparkles } from "lucide-react";
import { CHRISTMAS_OFFER_PRICE, ORDER_REGULAR_PRICE, EAZY_ORDER_LAUNCH_LIMIT,
  formatPlanPrice, type ChristmasOffer } from "@/lib/plans";

type Count = ChristmasOffer & { mode: "live" | "test" };
type OfferState = { count: Count | null; loading: boolean };
const OfferContext = createContext<OfferState>({ count: null, loading: true });

export function ChristmasOfferProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<OfferState>({ count: null, loading: true });
  useEffect(() => {
    const controller = new AbortController();
    let inFlight = false;
    async function update() {
      if (inFlight || document.hidden || controller.signal.aborted) return;
      inFlight = true;
      try {
        const res = await fetch("/api/launch-spots", { signal: controller.signal, cache: "no-store" });
        if (!res.ok) throw new Error();
        const count: Count = await res.json();
        if (!controller.signal.aborted) setState({ count, loading: false });
      } catch {
        if (!controller.signal.aborted) setState({ count: null, loading: false });
      } finally { inFlight = false; }
    }
    void update();
    const timer = window.setInterval(update, 30000);
    document.addEventListener("visibilitychange", update);
    return () => {
      controller.abort();
      window.clearInterval(timer);

      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return <OfferContext.Provider value={state}>{children}</OfferContext.Provider>;
}

export function ChristmasBanner() {
  const { count } = useContext(OfferContext);
  if (!count?.active) return null;
  return <aside className="christmas-banner" aria-label="Christmas launch offer">
    <div className="landing-wrap christmas-banner-inner">
      <Gift size={21} aria-hidden="true" />
      <p><strong>Christmas launch offer</strong> · Your online shop for {formatPlanPrice(CHRISTMAS_OFFER_PRICE)}. <span>{count.mode === "test" ? "Test · " : ""}{count.remaining} of {count.limit} spots left.</span></p>
      <a href="#pricing">See offer <ArrowRight size={16} aria-hidden="true" /></a>
    </div>
  </aside>;
}

export function LaunchCountdown({ landing = false }: { landing?: boolean }) {
  const { count, loading } = useContext(OfferContext);
  if (loading) return <span role="status" className="offer-pending">Checking setup price…</span>;
  if (!count) return <span role="status" className="offer-fallback">Regular setup {formatPlanPrice(ORDER_REGULAR_PRICE)}. Check Billing for availability of the {formatPlanPrice(CHRISTMAS_OFFER_PRICE)} Christmas offer.</span>;
  const showOffer = count.active;
  const price = count.price;
  return <span className={landing ? "christmas-price" : "plan-christmas-price"} aria-live="polite">
    {showOffer && <strong className="christmas-offer-tag"><Sparkles size={15} aria-hidden="true" /> Christmas offer · Save {formatPlanPrice(ORDER_REGULAR_PRICE - CHRISTMAS_OFFER_PRICE)}</strong>}
    <span className={landing ? "landing-plan-price" : "plan-price"}>
      {showOffer && <del>{formatPlanPrice(ORDER_REGULAR_PRICE)}</del>}
      {formatPlanPrice(price)} <small>setup</small>
    </span>
    {showOffer && <>
      <span className="christmas-deadline">For the first {EAZY_ORDER_LAUNCH_LIMIT} paid setups. Regular pricing starts when all places sell out.</span>
      <span className="christmas-progress">
        <strong>{count.mode === "test" ? "Test mode · " : ""}{count.remaining} of {count.limit} offer spots left</strong>
        <progress aria-label="Christmas offer places claimed" max={count.limit} value={count.limit - count.remaining} />
        {!count.available && <small>Remaining spots are in checkout. Refresh shortly.</small>}
      </span>
    </>}
  </span>;
}
