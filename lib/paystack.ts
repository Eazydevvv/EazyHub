import "server-only";
import { confirm, holidayQuote, ledger, offerPath, reserve } from "./launch-offer";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminFirestore } from "./firebase-admin";
import { findActiveSubscription } from "./active-subscription";
import { isPaidPlan, paidPlans, planPrice, renewalPlanPrice, renewalPlanPrices, setupPlanPrices, plusPageLimit, CHRISTMAS_OFFER_PRICE, type PaidPlan, type PaymentKind } from "./plans";
import { callbackOrigin, paymentCredentials as credentials, paymentMode, paystackConfiguration, type PaymentMode as Mode } from "./paystack-config";
import { moderationHold } from "./activation";
import { reservePaymentVerification } from "./request-limits";
import { capacityPrices, currentProductCapacity, isCapacityTier, blockEnds, MAX_PRODUCTS, type CapacityTier } from "./product-capacity";
import { validateWebsite } from "./website";

import {account,notice,amountText,schedulePush} from "./alerts";
const referencePattern = /^eazy-[a-f0-9]{32}$/;
type Intent = { uid: string; plan: PaidPlan; amount: number; email: string; mode: Mode; kind?: PaymentKind; capacity?: CapacityTier | 100; additive?: boolean; discounted?: boolean; status: "pending" | "paid" | "review" };
export { BillingError } from "./billing-error";
import { BillingError } from "./billing-error";

export function paystackReady() {
  return paystackConfiguration().issues.length === 0;
}

export function signedPaystackMode(body: Buffer, signature: string | null): Mode | null {
  if (!signature || !/^[a-f0-9]{128}$/i.test(signature)) return null;
  const provided = Buffer.from(signature, "hex");
  for (const mode of ["test", "live"] as const) {
    const secret = credentials(mode);
    if (secret && timingSafeEqual(createHmac("sha512", secret).update(body).digest(), provided)) return mode;
  }
  return null;
}

