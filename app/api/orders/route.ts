import { FieldValue, FieldPath } from "firebase-admin/firestore";
import { adminFirestore } from "@/lib/firebase-admin";
import { readShop } from "@/lib/public-shop";
import { normalizeNigerianPhone, validateShopSlug } from "@/lib/business";
import { defaults, total, type Sale, type Settings, type Stats } from "@/lib/orders";
import { limitedJson, merchantSession, privateJson } from "@/lib/server-request";
import { slotNumber } from "@/lib/product-capacity";
import { randomBytes } from "node:crypto";

import {notice,account,buyer,amountText,schedulePush} from "@/lib/alerts";
type Body=Record<string,unknown>;
class Issue extends Error {constructor(message:string,readonly status=400){super(message)}}
function check(value:unknown,message="Check your details and try again.",status=400):asserts value {
  if(!value) throw new Issue(message,status);
}
function object(value:unknown):Body {
  check(value && typeof value==="object"&&!Array.isArray(value));
  return value as Body;
}
function field(value:unknown,max:number,min=0) {
  check(typeof value==="string"&&value.trim().length>=min&&value.trim().length<=max);
  return value.trim().replace(/\s+/g," ");
}
function fee(value:unknown){
  check(typeof value==="number"&&Number.isSafeInteger(value)&&value>=0&&value<=100000000,"Enter a fee from ₦0 to ₦1,000,000.");
  return value;
}
function settings(b:Body):Settings{
  const bank=b.bank?object(b.bank):null;
  if(bank) check(typeof bank.number==="string"&&/^\d{10}$/.test(bank.number),"Use a 10-digit account number.");
  check(Array.isArray(b.zones)&&b.zones.length<=20,"Add up to 20 delivery areas.");
  const zones=b.zones.map(raw=>{const z=object(raw);return {name:field(z.name,48,1),fee:fee(z.fee)}});
  check(new Set(zones.map(z=>z.name.toLowerCase())).size===zones.length,"Use a different name for each area.");
  return {pickup:b.pickup===true,cod:b.cod===true,zones,bank:bank?{name:field(bank.name,60,2),holder:field(bank.holder,100,2),number:field(bank.number,10,10)}:null};
}
function orderId(id:unknown){
  check(typeof id==="string"&&/^[a-f0-9]{32}$/.test(id),"Invalid order link.");
  return id;
}
function publicView(o:Sale){
  // Private link holders need the receipt, never the buyer's contact details or private notes.
  const {id,ref,store,seller,slug,created,zone,fee,subtotal,method,stage,paid,reported}=o;
  const bank=stage==="Confirmed" && method==="Transfer" && !paid && o.bank
    ? {name:o.bank.name,holder:o.bank.holder,number:o.bank.number} : null;
  const lines=o.lines.map(({id,name,quantity,price,size})=>({id,name,quantity,price,size}));
  return {id,ref,store,seller,slug,created,zone,fee,subtotal,method,stage,paid,reported,bank,lines,
    customer:paid?o.customer:"",phone:"",address:"",note:""} satisfies Sale;
}
async function place(b:Body){
  const db=adminFirestore();
  const slug=field(b.slug,40,3), id=orderId(b.id);
  check(!validateShopSlug(slug));
  const customer=field(b.customer,70,2),phone=normalizeNigerianPhone(field(b.phone,23,10));
  check(phone,"Use a valid Nigerian phone number.");
  const note=field(b.note,250);
  check(Array.isArray(b.items)&&b.items.length>0&&b.items.length<=30,"Choose 1 to 30 items.");
  const items=b.items.map(object);
  const slots=items.map(i=>{
    const slot=field(i.id,85,1).split("-").slice(0,2).join("-");
    check(slotNumber(slot));return slot;
  });
  const ref=db.doc("storeOrders/"+id);
  return db.runTransaction(async tx=>{
    const prev=await tx.get(ref);
    if(prev.exists){
      check(prev.get("slug")===slug && prev.get("phone")===phone,"Start a new order.",409);
      return {id};
    }
    const shop=await readShop(tx,slug,false,[...new Set(slots)]);
    check(shop,"This store is currently closed.",409);
    const seen=new Set<string>();
    const lines=items.map(i=>{
      const p=shop.products.find(v=>v.id===i.id);
      check(p?.available && i.price===p.priceKobo,"The catalogue changed. Refresh the shop and check your bag.",409);
      const size=field(i.size,20);
      check(p.sizes.length?p.sizes.includes(size):size==="","Check your selected size.");
      const key=JSON.stringify([p.id,size]);
      check(!seen.has(key));seen.add(key);
      const quantity=i.quantity;
      check(typeof quantity==="number"&&Number.isInteger(quantity)&&quantity>=1&&quantity<=99);
      return {id:p.id,name:p.name,size,quantity,price:p.priceKobo};
    });
    const c=shop.shop.checkout;
    const pickup=b.zone==="pickup"&&c.pickup;
    const area=c.zones.find(z=>"area:"+z.name===b.zone);
    check(pickup||area||b.zone==="quote","Delivery options changed. Refresh the shop.",409);
    const cost=pickup?0:area?.fee??null;
    check(b.fee===cost,"Delivery price changed. Refresh the shop.",409);
    const method=b.method;
    check(method==="Arrange"||(method==="Transfer"&&c.transfer)||(method==="Upon delivery"&&c.cod),"Choose an available payment option.");
    const now=Date.now();
    const bucket=db.doc("orderLimits/"+shop.owner);
    const limit=await tx.get(bucket);
    const count=limit.get("window")===Math.floor(now/60000)?limit.get("count"):0;
    check(count<40,"Store busy. Please wait a minute.",429);
    const sale:Sale={id,ref:"EH-"+randomBytes(5).toString("hex").toUpperCase(),store:shop.shop.name,slug,
      seller:shop.shop.whatsappNumber,customer,phone,address:pickup?"":field(b.address,220,4),note,lines,
      subtotal:lines.reduce((n,l)=>n+l.price*l.quantity,0),fee:cost,zone:pickup?"Store pickup":area?.name??"Delivery quote",
      created:now,stage:"New",paid:null,method,reported:false,bank:null};
    tx.set(bucket,{window:Math.floor(now/60000),count:count+1});
    tx.create(ref,{...sale,owner:shop.owner});
    notice(tx,account(shop.owner),id+"/place","New order",sale.ref+" · "+amountText(total(sale))+(cost===null?" before delivery":""),"/dashboard/orders");
    tx.set(db.doc("salesSummary/"+shop.owner),{orders:FieldValue.increment(1)},{merge:true});
    return {id};
  });
}

