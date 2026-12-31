import {timingSafeEqual} from "node:crypto";
import {Timestamp} from "firebase-admin/firestore";
import {adminFirestore} from "@/lib/firebase-admin";
import {limitedJson,merchantSession,privateJson} from "@/lib/server-request";
import {account,buyer,channelId,digest,flush,reminders} from "@/lib/alerts";

const bad=(status=400)=>privateJson({message:"Alert request unavailable."},status);
const valid=(x:unknown):x is string=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
export async function POST(req:Request){
 try{
  const body=await limitedJson(req,5000).catch(()=>null);
  if(!body)return bad();
  const action=body.action;
  if(action==="run"){
   const key=process.env.ALERT_CRON_SECRET;
   if(!key||key.length<32||!timingSafeEqual(Buffer.from(digest(req.headers.get("authorization")??"")),Buffer.from(digest("Bearer "+key))))return bad(401);
   await flush();
   const count=await reminders();
   await flush();
   return privateJson({ok:true,count});
  }
  const db=adminFirestore();
  const guest=body.order!==undefined;
  const founder=body.founder===true;
  const user=guest?null:await merchantSession(req);
  if(guest){
    if(founder||typeof body.order!=="string"||!/^[a-f0-9]{32}$/.test(body.order)||!["on","off"].includes(String(action)))return bad();
    if(!(await db.doc("storeOrders/"+body.order).get()).exists)return bad(404);
  }else if(!user || (founder&&!user.founder))return bad(401);
  const channel=channelId(guest?buyer(String(body.order)):founder?"founder":account(user!.uid));
  const box=db.doc("alertBoxes/"+channel);
  const items=box.collection("items");
  if(action==="list"){
    const latest=(await box.get()).get("latest")??"empty";
    if(body.latest===latest)return privateJson({latest});
    const rows=(await items.orderBy("at","desc").limit(30).get()).docs;
    return privateJson({latest,items:rows.filter(d=>d.get("expiresAt").toMillis()>Date.now()).map(d=>{
      const {title,body,path,at,read}=d.data();return {id:d.id,title,body,path,at,read};
    })});
  }
  if(action==="read"&&Array.isArray(body.ids)&&body.ids.length<=30&&body.ids.every(valid)){
    const ids=[...new Set<string>(body.ids)];
    if(ids.length){
      const docs=await db.getAll(...ids.map(id=>items.doc(id)));
      const batch=db.batch();
      for(const d of docs)if(d.exists&&!d.get("read"))batch.update(d.ref,{read:true});
      await batch.commit();
    }
    return privateJson({ok:true});
  }
  if(!valid(body.device))return bad();
  const devices=box.collection("devices"),ref=devices.doc(digest(body.device));
  if(action==="off"){await ref.delete();return privateJson({ok:true})}
  const token=body.token;
  if(action!=="on"||typeof token!=="string"||!/^[a-zA-Z0-9_:.-]{40,3000}$/.test(token))return bad();
  const now=Date.now(),expiresAt=Timestamp.fromMillis(now+(guest?30:90)*86400000);
  await db.runTransaction(async tx=>{
    const list=await tx.get(devices.limit(10));
    const old=list.docs.find(x=>x.id===ref.id);
    if(!old&&list.size>=5)throw Error("devices");
    tx.set(ref,{token,since:old?.get("since")??now,expiresAt,founder,uid:user?.uid??null},{merge:true});
  });
  return privateJson({channel,expires:expiresAt.toMillis()});
 }catch(e){
   if((e as Error).message==="devices")return privateJson({message:"Five devices are already connected. Turn alerts off on another device first."},409);
   return bad(503);
 }
}