function record(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

// Only trusted, confirmed server-side payment records establish renewal eligibility.
function confirmedPlanPayment(payment: unknown, currentPlan: unknown, plan: PaidPlan, mode: Mode): boolean {
  if (!record(payment) || currentPlan !== plan) return false;
  const manual = payment.mode === undefined && typeof payment.confirmedBy === "string" &&
    payment.confirmedBy.length > 0 && payment.confirmedBy !== "paystack";
  const verifiedProvider = payment.mode === mode && payment.confirmedBy === "paystack";
  if (!manual && !verifiedProvider) return false;
  // Older founder-confirmed records may not have a plan field.
  if (payment.plan !== plan && !(manual && payment.plan === undefined)) return false;
  return payment.confirmedAt instanceof Timestamp &&
    payment.startsAt instanceof Timestamp && payment.expiresAt instanceof Timestamp &&
    payment.expiresAt.toMillis() > payment.startsAt.toMillis();
}

function nextPaymentKind(currentPlan: unknown, plan: PaidPlan, mode: Mode, confirmed: unknown[]): PaymentKind {
  return confirmed.some((payment) => confirmedPlanPayment(payment, currentPlan, plan, mode))
    ? "renewal"
    : "setup";
}

function checkoutAmount(plan: PaidPlan, kind: PaymentKind) {
  return kind === "renewal" ? renewalPlanPrice(plan) : planPrice(plan);
}

async function provider(mode: Mode, path: string, data?: unknown): Promise<Record<string, unknown>> {
  const secret = credentials(mode);
  if (!secret) throw new BillingError("Payments are temporarily unavailable.", 503);
  try {
    const response = await fetch(`https://api.paystack.co/transaction/${path}`, {
      method: data ? "POST" : "GET",
      headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
      ...(data ? { body: JSON.stringify(data) } : {}),
      cache: "no-store", signal: AbortSignal.timeout(12000),
    });
    const result: unknown = await response.json();
    if (!response.ok || !record(result) || result.status !== true || !record(result.data)) throw new Error("Payment provider did not confirm");
    return result.data;
  } catch {
    throw new BillingError("Paystack could not confirm this request. Try again shortly.", 502);
  }
}

export async function initializePayment(uid: string, email: string, plan: PaidPlan, capacity?: CapacityTier, displayedAmount?: number) {
  if (capacity !== undefined && (!isCapacityTier(capacity) || plan !== "eazy-order")) throw new BillingError("Choose a valid product upgrade.");
  const mode = paymentMode();
  const origin = callbackOrigin();
  if (!paystackReady() || !origin || !credentials(mode)) throw new BillingError("Payments are temporarily unavailable.", 503);
  const db = adminFirestore();
  const reference = `eazy-${randomUUID().replaceAll("-", "")}`;
  const intent = await db.runTransaction(async (transaction): Promise<Intent> => {
    const shop = await transaction.get(db.doc(`businesses/${uid}`));
    const moderation = await transaction.get(db.doc(`businessModeration/${uid}`));
    const limitRef = db.doc(`billingLimits/${uid}`);
    const limit = await transaction.get(limitRef);
    if (shop.get("ownerId") !== uid || !isPaidPlan(shop.get("plan"))) throw new BillingError("Set up your business first.", 403);
    if (moderationHold(shop, moderation)) throw new BillingError("Your website is on hold. Contact Customer Care before paying.", 403);
    if (capacity !== undefined && shop.get("plan") !== "eazy-order") throw new BillingError("Product upgrades are available for Eazy Order.", 403);
    if (shop.get("plan") === "eazy-plus" && plan !== "eazy-plus") throw new BillingError("Renew your current plan.");
    // Plus is not a public sales option during the launch offer.
    // Existing Plus merchants can still complete setup and renew.
    if (plan === "eazy-plus" && shop.get("plan") !== "eazy-plus") {
      throw new BillingError("For a custom multi-page website, contact EazyHub Customer Care.", 403);
    }
    if ((limit.get("nextAt") ?? 0) > Date.now()) throw new BillingError("Wait a few seconds before trying again.", 429);
    const subscriptionRef = db.doc(`businessSubscriptions/${uid}`);
    const summary = await transaction.get(subscriptionRef);
    const currentPlan = shop.get("plan");
    if (capacity !== undefined) {
      if (currentPlan !== "eazy-order" || !(await findActiveSubscription(transaction, summary, Date.now()))) {
        throw new BillingError("Activate or renew your Eazy Order website first.", 403);
      }
      const allowance = await transaction.get(db.doc(`productCapacity/${uid}`));
      const currentCapacity = currentProductCapacity(allowance.data());
      if (currentCapacity.limit + capacity > MAX_PRODUCTS) throw new BillingError("Choose a smaller pack. The maximum is 100 products.", 409);
      if (displayedAmount !== capacityPrices[capacity]) throw new BillingError("Pricing has changed. Refresh Billing before paying.", 409);
      if ((limit.get("capacityCheckoutUntil") ?? 0) > Date.now()) {
        throw new BillingError("You already have a product upgrade checkout open. Finish it or retry after 15 minutes.", 409);
      }
      const created: Intent = { uid, plan, capacity, additive: true, amount: capacityPrices[capacity],
        email: email.toLowerCase(), mode, status: "pending" };
      transaction.set(limitRef, { nextAt: Date.now() + 8000,
        capacityCheckoutUntil: Date.now() + 15 * 60_000, capacityReference: reference }, { merge: true });
      transaction.create(db.doc(`billingPayments/${reference}`), { ...created, createdAt: FieldValue.serverTimestamp() });
      return created;
    }
    const confirmed: unknown[] = [summary.get("payment")];
    // The summary normally contains the most recent payment. Consult history
    // for older records if the summary alone does not establish eligibility.
    if (currentPlan === plan && !confirmedPlanPayment(confirmed[0], currentPlan, plan, mode)) {
      const history = await transaction.get(subscriptionRef.collection("payments").orderBy("expiresAt", "desc").limit(50));
      confirmed.push(...history.docs.map((payment) => payment.data()));
    }
    const kind = nextPaymentKind(currentPlan, plan, mode, confirmed);
    if (kind === "renewal") {
      const latest = await transaction.get(subscriptionRef.collection("payments").orderBy("expiresAt", "desc").limit(1));
      if (Math.max(summary.get("payment.expiresAt")?.toMillis() ?? 0, latest.docs[0]?.get("expiresAt")?.toMillis() ?? 0) > Date.now()) {
        throw new BillingError("Renewal opens when your current hosting expires.", 409);
      }
    }
    const isOrderSetup = plan === "eazy-order" && kind === "setup";
    let amount = checkoutAmount(plan, kind);
    let discounted = false;
    const now = Date.now();
    // Keep all setup checkouts serialized, including those opened after Christmas.
    if (kind === "setup" && (limit.get("setupCheckoutUntil") ?? 0) > now) {
      throw new BillingError("You already have a setup checkout open. Finish it or retry after 15 minutes.", 409);
    }
    if (isOrderSetup) {
      const ref = db.doc(offerPath(mode));
      const state = ledger((await transaction.get(ref)).data(), now);
      if (state.paid.includes(uid)) throw new BillingError("Your setup was already paid. Refresh Billing or contact support.", 409);
      if (state.holds.some(hold => hold.uid === uid)) throw new BillingError("You already have a checkout open. Finish there or retry after 15 minutes.", 409);
      const quote = holidayQuote(state);
      amount = quote.price;
      discounted = quote.active;
      if (displayedAmount !== undefined && displayedAmount !== amount) {
        throw new BillingError("The setup offer has changed. Refresh Billing to see the current price before paying.", 409);
      }
      if (discounted) {
        const result = reserve(state, uid, reference, now);
        if (result !== "reserved") throw new BillingError("The last New Year spots are in checkout. Try again shortly.", 409);
        transaction.set(ref, state);
      }
    }
    if (displayedAmount !== undefined && displayedAmount !== amount) {
      throw new BillingError("The price has changed. Refresh Billing before paying.", 409);
    }
    const created: Intent = {
      uid, plan, kind, amount, ...(isOrderSetup ? { discounted } : {}),
      email: email.toLowerCase(), mode, status: "pending",
    };
    transaction.set(limitRef, { nextAt: now + 8000,
      ...(kind === "setup" ? { setupCheckoutUntil: now + 15 * 60_000, setupReference: reference } : {}) }, { merge: true });
    transaction.create(db.doc(`billingPayments/${reference}`), { ...created, createdAt: FieldValue.serverTimestamp() });
    return created;
  });
  const result = await provider(mode, "initialize", {
    email: intent.email, amount: intent.amount, currency: "NGN", reference,
    callback_url: `${origin}/api/billing/callback`, metadata: { uid, plan, ...(intent.capacity === undefined ? {} : { capacity: intent.capacity }) },
  });
  if (typeof result.authorization_url !== "string") throw new BillingError("Couldn’t open secure checkout.", 502);
  const url = new URL(result.authorization_url);
  if (url.origin !== "https://checkout.paystack.com" || result.reference !== reference) throw new BillingError("Couldn’t open secure checkout.", 502);
  return url.href;
}

function annualExpiry(start: number) {
  const date = new Date(start);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCFullYear(date.getUTCFullYear() + 1);
  const days = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, days));
  return date.getTime();
}

