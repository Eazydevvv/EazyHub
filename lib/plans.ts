export const paidPlans = ["eazy-order", "eazy-plus"] as const;
export type PaidPlan = typeof paidPlans[number];
export type PaymentKind = "setup" | "renewal";

// Public sales options. Eazy Plus remains supported for existing merchants.
export const publicPlans = ["eazy-order", "eazy-custom"] as const;
export const EAZY_ORDER_LAUNCH_LIMIT = 100;
// Only confirmed launch purchases consume the 100 discounted places.
export const CHRISTMAS_OFFER_PRICE = 1_000_000;
export const ORDER_REGULAR_PRICE = 1_500_000;


export type ChristmasOffer = {
  active: boolean;
  price: number;
  regularPrice: number;
  limit: number;
  remaining: number;
  available: number;
};

export function christmasOffer(remaining: number, available: number): ChristmasOffer {
  const active = remaining > 0;
  return { active, price: active ? CHRISTMAS_OFFER_PRICE : ORDER_REGULAR_PRICE,
    regularPrice: ORDER_REGULAR_PRICE,
    limit: EAZY_ORDER_LAUNCH_LIMIT, remaining, available };
}
// A starting quotation, not a self-service Paystack price.
export const EAZY_CUSTOM_STARTING_PRICE_KOBO = 3_500_000;


export const planNames = {
  "eazy-order": "Eazy Order",
  "eazy-plus": "Eazy Plus",
  "eazy-custom": "Eazy Custom",
} as const;

export function isPaidPlan(value: unknown): value is PaidPlan {
  return paidPlans.some((plan) => plan === value);
}

// First payment includes setup and one year of hosting.
// Retain the existing Eazy Plus setup-price configuration.
export function planPrice(plan: PaidPlan): number {
  if (plan === "eazy-order") return ORDER_REGULAR_PRICE;
  const configured = Number(process.env.EAZY_PLUS_PRICE_KOBO);
  return Number.isSafeInteger(configured) && configured > 0 ? configured : 3_500_000;
}

export function renewalPlanPrice(plan: PaidPlan): number {
  return plan === "eazy-order" ? 600_000 : 1_200_000;
}

export function setupPlanPrices(): Record<PaidPlan, number> {
  return { "eazy-order": planPrice("eazy-order"), "eazy-plus": planPrice("eazy-plus") };
}

export function renewalPlanPrices(): Record<PaidPlan, number> {
  return {
    "eazy-order": renewalPlanPrice("eazy-order"),
    "eazy-plus": renewalPlanPrice("eazy-plus"),
  };
}

// Compatibility for existing landing pages and onboarding imports.
export function annualPlanPrices(): Record<PaidPlan, number> {
  return setupPlanPrices();
}

export function plusPageLimit(): number {
  const configured = Number(process.env.EAZY_PLUS_MAX_PAGES);
  return Number.isInteger(configured) && configured >= 1 && configured <= 6 ? configured : 6;
}

export function formatPlanPrice(amountKobo: number) {
  return `₦${new Intl.NumberFormat("en-NG", { maximumFractionDigits: 2 }).format(amountKobo / 100)}`;
}
