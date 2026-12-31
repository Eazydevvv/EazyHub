import assert from "node:assert/strict";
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
Object.assign(process.env,{NEXT_PUBLIC_FIREBASE_PROJECT_ID:project,PAYSTACK_MODE:"test",PAYSTACK_TEST_PROJECT_ID:project});
const pushes=[];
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
    if (name.endsWith("firebase-admin") && name !== "firebase-admin") return {
      adminFirestore: () => db,
      founderAuth: () => ({ listUsers: async () => ({users:[{},{}]}), getUser: async () => ({metadata:{creationTime:new Date().toISOString()}}), verifyIdToken: async (token) => ({ uid: token, email: `${token}@example.test`, founder: token === "fixture-founder" }) }),
    };
    if (name.startsWith("@/")) return load(`${name.slice(2)}.ts`);
    if (name.startsWith(".")) return load(resolve(dirname(absolute), `${name}.ts`));
    if(name==="firebase-admin/messaging")return {getMessaging:()=>({send:async message=>pushes.push(message)})};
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
  const {POST}=load("app/api/orders/route.ts");
  const api=(action,body={},who)=>POST(request("/api/orders",{action,...body},who));
  const ref=db.doc(`businesses/${uid}`);
  await ref.set({...business(uid,slug,"eazy-order"),status:"live"});
  const now=Date.now();
  await db.doc("businessSubscriptions/"+uid).set({payment:{startsAt:Timestamp.fromMillis(now-1000),expiresAt:Timestamp.fromMillis(now+8e6)}});
  const product={name:"Sneakers",category:"Fashion",priceKobo:2500000,available:true,sizes:["42"],description:"",images:[],createdAt:Timestamp.now()};
  await ref.collection("products").doc("slot-01").set(product);
  const id=crypto.randomUUID().replaceAll("-","");
  const bank={name:"Test bank",holder:"Demo owner",number:"0123456789"};
  const cfg={bank,cod:true,pickup:true,zones:[{name:"Akobo",fee:200000}]};
  assert.equal((await api("save",cfg)).status,401);
  assert.equal((await api("save",cfg,uid)).status,200);
  const publicShop=await load("lib/public-shop.ts").findPublishedShop(slug);
  assert.equal(JSON.stringify(publicShop).includes(bank.number),false);
  const line={id:publicShop.products[0].id,quantity:2,size:"42",price:2500000};
  const order={id,slug,items:[line],method:"Transfer",zone:"area:Akobo",fee:200000,customer:"Test buyer",phone:"08012345678",address:"Test address",note:""};
  assert.equal((await api("place",{...order,fee:1})).status,409);
  assert.equal((await api("place",{...order,items:[{...line,price:1}]})).status,409);
  assert.equal((await api("place",{...order,items:[{...line,size:"43"}]})).status,400);
  assert.equal((await api("place",order)).status,200);
  assert.equal((await api("place",order)).status,200);
  const list=async(owner=uid)=>(await api("list",{},owner)).json();
  assert.equal((await list()).rows.length,1);
  assert.equal((await list(other)).rows.length,0);
  const get=async()=>(await api("track",{id})).json();
  assert.equal((await get()).bank,null);
  await db.doc("storeOrders/"+id).update({internalComment:"seller only"});
  const visible=await get();
  for(const key of ["phone","address","note","customer"]) assert.equal(visible[key],"");
  assert.equal("internalComment" in visible,false);
  assert.equal("owner" in visible,false);
  assert.equal((await api("confirm",{id},other)).status,404);
  assert.equal((await api("confirm",{id},uid)).status,200);
  assert.equal((await get()).bank.number,bank.number);
  assert.equal((await api("report",{id})).status,200);
  assert.equal((await get()).paid,null);
  assert.equal((await api("paid",{id,amount:5200000})).status,401);
  assert.equal((await api("paid",{id,amount:5200000},uid)).status,200);
  assert.equal((await api("paid",{id,amount:5200000},uid)).status,409);
  assert.equal((await api("dispatch",{id},uid)).status,200);
  assert.equal((await api("deliver",{id},uid)).status,200);
  assert.equal((await get()).stage,"Delivered");
  const stats=(await list()).stats;
  assert.equal(stats.revenue,5200000);
  assert.equal(stats.top[0].units,2);
  assert.equal(stats.paid,1);
  const order2={...order,id:crypto.randomUUID().replaceAll("-",""),zone:"quote",fee:null,method:"Upon delivery"};
  assert.equal((await api("place",order2)).status,200);
  assert.equal((await api("confirm",{id:order2.id,fee:40000},uid)).status,200);
  assert.equal((await api("dispatch",{id:order2.id},uid)).status,200);
  assert.equal((await api("cancel",{id:order2.id},uid)).status,200);
  await ref.update({status:"paused"});
  assert.equal((await api("place",{...order,id:crypto.randomUUID().replaceAll("-","")})).status,409);
  const alerts=load("app/api/alerts/route.ts");
  const post=(body,user)=>alerts.POST(request("/api/alerts",body,user));
  const inbox=async user=>(await post({action:"list"},user)).json();
  assert.equal((await post({action:"list"})).status,401);
  assert.equal((await post({action:"list",founder:true},uid)).status,401);
  assert.equal((await post({action:"run"},uid)).status,401);
  assert.equal((await inbox(other)).items.length,0);
  const feed=await inbox(uid);
  assert.equal(feed.items.length,3);
  assert.equal(feed.items.filter(i=>i.title==="Transfer reported").length,1);
  assert.equal((await post({action:"read",ids:feed.items.map(i=>i.id)},uid)).status,200);
  assert.ok((await inbox(uid)).items.every(i=>i.read));
  const device="a".repeat(64),token="b".repeat(120);
  assert.equal((await post({action:"on",device,token,order:"f".repeat(32)})).status,404);
  const guest=await (await post({action:"on",device,token,order:id})).json();
  const box=db.doc("alertBoxes/"+guest.channel);
  const events=await box.collection("items").get();
  assert.equal(events.size,4);
  await (await box.collection("devices").get()).docs[0].ref.update({since:0});
  const worker=load("lib/alerts.ts");
  await worker.reminders(now);
  assert.equal(await worker.reminders(now),0);
  assert.equal((await inbox(uid)).items.filter(i=>i.title==="Hosting expires soon").length,1);
  await worker.flush();
  await worker.flush();
  assert.equal(pushes.length,4);
  for(const sensitive of [bank.number,order.customer,id,order.phone,order.address])assert.ok(!JSON.stringify(pushes).includes(sensitive));
  assert.equal((await post({action:"off",device,order:id})).status,200);
  assert.equal((await box.collection("devices").get()).size,0);
  console.log("PASS alerts, read status, isolation, reminders, private simulated delivery and opt-out");
  const clientDb=browser(other);
  for(const path of [box.path,events.docs[0].ref.path,"storeOrders/"+id,"salesSummary/"+uid,"orderSettings/"+uid]){
    await assert.rejects(client.getDocFromServer(client.doc(clientDb,path)),{code:"permission-denied"});
  }
  console.log("PASS orders, fees, checkout, tracking privacy, seller isolation, manual payment and stats");
} finally {
  await Promise.all(clients.map(deleteClient));
  await deleteApp(app);
}