export async function completePayment(reference: string, expected?: { uid?: string; mode?: Mode }) {
  if (!referencePattern.test(reference)) throw new BillingError("This payment reference is invalid.", 404);
  const db = adminFirestore();
  const intentRef = db.doc(`billingPayments/${reference}`);
  const intent = (await intentRef.get()).data() as Intent | undefined;
  if (!intent || (expected?.uid && expected.uid !== intent.uid) || (expected?.mode && expected.mode !== intent.mode)) {
    throw new BillingError("Payment could not be found.", 404);
  }
  if (intent.capacity !== undefined && ((intent.additive ? !isCapacityTier(intent.capacity) : ![20,50,100].includes(intent.capacity)) || intent.plan !== "eazy-order")) {
    throw new BillingError("Payment intent is invalid.", 409);
  }
  // A mode change cannot make a sandbox payment eligible for live activation.
  if (intent.mode !== paymentMode()) throw new BillingError("Payment mode does not match.", 409);
  if (intent.status === "paid") return "paid";
  if (intent.status === "review") return "review";
  if (expected?.uid && !(await reservePaymentVerification(expected.uid))) {
    throw new BillingError("Too many payment checks. Try again in a minute.", 429);
  }
  const result = await provider(intent.mode, `verify/${reference}`);
  if (result.status !== "success") return "pending";
  if (typeof result.id !== "number" || !Number.isSafeInteger(result.id) || result.id <= 0 || result.reference !== reference
    || result.amount !== intent.amount || result.currency !== "NGN" || result.domain !== intent.mode
    || !record(result.metadata) || result.metadata.uid !== intent.uid || result.metadata.plan !== intent.plan
    || (intent.capacity !== undefined && result.metadata.capacity !== intent.capacity)
    || !record(result.customer) || typeof result.customer.email !== "string" || result.customer.email.toLowerCase() !== intent.email) {
    throw new BillingError("Payment details did not match the original checkout.", 409);
  }
  schedulePush();
  return db.runTransaction(async (transaction) => {
    const current = await transaction.get(intentRef);
    if (current.get("status") === "paid") return "paid";
    if (current.get("status") === "review") return "review";
    const chargeRef = db.doc(`billingCharges/${intent.mode}-${result.id}`);
    if ((await transaction.get(chargeRef)).exists) throw new BillingError("Payment was already recorded.", 409);
    const shopRef = db.doc(`businesses/${intent.uid}`);
    const shop = await transaction.get(shopRef);
    if (shop.get("ownerId") !== intent.uid) throw new BillingError("Business could not be verified.", 409);
    if (intent.capacity !== undefined) {
      const capacityRef = db.doc(`productCapacity/${intent.uid}`);
      const allowance = await transaction.get(capacityRef);
      const limitRef = db.doc(`billingLimits/${intent.uid}`);
      const limitDoc = await transaction.get(limitRef);
      const now = Date.now();
      const previous = blockEnds(allowance.data(), now);
      const current = 10 + previous.length * 10;
      const total = intent.additive ? current + intent.capacity : intent.capacity;
      // Legacy open checkouts keep their quoted total and term.
      const start = !intent.additive && total === current ? Math.max(now, ...previous) : now;
      const period = shop.get("plan") === "eazy-order" && total >= current && total <= MAX_PRODUCTS
        ? {start, end: annualExpiry(start)} : null;
      if (limitDoc.get("capacityReference") === reference) {
        transaction.set(limitRef, { capacityCheckoutUntil: 0, capacityReference: FieldValue.delete() }, { merge: true });
      }
      if (!period) {
        transaction.create(chargeRef, { uid: intent.uid, reference, status: "review" });
        transaction.update(intentRef, { status: "review", paidAt: FieldValue.serverTimestamp(),
          providerChargeId: result.id, reviewReason: "capacity_or_plan_changed_after_checkout" });
        return "review";
      }
      const expiry = Timestamp.fromMillis(period.end);
      const ends = intent.additive
        ? [...previous, ...Array<number>(intent.capacity / 10).fill(period.end)].sort((a,b) => b-a)
        : Array<number>((total - 10) / 10).fill(period.end);
      transaction.set(capacityRef, { limit: total, blocks: ends.map(end => Timestamp.fromMillis(end)),
        expiresAt: Timestamp.fromMillis(ends[0]), mode: intent.mode,
        updatedAt: FieldValue.serverTimestamp() });
      notice(transaction,account(intent.uid),reference,"Extra product slots active",amountText(intent.amount)+" payment confirmed.","/dashboard/billing");
      transaction.create(capacityRef.collection("payments").doc(reference), {
        reference, capacity: intent.capacity, additive: !!intent.additive, amountKobo: intent.amount, mode: intent.mode,
        startsAt: Timestamp.fromMillis(period.start), expiresAt: expiry, confirmedAt: FieldValue.serverTimestamp(),
        confirmedBy: "paystack",
      });
      transaction.create(chargeRef, { uid: intent.uid, reference });
      transaction.update(intentRef, { status: "paid", paidAt: FieldValue.serverTimestamp(), providerChargeId: result.id });
      return "paid";
    }
    const moderation = await transaction.get(db.doc(`businessModeration/${intent.uid}`));
    const siteRef = db.doc(`websites/${intent.uid}`);
    const site = await transaction.get(siteRef);
    const subscription = db.doc(`businessSubscriptions/${intent.uid}`);
    const summary = await transaction.get(subscription);
    const active = await findActiveSubscription(transaction, summary, Date.now());
    const history = await transaction.get(subscription.collection("payments").orderBy("expiresAt", "desc").limit(1));
    if (shop.get("ownerId") !== intent.uid) throw new BillingError("Business could not be verified.", 409);
    // A checkout opened on Order must never buy an extra Plus year after an upgrade.
    // The provider has verified receipt of money: retain an auditable record for
    // founder reconciliation, but do not grant the wrong subscription entitlement.
    if (shop.get("plan") === "eazy-plus" && intent.plan === "eazy-order") {
      transaction.create(chargeRef, { uid: intent.uid, reference, status: "review" });
      transaction.update(intentRef, {
        status: "review", paidAt: FieldValue.serverTimestamp(),
        providerChargeId: result.id, reviewReason: "plan_changed_after_checkout",
      });
      return "review";
    }
    const orderSetup = intent.plan === "eazy-order" && intent.kind !== "renewal";
    const isDiscounted = orderSetup && (intent.discounted === true ||
      (intent.discounted === undefined && intent.amount === CHRISTMAS_OFFER_PRICE));
    const isSetup = intent.kind !== "renewal";
    const setupLimitRef = db.doc(`billingLimits/${intent.uid}`);
    const setupLimit = isSetup ? await transaction.get(setupLimitRef) : null;
    const offerRef = db.doc(offerPath(intent.mode));
    const state = isDiscounted ? ledger((await transaction.get(offerRef)).data()) : null;
    // A late, separately paid setup must not silently create another year's hosting.
    const duplicatedSetup = isSetup && nextPaymentKind(shop.get("plan"), intent.plan, intent.mode,
      [summary.get("payment"), ...history.docs.map(doc => doc.data())]) === "renewal";
    if (setupLimit?.get("setupReference") === reference) {
      transaction.set(setupLimitRef, { setupCheckoutUntil: 0, setupReference: FieldValue.delete() }, { merge: true });
    }
    const earlyRenewal = !isSetup && Math.max(summary.get("payment.expiresAt")?.toMillis() ?? 0,
      history.docs[0]?.get("expiresAt")?.toMillis() ?? 0) > Date.now();
    if (earlyRenewal || duplicatedSetup || (isDiscounted && (!state || !confirm(state, intent.uid, reference)))) {
        transaction.create(chargeRef, { uid: intent.uid, reference, status: "review" });
        transaction.update(intentRef, { status: "review", paidAt: FieldValue.serverTimestamp(),
          providerChargeId: result.id, reviewReason: earlyRenewal ? "renewal_before_expiry" : "launch_capacity_or_duplicate_setup" });
        return "review";
    }
    if (isDiscounted && state) transaction.set(offerRef, state);
    const start = Math.max(Date.now(), summary.get("payment.expiresAt")?.toMillis() ?? 0, history.docs[0]?.get("expiresAt")?.toMillis() ?? 0);
    const end = annualExpiry(start);
    const payment = {
      startsAt: Timestamp.fromMillis(start), expiresAt: Timestamp.fromMillis(end),
      confirmedAt: FieldValue.serverTimestamp(), confirmedBy: "paystack", reference,
      amountKobo: intent.amount, plan: intent.plan, mode: intent.mode,
      ...(intent.kind ? { kind: intent.kind } : {}),
    };
    transaction.create(subscription.collection("payments").doc(reference), payment);
    notice(transaction,account(intent.uid),reference,isSetup?"Setup payment confirmed":"Hosting renewed",amountText(intent.amount)+" · View your receipt in Billing.","/dashboard/billing");
    if(isSetup)notice(transaction,"founder",reference,"New paying merchant",shop.get("name")+" · "+amountText(intent.amount)+" · "+intent.mode,"/admin");
    transaction.set(subscription, { paymentId: reference, payment });
    transaction.create(chargeRef, { uid: intent.uid, reference });
    transaction.update(intentRef, { status: "paid", paidAt: FieldValue.serverTimestamp() });
    const plan = shop.get("plan") === "eazy-plus" ? "eazy-plus" : intent.plan;
    const mayPublish = !moderationHold(shop, moderation) && (active || start <= Date.now()) && site.get("unpublishedByOwner") !== true;
    if (mayPublish && plan === "eazy-plus" && !site.get("published")) {
      const draft = validateWebsite(site.get("draft"), intent.uid, plusPageLimit(), process.env.CLOUDINARY_CLOUD_NAME);
      if (draft) transaction.update(siteRef, {
        published: draft, publishedRevision: site.get("revision"), publishedAt: FieldValue.serverTimestamp(),
      });
    }
    transaction.update(shopRef, {
      plan, updatedAt: FieldValue.serverTimestamp(),
      ...(mayPublish && shop.get("status") === "draft" ? { status: "live" } : {}),
    });
    return "paid";
  }).catch(async (error) => {
    // Concurrent callback and webhook may race on the same transaction.
    const status = (await intentRef.get()).get("status");
    if (status === "paid" || status === "review") return status as "paid" | "review";
    throw error;
  });
}

