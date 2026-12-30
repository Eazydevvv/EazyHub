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
  EAZYHUB_APP_ORIGIN: "http://localhost:4000", EAZY_MAGIC_ENABLED: "true", OPENAI_API_KEY: "test-fixture",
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
    if (data.metadata.capacity) assert.equal(data.amount, data.metadata.capacity * 20_000);
    else assert.ok((data.metadata.plan === "eazy-plus" ? [3_500_000, 1_200_000] : [1_000_000, 1_500_000, 600_000]).includes(data.amount));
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
      founderAuth: () => ({ listUsers: async () => ({users:[{},{}]}), getUser: async () => ({metadata:{creationTime:new Date().toISOString()}}), verifyIdToken: async (token) => ({ uid: token, email: `${token}@example.test`, founder: token === "fixture-founder" }) }),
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
  const visits = load("app/api/launch-visit/route.ts");
  const report = load("app/api/admin/metrics/route.ts");
  const entry = { id:"abc1".repeat(8),consent:true,source:"instagram",action:"visit" };
  const headers = {origin:"http://localhost:4000","sec-fetch-site":"same-origin"};
  assert.equal((await report.GET(request("/api/admin/metrics"))).status,401);
  assert.equal((await report.GET(request("/api/admin/metrics",undefined,other))).status,403);
  assert.equal((await visits.POST(request("/api/launch-visit",entry))).status,403);
  for (const action of ["visit","visit","signup","signup"]) {
    assert.equal((await visits.POST(request("/api/launch-visit",{...entry,action},uid,headers))).status,204);
  }
  const rows = await (await report.GET(request("/api/admin/metrics",undefined,"fixture-founder"))).json();
  assert.equal(rows.rows[0].visitors,1);
  assert.equal(rows.rows[0].registrations,1);
  assert.equal(rows.accounts,2);
  assert.equal(rows.gross,0);
  assert.equal(rows.available,100);
  const stats=load("lib/launch-metrics.ts").totals("test",[
    {uid,amount:1000000,status:"paid",mode:"test"},
    {uid,amount:600000,status:"paid",mode:"test"},
    {uid,amount:700000,status:"paid",mode:"live"},
    {uid,amount:700000,status:"review",mode:"test"},
  ],new Map([[uid,"instagram"]]),{instagram:1},new Set([uid,other]),new Set());
  assert.equal(stats.gross,1600000);
  assert.equal(stats.buyers,1);
  assert.equal(stats.unpaid,1);
  assert.equal(stats.rows[0].paid,1);
  console.log("PASS campaign deduplication, founder-only report, revenue and mode isolation");
  const shop = db.doc(`businesses/${uid}`);
  const subscription = db.doc(`businessSubscriptions/${uid}`);
  await shop.set(business(uid, slug, "eazy-plus"));
  await db.doc(`businesses/${other}`).set(business(other, `${slug}-other`, "eazy-order"));
  const web = browser(uid);
  const cssDesign = { personality: "bold", typography: "display", layout: "grid", hero: "split", coverFit: "contain", focusX: 25, focusY: 100, motion: true };
  await client.updateDoc(client.doc(web, `businesses/${uid}`), { design: cssDesign, updatedAt: client.serverTimestamp() });
  await assert.rejects(client.updateDoc(client.doc(web, `businesses/${uid}`), { design: { ...cssDesign, focusY: 101 }, updatedAt: client.serverTimestamp() }), { code: "permission-denied" });
  const studio = {headingFont:"script",gridMode:"rail",mobileX:85,dim:10,showAbout:false,order:["products","hero"],hidden:["delivery"],reviews:"Nice",featured:["item"],slides:[{cloud:"test",publicId:"eazyhub/"+uid+"/cover/"+"f".repeat(32)}]};
  const saveStudio = (value) => client.updateDoc(client.doc(web, "businesses/"+uid), { design:{...cssDesign,studio:value},updatedAt:client.serverTimestamp() });
  await assert.rejects(saveStudio(studio),{code:"permission-denied"});
  const schema = load("lib/shop-design.ts");
  const full = { ...studio, ...Object.fromEntries(Object.entries(schema.studioChoices).map(([key,options])=>[key,Object.keys(options)[0]])),
    ...Object.fromEntries(schema.studioColourFields.map(k=>[k,"#e5fada"])),...Object.fromEntries(schema.studioToggleFields.map(k=>[k,true])),
    mobileY:60,announcement:"New",faq:"When | Now",delivery:"Here",featured:["a","b","c","d"],slides:[...studio.slides,...studio.slides]};
  const handler=load("app/api/studio/route.ts");
  const send=(studio,extra={},token=other)=>handler.POST(request("/api/studio",{design:{...cssDesign,studio},...extra},token));
  const slides=full.slides.map(a=>({...a,publicId:a.publicId.replace(uid,other)}));
  const ready={...full,slides};
  assert.equal((await send(ready)).status,200);
  assert.equal((await send(full)).status,400);
  assert.equal((await send(ready,{status:"live"})).status,400);
  assert.equal((await send(ready,{},null)).status,401);
  assert.equal((await send({...ready,dim:101})).status,400);
  const studioClient=browser(other);
  await client.updateDoc(client.doc(studioClient,"businesses/"+other),{description:"Edited after studio save",updatedAt:client.serverTimestamp()});
  assert.equal((await db.doc("businesses/"+other).get()).get("design.studio.dim"),10);

  console.log("PASS full studio");

  for (const invalid of [{dim:101},{hidden:["products"]},{unknown:true},{order:["hero","hero"]},{slides:[{cloud:"test",publicId:"eazyhub/"+other+"/cover/"+"f".repeat(32)}]}]) {
    await assert.rejects(saveStudio(invalid),{code:"permission-denied"});
  }
  await assert.rejects(client.updateDoc(client.doc(web,"businesses/"+other),{design:cssDesign,updatedAt:client.serverTimestamp()}),{code:"permission-denied"});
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
  Object.assign(process.env, { PAYSTACK_MODE: "live", PAYSTACK_SECRET_KEY: "sk_live_fixture", PAYSTACK_LIVE_PROJECT_ID: project });
  assert.ok(paystackConfiguration().issues.includes("test-live-project-overlap"));
  delete process.env.PAYSTACK_LIVE_PROJECT_ID;
  assert.ok(paystackConfiguration().issues.includes("missing-live-project"));
  Object.assign(process.env, { PAYSTACK_MODE: "test" });
  delete process.env.PAYSTACK_SECRET_KEY;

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
  async function expireHosting(owner) {
    const ref = db.doc(`businessSubscriptions/${owner}`);
    const window = { startsAt: Timestamp.fromMillis(Date.now()-86400000), expiresAt: Timestamp.fromMillis(Date.now()-1000) };
    await ref.update({"payment.startsAt":window.startsAt,"payment.expiresAt":window.expiresAt});
    for(const doc of (await ref.collection("payments").get()).docs) await doc.ref.update(window);
  }
  assert.equal((await routes.POST(request("/api/billing", {action:"initialize",plan:"eazy-plus"}, uid))).status,409);
  await expireHosting(uid);
  const renewal = await routes.POST(request("/api/billing", { action: "initialize", plan: "eazy-plus" }, uid));
  const renewedReference = new URL((await renewal.json()).url).pathname.slice(1);
  await routes.POST(request("/api/billing", { action: "verify", reference: renewedReference }, uid));
  assert.ok((await subscription.get()).get("payment.startsAt").toMillis() < firstExpiry);
  const orderShop = db.doc(`businesses/${other}`);
  const order = await routes.POST(request("/api/billing", { action: "initialize", plan: "eazy-order" }, other));
  assert.equal(order.status, 200);
  const orderReference = new URL((await order.json()).url).pathname.slice(1);
  assert.equal((await routes.POST(request("/api/billing", { action: "verify", reference: orderReference }, other))).status, 200);
  assert.equal((await orderShop.get()).get("status"), "live");
  await db.doc(`billingLimits/${other}`).delete();
  assert.equal((await routes.POST(request("/api/billing",{action:"initialize",plan:"eazy-order"},other))).status,409);
  await expireHosting(other);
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
    await expireHosting(other);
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
  const { CHRISTMAS_OFFER_PRICE, ORDER_REGULAR_PRICE } = load("lib/plans.ts");
  assert.equal(drafts.get(orderReference).amount, CHRISTMAS_OFFER_PRICE);
  const launch = load("lib/launch-offer.ts");
  const offerRef = db.doc(launch.offerPath("test"));
  const oldOffer = await offerRef.get();
  assert.deepEqual(oldOffer.get("paid"), [other]);
  assert.equal(launch.offerPath("live") === launch.offerPath("test"), false);
  const almost = { paid: Array.from({ length: 99 }, (_, i) => `fixture-claimed-${i}`), holds: [] };
  await offerRef.set(almost);
  const contenders = [uid + "-one", uid + "-two"];
  for (const owner of contenders) await db.doc(`businesses/${owner}`).set(business(owner, owner, "eazy-order"));
  const race = await Promise.all(contenders.map(owner => routes.POST(request("/api/billing",
    {action:"initialize",plan:"eazy-order",displayedAmount: CHRISTMAS_OFFER_PRICE},owner))));
  assert.deepEqual(race.map(r => r.status).sort(),[200,409]);
  const winner = race.findIndex(r => r.status === 200);
  const finalRef = new URL((await race[winner].json()).url).pathname.slice(1);
  const pending = (await offerRef.get()).data();
  assert.equal(pending.paid.length,99);
  assert.equal(pending.holds.length,1);
  assert.equal(launch.holidayQuote(launch.ledger(pending)).available,0);
  assert.equal(launch.holidayQuote(launch.ledger(pending, pending.holds[0].until+1)).available,1);
  const verifyLast = () => routes.POST(request("/api/billing",{action:"verify",reference:finalRef},contenders[winner]));
  assert.equal((await (await verifyLast()).json()).status,"paid");
  assert.equal((await (await verifyLast()).json()).status,"paid");
  const maxed = (await offerRef.get()).data();
  assert.equal(maxed.paid.length,100);
  assert.equal(maxed.holds.length,0);
  console.log("PASS simultaneous final spot, expired reservation, repeat verification and isolated mode paths");
  const after = `${uid}-regular`;
  await db.doc(`businesses/${after}`).set(business(after, `${slug}-regular`, "eazy-order"));
  const offerRoute = load("app/api/launch-spots/route.ts");
  const previousOrigin = process.env.EAZYHUB_APP_ORIGIN;
  const previousVercel = process.env.VERCEL;
  process.env.VERCEL="1";
  process.env.EAZYHUB_APP_ORIGIN="http://localhost:3000";
  assert.ok(paystackConfiguration().issues.includes("invalid-origin"));
  assert.equal((await offerRoute.GET()).status,200);
  const bill = await routes.GET(request("/api/billing",undefined,other));
  assert.equal(bill.status,200);
  assert.equal((await bill.json()).ready,false);
  process.env.EAZYHUB_APP_ORIGIN="https://example.com";
  assert.equal(paystackConfiguration().issues.length,0);
  process.env.PAYSTACK_TEST_PROJECT_ID="wrong";
  assert.equal((await offerRoute.GET()).status,503);
  process.env.PAYSTACK_TEST_PROJECT_ID=project;
  process.env.EAZYHUB_APP_ORIGIN=previousOrigin;
  if(previousVercel===undefined)delete process.env.VERCEL;else process.env.VERCEL=previousVercel;
  console.log("PASS correct ledger selection, protected checkout and hosted callback");

  const closed = await (await offerRoute.GET()).json();
  assert.equal(closed.active, false);
  assert.equal(closed.price, ORDER_REGULAR_PRICE);
  const regularBilling = await (await routes.GET(request("/api/billing", undefined, after))).json();
  assert.equal(regularBilling.prices["eazy-order"], ORDER_REGULAR_PRICE);
  assert.equal((await routes.POST(request("/api/billing", { action: "initialize", plan: "eazy-order", displayedAmount: CHRISTMAS_OFFER_PRICE }, after))).status, 409);
  const startRegular = () => routes.POST(request("/api/billing", { action: "initialize", plan: "eazy-order", displayedAmount: ORDER_REGULAR_PRICE }, after));
  const regular = await startRegular();
  assert.equal(regular.status, 200);
  const regularReference = new URL((await regular.json()).url).pathname.slice(1);
  assert.equal(drafts.get(regularReference).amount, ORDER_REGULAR_PRICE);
  await db.doc(`billingLimits/${after}`).delete(); // simulate abandoned checkout beyond the hold
  const secondRegular = await startRegular();
  assert.equal(secondRegular.status, 200);
  const secondReference = new URL((await secondRegular.json()).url).pathname.slice(1);
  const verifyRegular = ref => routes.POST(request("/api/billing", { action: "verify", reference: ref }, after));
  assert.equal((await (await verifyRegular(regularReference)).json()).status, "paid");
  assert.equal((await (await verifyRegular(secondReference)).json()).status, "review");
  assert.equal((await db.doc(`businessSubscriptions/${after}`).collection("payments").get()).size, 1);
  assert.deepEqual((await offerRef.get()).data(), maxed);
  const regularAfter = await (await routes.GET(request("/api/billing", undefined, after))).json();
  assert.equal(regularAfter.prices["eazy-order"], 600_000);
  if (oldOffer.exists) await offerRef.set(oldOffer.data()); else await offerRef.delete();
  console.log("PASS Christmas sold-out rollover, stale-price rejection, regular setup, renewal price and late duplicate review");
  // Annual product entitlements are independent from subscription and launch capacity.
  const orderWeb = studioClient;
  const capRef = db.doc(`productCapacity/${other}`);
  const orderProduct = (id) => client.doc(orderWeb, `businesses/${other}/products/${id}`);
  await assert.rejects(client.setDoc(client.doc(orderWeb, `productCapacity/${other}`),
    { limit: 100, expiresAt: client.Timestamp.fromMillis(Date.now() + 1e9) }), { code: "permission-denied" });
  await assert.rejects(client.getDocFromServer(client.doc(web, `productCapacity/${other}`)), { code: "permission-denied" });
  await assert.rejects(client.setDoc(orderProduct("slot-11"), product), { code: "permission-denied" });
  await db.doc(`billingLimits/${other}`).delete();
  assert.equal((await routes.POST(request("/api/billing", { action: "initialize-capacity", capacity: 999 }, other))).status, 400);
  assert.equal((await routes.POST(request("/api/billing", { action: "initialize-capacity", capacity: 20 }, uid))).status, 403);
  const orderSub = db.doc(`businessSubscriptions/${other}`);
  const previousEnd = (await orderSub.get()).get("payment.expiresAt").toMillis();
  const countBefore = (await orderSub.collection("payments").get()).size;
  const startCapacity = () => routes.POST(request("/api/billing", { action: "initialize-capacity", capacity: 20, displayedAmount: 400_000, amount: 1 }, other));
  const attemptsCapacity = await Promise.all([startCapacity(), startCapacity()]);
  assert.equal(attemptsCapacity.filter(r => r.status === 200).length, 1);
  const capCheckout = attemptsCapacity.find(r => r.status === 200);
  const capReference = new URL((await capCheckout.json()).url).pathname.slice(1);
  assert.equal(drafts.get(capReference).amount, 400_000);
  assert.equal((await capRef.get()).exists, false);
  assert.equal((await routes.POST(request("/api/billing", { action: "verify", reference: capReference }, uid))).status, 404);
  tampered = true;
  assert.equal((await routes.POST(request("/api/billing", { action: "verify", reference: capReference }, other))).status, 409);
  assert.equal((await capRef.get()).exists, false);
  tampered = false;
  const verifyCap = () => routes.POST(request("/api/billing", { action: "verify", reference: capReference }, other));
  assert.deepEqual((await Promise.all([verifyCap(), verifyCap()])).map(r => r.status), [200, 200]);
  assert.equal((await capRef.get()).get("limit"), 30);
  assert.equal((await capRef.collection("payments").get()).size, 1);
  assert.equal((await orderSub.get()).get("payment.expiresAt").toMillis(), previousEnd);
  assert.equal((await orderSub.collection("payments").get()).size, countBefore);
  await client.setDoc(orderProduct("slot-30"), product);
  await client.setDoc(orderProduct("slot-20"), product);
  for (const invalid of ["slot-31", "slot-020", "slot-100", "other-id"]) {
    await assert.rejects(client.setDoc(orderProduct(invalid), product), { code: "permission-denied" });
  }
  assert.equal((await publicStore.findPublishedShop(`${slug}-other`)).products.length, 2);
  const capacityBilling = await (await routes.GET(request("/api/billing", undefined, other))).json();
  assert.equal(capacityBilling.capacity.limit, 30);
  assert.ok(capacityBilling.payments.some(p => p.reference === capReference && p.capacity === 20));
  await db.doc(`billingLimits/${other}`).delete();
  const add = (capacity,displayedAmount) => routes.POST(request("/api/billing",{action:"initialize-capacity",capacity,displayedAmount},other));
  assert.equal((await add(20,200_000)).status,409);
  assert.equal((await add(80,1600_000)).status,409);
  const extra = await add(10,200_000);
  const extraRef = new URL((await extra.json()).url).pathname.slice(1);
  await routes.POST(request("/api/billing",{action:"verify",reference:extraRef},other));
  assert.equal((await capRef.get()).get("limit"),40);
  const past = Timestamp.fromMillis(Date.now()-1000);
  const future = Timestamp.fromMillis(Date.now()+1e8);
  await capRef.update({blocks:[future,past,past]});
  assert.equal((await (await routes.GET(request("/api/billing",undefined,other))).json()).capacity.limit,20);
  await assert.rejects(client.setDoc(orderProduct("slot-21"),product),{code:"permission-denied"});
  await capRef.set({limit:20,mode:"test",expiresAt:future});
  assert.equal((await (await routes.GET(request("/api/billing",undefined,other))).json()).capacity.limit,30);
  await client.setDoc(orderProduct("slot-29"),product);
  await capRef.update({ expiresAt: past });
  assert.equal((await publicStore.findPublishedShop(`${slug}-other`)).products.length, 0);
  assert.equal((await client.getDocFromServer(orderProduct("slot-20"))).exists(), true);
  await assert.rejects(client.setDoc(orderProduct("slot-12"), product), { code: "permission-denied" });
  await capRef.update({ limit: 50, expiresAt: Timestamp.fromMillis(Date.now() + 1e9) });
  await client.setDoc(orderProduct("slot-50"), product);
  await assert.rejects(client.setDoc(orderProduct("slot-51"), product), { code: "permission-denied" });
  await capRef.update({ limit: 100 });
  await client.setDoc(orderProduct("slot-100"), product);
  await assert.rejects(client.setDoc(orderProduct("slot-101"), product), { code: "permission-denied" });
  console.log("PASS verified product capacity, spoofed amounts, cross-tenant access, concurrent checkout and expiry");
  const { reserveImageUpload, reservePaymentVerification } = load("lib/request-limits.ts");
  const now = Date.now();
  const uploadLimit = db.doc(`imageUploadLimits/${other}`);
  await uploadLimit.set({ window: Math.floor(now / 600_000), day: Math.floor(now / 86_400_000), count: 29, daily: 29 });
  assert.deepEqual((await Promise.all([reserveImageUpload(other, now), reserveImageUpload(other, now)])).sort(), ["allowed", "limited"]);
  await assert.rejects(client.setDoc(client.doc(orderWeb, `imageUploadLimits/${other}`), { count: 0 }), { code: "permission-denied" });
  const verificationLimit = db.doc(`paymentVerificationLimits/${other}`);
  await verificationLimit.set({ window: Math.floor(now / 60_000), count: 19 });
  assert.deepEqual((await Promise.all([reservePaymentVerification(other, now), reservePaymentVerification(other, now)])).sort(), [false, true]);
  console.log("PASS server-enforced upload and payment verification rate limits");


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
