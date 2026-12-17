import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { initializeApp as initializeClient, deleteApp as deleteClient } from "firebase/app";
import * as client from "firebase/firestore";
import ts from "typescript";

const host = process.env.FIRESTORE_EMULATOR_HOST;
const project = "demo-eazyhub-platform";
assert.match(host ?? "", /^127\.0\.0\.1:\d+$/, "Start a local emulator before running this test");
const app = initializeApp({ projectId: project }, "platform-security");
const db = getFirestore(app);
const uid = `test-${Date.now()}`;
const other = `${uid}-other`;
const slug = `${uid}-shop`;
const testSecret = "sk_test_platform-fixture";
const drafts = new Map();
let tampered = false;
let providerId = Date.now() * 100;
let aiCalls = 0;
let writingSuggestion = "Handmade bags with two pockets.";
const originalFetch = globalThis.fetch;
Object.assign(process.env, {
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: project, PAYSTACK_TEST_PROJECT_ID: project,
  PAYSTACK_TEST_SECRET_KEY: testSecret, PAYSTACK_MODE: "test",
  EAZYHUB_APP_ORIGIN: "http://localhost:4000", OPENAI_API_KEY: "test-fixture",
  OPENAI_MODEL: "test-model", EAZY_CUSTOM_AI_DAILY_USD_MICROS: "15",
  OPENAI_INPUT_USD_MICROS_PER_MILLION: "1000", OPENAI_OUTPUT_USD_MICROS_PER_MILLION: "1000",
  EAZY_CUSTOM_AI_RATE_SECRET: `fixture-salt-for-isolated-tests-only-${uid}`,
});

class FakeOpenAI {
  responses = { create: async ({ input, text }) => {
    if (text.format.name === "eazy_magic_writing") return { status: "completed", output_text: JSON.stringify({ text: writingSuggestion }) };
    aiCalls++;
    return { status: "completed", output_text: input };
  } };
}

function fakeFetch(url, init) {
  const link = new URL(url);
  assert.equal(link.origin, "https://api.paystack.co");
  assert.equal(init.headers.Authorization, `Bearer ${testSecret}`);
  if (link.pathname.endsWith("/initialize")) {
    const data = JSON.parse(init.body);
    assert.equal(data.amount, data.metadata.plan === "eazy-plus" ? 3_500_000 : 1_000_000);
    assert.equal(data.currency, "NGN");
    const id = ++providerId;
    drafts.set(data.reference, { id, status: "success", reference: data.reference, amount: data.amount,
      currency: "NGN", domain: "test", metadata: data.metadata, customer: { email: data.email } });
    return Response.json({ status: true, data: { reference: data.reference, authorization_url: `https://checkout.paystack.com/${data.reference}` } });
  }
  const result = drafts.get(link.pathname.split("/").at(-1));
  return Response.json({ status: true, data: tampered ? { ...result, amount: 1 } : result });
}