export async function merchantBilling(uid: string, summaryOnly = false) {
  const db = adminFirestore();
  return db.runTransaction(async (transaction) => {
    const shop = await transaction.get(db.doc(`businesses/${uid}`));
    const moderation = await transaction.get(db.doc(`businessModeration/${uid}`));
    const subscription = await transaction.get(db.doc(`businessSubscriptions/${uid}`));
    const active = await findActiveSubscription(transaction, subscription, Date.now());
    if (shop.get("ownerId") !== uid) throw new BillingError("Set up your business first.", 403);
    const currentPlan = shop.get("plan");
    const mode = paymentMode();
    const latestPayment: unknown = subscription.get("payment");
    const needsHistory = !summaryOnly || (isPaidPlan(currentPlan) &&
      !confirmedPlanPayment(latestPayment, currentPlan, currentPlan, mode));
    const history = needsHistory
      ? await transaction.get(subscription.ref.collection("payments").orderBy("expiresAt", "desc").limit(50))
      : null;
    const confirmed: unknown[] = [latestPayment, ...(history?.docs.map((payment) => payment.data()) ?? [])];
    const checkoutTypes = Object.fromEntries(paidPlans.map((plan) =>
      [plan, nextPaymentKind(currentPlan, plan, mode, confirmed)]
    )) as Record<PaidPlan, PaymentKind>;
    const launch = currentPlan === "eazy-order" && checkoutTypes["eazy-order"] === "setup"
      ? holidayQuote(ledger((await transaction.get(db.doc(offerPath(mode)))).data()))
      : null;
    const prices = Object.fromEntries(paidPlans.map((plan) =>
      [plan, plan === "eazy-order" && launch ? launch.price : checkoutAmount(plan, checkoutTypes[plan])]
    )) as Record<PaidPlan, number>;
    const capacityRef = db.doc(`productCapacity/${uid}`);
    const capacity = currentProductCapacity((await transaction.get(capacityRef)).data());
    const capacityHistory = summaryOnly ? null : await transaction.get(capacityRef.collection("payments").orderBy("confirmedAt", "desc").limit(50));
    const payments = [...(summaryOnly ? [] : history?.docs ?? []), ...(capacityHistory?.docs ?? [])].map((record) => ({
      reference: String(record.get("reference") || record.id), amountKobo: record.get("amountKobo") as number | undefined,
      start: record.get("startsAt")?.toMillis() as number, end: record.get("expiresAt")?.toMillis() as number,
      paid: record.get("confirmedAt")?.toMillis() as number, mode: record.get("mode") as Mode | undefined,
      kind: record.get("kind") as PaymentKind | undefined,
      capacity: record.get("capacity") as number | undefined, additive: record.get("additive") === true,
    })).sort((a, b) => b.paid - a.paid);
    const held = moderationHold(shop, moderation);
    const paidThrough = Math.max(
      subscription.get("payment.expiresAt")?.toMillis() ?? 0,
      history?.docs[0]?.get("expiresAt")?.toMillis() ?? 0
    ) || undefined;
    return { launch, active, payments, capacity, capacityPrices, paidThrough, expired: Boolean(paidThrough && paidThrough <= Date.now()),
      held, live: Boolean(active && active.end > Date.now() && shop.get("status") === "live" && !held),
      ready: paystackReady(), mode, plan: currentPlan,
      prices, setupPrices: { ...setupPlanPrices(), ...(launch ? { "eazy-order": launch.price } : {}) }, renewalPrices: renewalPlanPrices(), checkoutTypes };
  }, { readOnly: true });
}
