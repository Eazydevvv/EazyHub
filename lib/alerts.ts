import "server-only";
import {createHash} from "node:crypto";
import {after} from "next/server";
import {Timestamp, type Transaction} from "firebase-admin/firestore";
import {getMessaging} from "firebase-admin/messaging";
import {adminFirestore, founderAuth} from "./firebase-admin";
import {paymentMode} from "./paystack-config";

const day=86400000;
export const digest=(s:string)=>createHash("sha256").update(s).digest("hex");
export const channelId=(key:string)=>digest(paymentMode()+"/"+key);
export const account=(uid:string)=>"merchant/"+uid;
export const buyer=(id:string)=>"buyer/"+id;
export const amountText=(kobo:number)=>"₦"+(kobo/100).toLocaleString("en-NG");
export function notice(tx:Transaction,key:string,event:string,title:string,body:string,path:string){
  const db=adminFirestore(),channel=channelId(key),id=digest(channel+":"+event);
  const box=db.doc("alertBoxes/"+channel),at=Date.now();
  const expiresAt=Timestamp.fromMillis(at+30*day);
  tx.set(box,{latest:id,expiresAt},{merge:true});
  tx.set(box.collection("items").doc(id),{title,body,path,at,expiresAt,read:false});
  tx.set(db.doc("alertQueue/"+id),{channel,title,at,path,mode:paymentMode(),due:at,tries:0,expiresAt});
}
export function schedulePush(){
  if(process.env.FIRESTORE_EMULATOR_HOST || !process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY)return;
  try{ after(async()=>{try{await flush()}catch{console.warn("EazyHub alerts pending retry")}}) }
  catch{ /* Outside Next requests the scheduled worker will drain the queue. */ }
}

export async function reminders(now=Date.now()){
  const db=adminFirestore();
  const due=await db.collection("businessSubscriptions").where("payment.expiresAt",">",Timestamp.fromMillis(now))
    .where("payment.expiresAt","<=",Timestamp.fromMillis(now+7*day)).get();
  let sent=0;
  for(const doc of due.docs){
    const p=doc.get("payment"),end=p.expiresAt.toMillis();
    if((p.mode && p.mode!==paymentMode()) || p.startsAt?.toMillis()>now)continue;
    const event="renew/"+end, key=account(doc.id),channel=channelId(key);
    const item=db.doc("alertBoxes/"+channel+"/items/"+digest(channel+":"+event));
    if(await db.runTransaction(async tx=>{
      const [current,existing]=await tx.getAll(doc.ref,item);
      if(existing.exists||current.get("payment.expiresAt")?.toMillis()!==end)return false;
      const date=new Date(end).toLocaleDateString("en-NG",{dateStyle:"medium",timeZone:"Africa/Lagos"});
      notice(tx,key,event,"Hosting expires soon","Your hosting ends on "+date+". Renew when it is due to keep selling.","/dashboard/billing");
      return true;
    }))sent++;
  }
  return sent;
}

export async function flush(){
  const db=adminFirestore(),now=Date.now();
  const batch=await db.collection("alertQueue").where("due","<=",now).limit(30).get();
  for(let i=0;i<batch.size;i+=5)await Promise.all(batch.docs.slice(i,i+5).map(async doc=>{
    const q=await db.runTransaction(async tx=>{
      const row=(await tx.get(doc.ref)).data();
      if(!row||row.due>now||row.mode!==paymentMode())return;
      if(now-row.at>day||row.tries>=6){tx.delete(doc.ref);return}
      tx.update(doc.ref,{due:now+Math.min(3600000,120000*2**row.tries),tries:row.tries+1});
      return row;
    });
    if(!q)return;
    try{
      const devices=(await db.collection("alertBoxes/"+q.channel+"/devices").get()).docs;
      let retry=false;
      await Promise.all(devices.map(async device=>{
        const data=device.data();
        if(data.expiresAt.toMillis()<now){await device.ref.delete();return}
        if(data.since>q.at || data.last===doc.id)return;
        if(data.founder){
          const user=await founderAuth().getUser(data.uid);
          if(user.disabled || user.customClaims?.founder!==true){await device.ref.delete();return}
        }
        try{
          await getMessaging(founderAuth().app).send({
            token:data.token,webpush:{headers:{TTL:"3600",Urgency:"high"}},
            data:{type:"eh-alert",title:q.title,path:q.path,channel:q.channel,event:doc.id}
          });
          await device.ref.update({last:doc.id});
        }catch(e){
          if(["messaging/registration-token-not-registered","messaging/invalid-registration-token"].includes((e as {code?:string}).code??"")) await device.ref.delete();
          else retry=true;
        }
      }));
      if(!retry)await doc.ref.delete();
      else console.warn("EazyHub push delivery pending. Check Firebase Messaging permissions.");
    }catch{ console.warn("Notification batch deferred"); }
  }));
}