async function update(b:Body,uid?:string){
  const db=adminFirestore(),ref=db.doc("storeOrders/"+orderId(b.id));
  return db.runTransaction(async tx=>{
    const snapshot=await tx.get(ref);
    check(snapshot.exists && (!uid || snapshot.get("owner")===uid),"Order unavailable.",404);
    const data=snapshot.data()!;
    delete data.owner;
    const o=data as Sale;
    if(!uid){
      if(b.action==="report"){
        check(o.stage==="Confirmed"&&!o.paid&&o.method==="Transfer","Payment is not requested.");
        if(!o.reported){
          tx.update(ref,{reported:true});
          notice(tx,account(snapshot.get("owner")),o.id+"/report","Transfer reported",o.ref+" · Check your bank before confirming payment.","/dashboard/orders");
        }
        o.reported=true;
      }
      return publicView(o);
    }
    const invalid="Order changed. Refresh before trying again.";
    switch(b.action){
      case "confirm":{
        check(o.stage==="New",invalid,409);
        if(o.fee===null) o.fee=fee(b.fee);
        if(o.method==="Transfer"){
          const config=await tx.get(db.doc("orderSettings/"+uid));
          check(config.get("bank"),"Add transfer details in Account first.");
          o.bank=config.get("bank");
        }
        o.stage="Confirmed";break;
      }
      case "paid":{
        check((o.stage==="Confirmed"||o.stage==="Dispatched")&&!o.paid && b.amount===total(o),invalid,409);
        o.paid=Date.now();o.bank=null;
        const summary=db.doc("salesSummary/"+uid);
        tx.set(summary,{revenue:FieldValue.increment(total(o)),paid:FieldValue.increment(1)},{merge:true});
        const grouped=new Map<string,{name:string;units:number}>();
        for(const line of o.lines) grouped.set(line.id,{name:line.name,units:(grouped.get(line.id)?.units??0)+line.quantity});
        for(const [id,v] of grouped) tx.set(summary.collection("items").doc(id),{name:v.name,units:FieldValue.increment(v.units)},{merge:true});
        break;
      }
      case "dispatch":
        check(o.stage==="Confirmed"&&(o.paid||o.method==="Upon delivery"),invalid,409);
        o.stage="Dispatched";break;
      case "deliver":
        check(o.paid&&(o.stage==="Dispatched"||o.stage==="Confirmed"),invalid,409);
        o.stage="Delivered";break;
      case "cancel":
        check(!o.paid&&o.stage!=="Delivered"&&o.stage!=="Cancelled",invalid,409);
        o.bank=null;o.stage="Cancelled";break;
      default:throw new Issue("Invalid update.");
    }
    tx.update(ref,{...o});
    const title=b.action==="paid"?"Payment confirmed":o.stage==="Dispatched"?"Order dispatched":"Order "+o.stage.toLowerCase();
    notice(tx,buyer(o.id),o.id+"/"+b.action,title,"Open your private order page for details.","/orders");
    return o;
  });
}
export async function POST(request:Request){
  try{
    const b=await limitedJson(request,16384).catch(()=>null);
    check(b,"Invalid request.");
    if(b.action==="place"){const result=await place(b);schedulePush();return privateJson(result)}
    if(b.action==="report"){const result=await update(b);schedulePush();return privateJson(result)}
    if(b.action==="track") return privateJson(await update(b));
    const session=await merchantSession(request);
    check(session,"Sign in again.",401);
    const db=adminFirestore(),uid=session.uid,config=db.doc("orderSettings/"+uid);
    if(b.action==="settings") return privateJson((await config.get()).data()??defaults);
    if(b.action==="save"){
      const next=settings(b);
      await config.set(next);
      return privateJson(next);
    }
    if(b.action==="list"){
      const summary=db.doc("salesSummary/"+uid);
      let query=db.collection("storeOrders").where("owner","==",uid).orderBy(FieldPath.documentId());
      // Use document IDs for pagination without requiring a composite index.
      if(b.cursor) query=query.startAfter(orderId(b.cursor));
      const [page,stats,top]=await Promise.all([query.limit(101).get(),summary.get(),summary.collection("items").orderBy("units","desc").limit(3).get()]);
      const totals:Stats={orders:stats.get("orders")??0,revenue:stats.get("revenue")??0,paid:stats.get("paid")??0,
        top:top.docs.map(d=>({name:d.get("name"),units:d.get("units")}))};
      return privateJson({rows:page.docs.slice(0,100).map(d=>d.data()),stats:totals,cursor:page.size>100?page.docs[99].id:null});
    }
    const result=await update(b,uid);schedulePush();return privateJson(result);
  }catch(e){
    return e instanceof Issue?privateJson({message:e.message},e.status):privateJson({message:"Could not complete that action. Refresh and try again."},503);
  }
}
