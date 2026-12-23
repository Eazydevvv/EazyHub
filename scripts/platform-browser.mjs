import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { setTimeout as wait } from "node:timers/promises";
const requirePackage = createRequire(import.meta.url);
const { combinedEnv } = requirePackage("@next/env").loadEnvConfig(process.cwd(), false, { info() {}, error() {} });
console.log("Local configuration", {
 testCheckout: Boolean((combinedEnv.PAYSTACK_TEST_SECRET_KEY || combinedEnv.PAYSTACK_SECRET_KEY)?.startsWith("sk_test_") &&
   combinedEnv.PAYSTACK_TEST_PROJECT_ID && combinedEnv.PAYSTACK_TEST_PROJECT_ID === combinedEnv.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
   combinedEnv.EAZYHUB_APP_ORIGIN),
 openAi: Boolean(combinedEnv.OPENAI_API_KEY && combinedEnv.OPENAI_MODEL),
 publicAiBudget: Boolean(combinedEnv.EAZY_CUSTOM_AI_DAILY_USD_MICROS),
});
const root='.next';
let traces=0;
function checkFiles(dir){
 for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
  const file=path.join(dir,entry.name);
  if(entry.isDirectory()&&entry.name!=='cache')checkFiles(file);
  else if(entry.name.endsWith('.nft.json')){
   traces++;
   const entries=JSON.parse(fs.readFileSync(file,'utf8')).files??[];
   assert.equal(entries.some(p=>/(?:^|\/)firebase-admin\/eazyhub-admin\.json|\/(?:service-account|application_default_credentials)[^/]*\.json|(?:^|\/)\.env\.local$/i.test(p.replace(/\\/g,'/'))),false);
  }
 }
}
checkFiles(root);
assert.ok(traces>0);
console.log('PASS: no local admin key or .env.local in Next production file traces.');
const origin='http://127.0.0.1:44773';
const edgePort='http://127.0.0.1:44774';
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','44773'],{windowsHide:true,stdio:'ignore'});
const browserPath = process.env.EAZY_BROWSER_PATH || (process.platform === 'win32' ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' : '/usr/bin/chromium');
const browser=spawn(browserPath,[
 ...(process.platform === 'linux' ? ['--no-sandbox'] : []),
 '--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=44774',
 '--user-data-dir='+fs.mkdtempSync(path.join(os.tmpdir(),'eazyhub-design-')), 'about:blank',
],{windowsHide:true,stdio:'ignore'});
let socket;
const watchdog=setTimeout(()=>{browser.kill();server.kill();console.error('Browser smoke timed out');process.exit(1);},90000);
async function until(label,check){
 for(let i=0;i<140;i++){try{const result=await check();if(result)return result;}catch{}await wait(190);}
 throw new Error('Timed out: '+label);
}
async function main(){
 await until('server start',async()=>(await fetch(origin+'/')).ok);
 assert.equal((await fetch(origin+'/api/eazy-magic',{method:'POST'})).status,401);
 assert.equal((await fetch(origin+'/api/admin/owners',{method:'POST'})).status,401);
 const tab=await until('Edge startup',async()=>(await(await fetch(edgePort+'/json/list')).json()).find(x=>x.type==='page'));
 socket=new WebSocket(tab.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});});
 let nextId=0;
 const requests=new Map();
 const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++nextId;requests.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
 socket.addEventListener('message',({data})=>{
  const response=JSON.parse(data);if(!response.id)return;
  const callbacks=requests.get(response.id);requests.delete(response.id);
  if(response.error)callbacks.reject(new Error(response.error.message));else callbacks.resolve(response.result);
 });
 const run=async expression=>{
  const output=await send('Runtime.evaluate',{expression,returnByValue:true});
  if(output.exceptionDetails) throw new Error('Browser expression failed');
  return output.result.value;
 };
 const open=(url)=>send('Page.navigate',{url:origin+url});
 const text=(value)=>until(value,()=>run('document.body?.innerText.includes('+JSON.stringify(value)+')'));
 await send('Emulation.setDeviceMetricsOverride',{width:360,height:820,deviceScaleFactor:1,mobile:true});
 await open('/');
 await text('Choose a look that suits what you sell.');
 await text('₦10,000');
 const care = await run('document.querySelector(".landing-support")?.href');
 assert.equal(new URL(care).pathname, "/2348073042250");
 assert.match(new URL(care).searchParams.get("text"), /getting started/);
 await text('Eazy Custom');
 await open('/pricing/custom');
 await text('Project details');
 assert.equal(await run('document.documentElement.scrollWidth <= 360'),true);
 await until('inquiry hydration',()=>run('Object.keys(document.querySelector("form textarea")).some(k=>k.startsWith("__reactProps"))'));
 await send('Runtime.evaluate',{expression:`for(const [index,value] of ['Ada Studio','A portfolio site'].entries()){const input=document.querySelectorAll('form textarea')[index];Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}));}`});
 const review = await until('manual inquiry ready',()=>run('!document.querySelector("form button[type=submit]").disabled'));
 assert.equal(review,true);
 await run('document.querySelector("form button[type=submit]").click()');
 await until('editable manual brief',()=>run('document.querySelector("section textarea")?.value==="Ada Studio"'));
 const briefLink = await run('Array.from(document.querySelectorAll("a")).find(a=>a.textContent.includes("Open brief in WhatsApp"))?.href');
 assert.equal(new URL(briefLink).pathname, "/2348073042250");
 assert.match(new URL(briefLink).searchParams.get("text"), /Ada Studio/);
 await open('/');
 await text('₦10,000');
 assert.equal(await run('document.documentElement.scrollWidth <= 360'),true);
 assert.equal(await run('document.querySelectorAll(".landing-design-example").length'),4);
 await open('/demo');
 await text('Classic Everyday Tee');
 assert.equal(await run('document.documentElement.scrollWidth <= 360'),true);
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 for (const width of [360,768,1280]) {
  await send('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:1,mobile:width===360});
  for (const [hero,persona] of [['full','minimal'],['split','bold'],['centered','vibrant'],['overlay','luxury']]) {
   const layout=await run(`(()=>{const shop=document.querySelector('.shopfront');shop.dataset.hero='${hero}';shop.dataset.personality='${persona}';shop.dataset.motion='true';shop.style.setProperty('--cover-fit','contain');shop.style.setProperty('--cover-position','25% 75%');const image=shop.querySelector('.shop-hero img');const copy=shop.querySelector('.shop-hero-copy');return [getComputedStyle(image).objectFit,getComputedStyle(image).objectPosition,getComputedStyle(shop.querySelector('.shop-hero-action')).transitionDuration,document.documentElement.scrollWidth,image.getBoundingClientRect().left,copy.getBoundingClientRect().left]})()`);
   assert.deepEqual(layout.slice(0,3),['contain','25% 75%','0s']);
   assert.ok(layout[3]<=width);
   if(hero==='split'&&width===1280) assert.ok(layout[4]>layout[5]);
  }
 }
 await until('demo hydration',()=>run('Array.from(document.querySelectorAll(".shop-product button")).some(b=>Object.keys(b).some(k=>k.startsWith("__reactProps")))'));
 const click=(s)=>run('document.querySelector('+JSON.stringify(s)+').click()');
 await click('.shop-product .shop-sizes button');
 await click('.shop-product .shop-add');
 await until('shopping bag',()=>run('Boolean(document.querySelector("dialog.shop-bag[open]"))'));
 await run('window.open=(url)=>{window.orderUrl=url}');
 await click('.shop-bag .shop-primary');
 const whatsapp=await until('WhatsApp handoff',()=>run('window.orderUrl'));
 assert.equal(new URL(whatsapp).hostname,'wa.me');
 assert.notEqual(new URL(whatsapp).pathname, "/2348073042250");
 assert.match(new URL(whatsapp).searchParams.get('text'),/Classic Everyday Tee/);
 assert.ok(new URL(whatsapp).searchParams.get('text').includes(origin+'/demo'));
 for (const [legacy, tab] of [["settings", "business"], ["design", "design"], ["preview", "preview"]]) {
  const response = await fetch(origin+`/dashboard/${legacy}`, {redirect: "manual"});
  assert.equal(response.status, 307);
  assert.match(response.headers.get("location"), new RegExp(`/dashboard/website\\?tab=${tab}$`));
 }
 await open('/dashboard/website?tab=preview');
 await until('My Website login gate',()=>run('location.pathname==="/login"'));
 await send('Emulation.setDeviceMetricsOverride',{width:360,height:820,deviceScaleFactor:1,mobile:true});
 await open('/signup');
 await until('signup form',()=>run('Boolean(document.querySelector(".merchant-auth-card form"))'));
 assert.equal(await run('document.documentElement.scrollWidth <= 360'),true);
 await open('/login');
 await until('login form',()=>run('location.pathname==="/login" && Boolean(document.querySelector(".merchant-auth-card form"))'));
 assert.equal(await run('document.documentElement.scrollWidth <= 360'),true);
 assert.equal((await fetch(origin+'/api/website')).status,401);
 assert.equal((await fetch(origin+'/api/billing')).status,401);
 assert.equal((await fetch(origin+'/api/admin/website')).status,401);
 assert.equal((await fetch(origin+'/api/images?kind=product',{method:'POST'})).status,401);
 assert.equal((await fetch(origin+'/api/billing/webhook',{method:'POST',body:'{}'})).status,401);
 const callback = await fetch(origin+'/api/billing/callback?reference=eazy-'+ 'a'.repeat(32), {redirect:'manual'});
 assert.equal(callback.status,303);
 assert.match(callback.headers.get('location'), /^\/dashboard\/billing\?reference=/);
 const headers = (await fetch(origin+'/')).headers;
 assert.equal(headers.get('x-content-type-options'),'nosniff');
 assert.equal(headers.get('x-frame-options'),'DENY');
 console.log('PASS mobile landing/account forms, Customer Care handoffs, inquiry review, hero layouts at 360/768/1280px, reduced motion, demo checkout and compatible navigation.');
}
main().then(()=>{clearTimeout(watchdog);socket?.close();browser.kill();server.kill();process.exit(0);},
error=>{console.error(error.message);clearTimeout(watchdog);socket?.close();browser.kill();server.kill();process.exit(1);});