const loaded = new Map();
function load(file) {
  const absolute = resolve(file);
  if (loaded.has(absolute)) return loaded.get(absolute).exports;
  const compiled = { exports: {} };
  loaded.set(absolute, compiled);
  const requirePackage = createRequire(absolute);
  const code = ts.transpileModule(readFileSync(absolute, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  new Function("require", "module", "exports", code)((name) => {
    if (name === "server-only") return {};
    if (name === "openai") return FakeOpenAI;
    if (name.endsWith("firebase-admin") && name !== "firebase-admin") return {
      adminFirestore: () => db,
      founderAuth: () => ({ verifyIdToken: async (token) => ({ uid: token, email: `${token}@example.test`, founder: token === "fixture-founder" }) }),
    };
    if (name.startsWith("@/")) return load(`${name.slice(2)}.ts`);
    if (name.startsWith(".")) return load(resolve(dirname(absolute), `${name}.ts`));
    return requirePackage(name);
  }, compiled, compiled.exports);
  return compiled.exports;
}

function request(path, body, owner, headers = {}) {
  return new Request(`http://localhost:4000${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", ...(owner ? { Authorization: `Bearer ${owner}` } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const business = (ownerId, shopSlug, plan) => ({
  ownerId, slug: shopSlug, plan, status: "draft", name: "Ada Studio", category: "fashion",
  description: "Locally made clothing and accessories.", whatsappNumber: "+2348012345678", brand: { colour: "#235640" },
  createdAt: Timestamp.now(), updatedAt: Timestamp.now(),
});

const clients = [];
function browser(owner, founder = false) {
  const app = initializeClient({ projectId: project }, owner);
  clients.push(app);
  const db = client.getFirestore(app);
  const port = Number(host.split(":")[1]);
  client.connectFirestoreEmulator(db, "127.0.0.1", port, { mockUserToken: { sub: owner, founder } });
  return db;
}

try {
  const shop = db.doc(`businesses/${uid}`);
  const subscription = db.doc(`businessSubscriptions/${uid}`);
  await shop.set(business(uid, slug, "eazy-plus"));
  await db.doc(`businesses/${other}`).set(business(other, `${slug}-other`, "eazy-order"));
  const web = browser(uid);
  const cssDesign = { personality: "bold", typography: "display", layout: "grid", hero: "split", coverFit: "contain", focusX: 25, focusY: 100, motion: true };
  await client.updateDoc(client.doc(web, `businesses/${uid}`), { design: cssDesign, updatedAt: client.serverTimestamp() });
  await assert.rejects(client.updateDoc(client.doc(web, `businesses/${uid}`), { design: { ...cssDesign, focusY: 101 }, updatedAt: client.serverTimestamp() }), { code: "permission-denied" });
  for (const field of [{ plan: "eazy-order" }, { status: "live" }, { ownerId: other }]) {
    await assert.rejects(client.updateDoc(client.doc(web, `businesses/${uid}`), { ...field, updatedAt: client.serverTimestamp() }), { code: "permission-denied" });
  }
  for (const path of [`websites/${uid}`, `businessSubscriptions/${uid}`, `billingPayments/${uid}`, `magicUsage/${uid}`, `businesses/${other}`]) {
    await assert.rejects(client.getDocFromServer(client.doc(web, path)), { code: "permission-denied" });
  }
  await assert.rejects(client.getDocsFromServer(client.collection(web, "businesses")), { code: "permission-denied" });
  await assert.rejects(client.setDoc(client.doc(web, `businessModeration/${uid}`), {
    state: "blocked", updatedBy: uid, updatedAt: client.serverTimestamp(),
  }), { code: "permission-denied" });
  const product = { name: "Product", description: "Sample", priceKobo: 250000, category: "Fashion", sizes: [], images: [],
    available: true, createdAt: client.serverTimestamp(), updatedAt: client.serverTimestamp() };
  await client.setDoc(client.doc(web, `businesses/${uid}/products/slot-10`), product);
  await assert.rejects(client.setDoc(client.doc(web, `businesses/${uid}/products/slot-11`), product), { code: "permission-denied" });
  console.log("PASS storefront controls and merchant/founder Rules isolation");

  const routes = load("app/api/billing/route.ts");
  const webhook = load("app/api/billing/webhook/route.ts");
  const callback = load("app/api/billing/callback/route.ts");
  const founder = load("app/api/admin/website/route.ts");
  const approvals = load("app/api/admin/approvals/route.ts");
  const builder = load("app/api/website/route.ts");
  assert.equal((await founder.GET(request(`/api/admin/website?owner=${other}`, undefined, uid))).status, 403);
  assert.equal((await approvals.POST(request("/api/admin/approvals", { ownerId: uid }, uid))).status, 403);
  assert.equal((await builder.GET(request("/api/website", undefined, uid))).status, 200);
  assert.equal((await builder.GET(request("/api/website", undefined, other))).status, 403);
  assert.equal((await routes.GET(request("/api/billing"))).status, 401);
  const { newPage, validateWebsite } = load("lib/website.ts");
  const site = { pages: ["home", "about", "services", "gallery", "contact", "shop"].map(newPage), design: cssDesign, colour: "#284e3b" };
  assert.ok(validateWebsite(site, uid, 6));
  assert.equal(validateWebsite(site, uid, 5), null);
  const foreignImage = structuredClone(site);
  foreignImage.pages[0].sections[0].images = [{ cloud: "fixture", publicId: `eazyhub/${other}/cover/${"a".repeat(32)}` }];
  assert.equal(validateWebsite(foreignImage, uid, 6), null);
  const save = () => builder.POST(request("/api/website", { action: "save", revision: 0, site }, uid));
  assert.deepEqual((await Promise.all([save(), save()])).map((response) => response.status).sort(), [200, 409]);
  assert.equal((await builder.POST(request("/api/website", { action: "publish", revision: 1 }, uid))).status, 403);
  const publicStore = load("lib/public-shop.ts");
  assert.equal(await publicStore.findPublishedShop(slug), null);
  const { paystackConfiguration } = load("lib/paystack-config.ts");
  assert.deepEqual(paystackConfiguration().issues, []);
  delete process.env.PAYSTACK_TEST_PROJECT_ID;
  delete process.env.EAZYHUB_APP_ORIGIN;
  assert.deepEqual(paystackConfiguration().issues, ["missing-test-project", "missing-origin"]);
  assert.equal((await routes.POST(request("/api/billing", { action: "initialize", plan: "eazy-plus" }, uid))).status, 503);
  Object.assign(process.env, { PAYSTACK_TEST_PROJECT_ID: project, EAZYHUB_APP_ORIGIN: "http://localhost:4000" });
  globalThis.fetch = async (...args) => fakeFetch(...args);
  const checkout = await routes.POST(request("/api/billing", { action: "initialize", plan: "eazy-plus", amount: 1 }, uid));
  assert.equal(checkout.status, 200);
  const reference = new URL((await checkout.json()).url).pathname.slice(1);
  const event = { event: "charge.success", data: { reference } };
  const signature = createHmac("sha512", testSecret).update(JSON.stringify(event)).digest("hex");
  assert.equal((await webhook.POST(request("/api/billing/webhook", event, undefined, { "x-paystack-signature": "a".repeat(128) }))).status, 401);
  assert.equal((await routes.POST(request("/api/billing", { action: "verify", reference }, other))).status, 404);
  tampered = true;
  assert.equal((await routes.POST(request("/api/billing", { action: "verify", reference }, uid))).status, 409);
  assert.equal((await subscription.get()).exists, false);
  tampered = false;
  const firstResults = await Promise.all([
    callback.GET(request(`/api/billing/callback?reference=${reference}`)),
    webhook.POST(request("/api/billing/webhook", event, undefined, { "x-paystack-signature": signature })),
    webhook.POST(request("/api/billing/webhook", event, undefined, { "x-paystack-signature": signature })),
  ]);
  assert.deepEqual(firstResults.map((response) => response.status), [303, 200, 200]);
  assert.equal((await subscription.collection("payments").get()).size, 1);
  const firstExpiry = (await subscription.get()).get("payment.expiresAt").toMillis();
  assert.equal((await shop.get()).get("status"), "live");
  assert.equal((await publicStore.findPublishedShop(slug)).site.pages.length, 6);
  assert.equal((await db.doc(`businessApprovals/${uid}`).get()).exists, false);
  await db.doc(`billingLimits/${uid}`).delete();
  const renewal = await routes.POST(request("/api/billing", { action: "initialize", plan: "eazy-plus" }, uid));
  const renewedReference = new URL((await renewal.json()).url).pathname.slice(1);
  await routes.POST(request("/api/billing", { action: "verify", reference: renewedReference }, uid));
  assert.equal((await subscription.get()).get("payment.startsAt").toMillis(), firstExpiry);
  const orderShop = db.doc(`businesses/${other}`);
  const order = await routes.POST(request("/api/billing", { action: "initialize", plan: "eazy-order" }, other));
  assert.equal(order.status, 200);
  const orderReference = new URL((await order.json()).url).pathname.slice(1);
  assert.equal((await routes.POST(request("/api/billing", { action: "verify", reference: orderReference }, other))).status, 200);
  assert.equal((await orderShop.get()).get("status"), "live");
  await db.doc(`billingLimits/${other}`).delete();
  const paused = await routes.POST(request("/api/billing", { action: "initialize", plan: "eazy-order" }, other));
  const pausedReference = new URL((await paused.json()).url).pathname.slice(1);
  await orderShop.update({ status: "paused" });
  assert.equal((await routes.POST(request("/api/billing", { action: "verify", reference: pausedReference }, other))).status, 200);
  assert.equal((await orderShop.get()).get("status"), "paused");
  await orderShop.update({ status: "draft" });
  await db.doc(`businessApprovals/${other}`).delete();
  assert.equal((await approvals.POST(request("/api/admin/approvals", { ownerId: other }, "fixture-founder"))).status, 200);
  assert.equal((await orderShop.get()).get("status"), "live");
  const founderWeb = browser("fixture-founder", true);
  for (const state of ["flagged", "blocked"]) {
    const hold = client.doc(founderWeb, `businessModeration/${other}`);
    await db.doc(`billingLimits/${other}`).delete();
    const attempt = await routes.POST(request("/api/billing", { action: "initialize", plan: "eazy-order" }, other));
    const heldReference = new URL((await attempt.json()).url).pathname.slice(1);
    await client.setDoc(hold, { state, updatedBy: "fixture-founder", updatedAt: client.serverTimestamp() });
    assert.equal(await publicStore.findPublishedShop(`${slug}-other`), null);
    await orderShop.update({ status: "draft" });
    assert.equal((await routes.POST(request("/api/billing", { action: "verify", reference: heldReference }, other))).status, 200);
    assert.equal((await orderShop.get()).get("status"), "draft");
    assert.equal((await builder.POST(request("/api/website", { action: "publish", revision: 1 }, other))).status, 403);
    await assert.rejects(client.updateDoc(client.doc(founderWeb, `businesses/${other}`), { status: "live", updatedAt: client.serverTimestamp() }), { code: "permission-denied" });
    await client.deleteDoc(hold);
    await orderShop.update({ status: "live" });
  }
  console.log("PASS Paystack configuration, activation, tampering, signatures, duplicate deliveries, renewal and moderation holds");

  const updatedSite = { ...site, colour: "#178443" };
  assert.equal((await builder.POST(request("/api/website", { action: "save", revision: 1, site: updatedSite }, uid))).status, 200);
  assert.equal((await publicStore.findPublishedShop(slug)).site.colour, site.colour);
  assert.equal((await builder.POST(request("/api/website", { action: "publish", revision: 2 }, uid))).status, 200);
  assert.equal((await publicStore.findPublishedShop(slug)).site.pages.length, 6);
  assert.equal((await publicStore.findPublishedShop(slug)).site.colour, updatedSite.colour);
  await shop.update({ status: "paused" });
  assert.equal(await publicStore.findPublishedShop(slug), null);
  await shop.update({ status: "live" });
  await Promise.all((await subscription.collection("payments").get()).docs.map((item) => item.ref.delete()));
  await subscription.set({ payment: { startsAt: Timestamp.fromMillis(0), expiresAt: Timestamp.fromMillis(1) } });
  assert.equal(await publicStore.findPublishedShop(slug), null);
  assert.equal((await builder.GET(request("/api/website", undefined, uid))).status, 200);
  assert.equal((await builder.POST(request("/api/website", { action: "publish", revision: 2 }, uid))).status, 403);
  console.log("PASS Eazy Plus private draft access, page limits, media isolation, revision races, paid publishing, pause and expiry");

  const magic = load("lib/magic/policy.ts");
  const yearStart = Date.now() - 1000;
  await subscription.set({ payment: { startsAt: Timestamp.fromMillis(yearStart), expiresAt: Timestamp.fromMillis(yearStart + 100_000) } });
  const attempts = await Promise.allSettled([magic.reserveMagic(uid, { action: "website", brief: "Website" }), magic.reserveMagic(uid, { action: "website", brief: "Website" })]);
  assert.equal(attempts.filter((attempt) => attempt.status === "fulfilled").length, 1);
  const reservation = attempts.find((attempt) => attempt.status === "fulfilled").value;
  assert.equal(await magic.finishMagic(reservation), 2);
  const usage = db.doc(`magicUsage/${uid}`);
  await usage.update({ retryAt: 0 });
  const writing = load("app/api/eazy-magic/route.ts");
  const edit = { action: "writing", operation: "correct", target: "headline", text: "Handmade bag with two pocktes." };
  assert.equal((await writing.POST(request("/api/eazy-magic", { ...edit, operation: "other" }, uid))).status, 400);
  assert.equal((await writing.POST(request("/api/eazy-magic", edit, other))).status, 403);
  writingSuggestion = "Handmade bags for ₦500.";
  assert.equal((await writing.POST(request("/api/eazy-magic", edit, uid))).status, 422);
  assert.equal((await usage.collection("years").doc(reservation.year).get()).get("successes"), 1);
  await usage.update({ retryAt: 0 });
  writingSuggestion = "Handmade bag with two pockets.";
  const suggestion = await writing.POST(request("/api/eazy-magic", edit, uid));
  assert.equal(suggestion.status, 200);
  assert.deepEqual((await suggestion.json()).suggestion, { action: "writing", text: "Handmade bag with two pockets." });
  await usage.collection("years").doc(reservation.year).set({ successes: 3 });
  await assert.rejects(magic.reserveMagic(uid, { action: "website", brief: "Website" }), { status: 429 });
  const day = new Date().toISOString().slice(0, 10);
  await db.doc(`customAiUsage/${day}`).delete();
  const custom = load("app/api/custom-brief/route.ts");
  const brief = { business: "Ada Studio", project: "A portfolio", pages: "Home, Contact", features: "" };
  const customRequests = await Promise.all([custom.POST(request("/api/custom-brief", { brief, contactField: "" })),
    custom.POST(request("/api/custom-brief", { brief, contactField: "" }))]);
  assert.deepEqual(customRequests.map((response) => response.status).sort(), [200, 429]);
  assert.equal(aiCalls, 1);
  console.log("PASS contextual writing validation, plan limits, concurrent merchant AI usage and public AI spending reservation");
} finally {
  globalThis.fetch = originalFetch;
  await Promise.all(clients.map(deleteClient));
  await deleteApp(app);
}
