import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminFirestore, founderAuth } from "@/lib/firebase-admin";
import { limitedJson, merchantSession } from "@/lib/server-request";
import { channel } from "@/lib/launch-metrics";
import { paymentMode } from "@/lib/paystack-config";
import { serverIssue } from "@/lib/server-diagnostics";

let minute = 0, used = 0;
function done(status=204){return new Response(null,{status,headers:{"Cache-Control":"no-store"}})}
export async function POST(request:Request) {
  const origin = process.env.EAZYHUB_APP_ORIGIN?.trim().replace(/\/$/,"");
  if(!origin || request.headers.get("origin")!==origin || request.headers.get("sec-fetch-site")!=="same-origin")
    return done(403);
  const body=await limitedJson(request,256).catch(()=>null);
  if(!body || body.consent!==true || typeof body.id!=="string" || !/^[0-9a-f]{32}$/.test(body.id)) return done(400);
  const now=Date.now(), slot=Math.floor(now/60000);
  if(slot!==minute){minute=slot;used=0}
  if(body.action==="visit" && ++used>120) return done(429);
  try {
    const db=adminFirestore(), root=db.doc("launchMetrics/"+paymentMode());
    const visit=root.collection("visits").doc(body.id);
    if(body.action==="visit"){
      const day=root.collection("days").doc(new Date(now+3600000).toISOString().slice(0,10));
      const source=channel(body.source);
      return done(await db.runTransaction(async tx=>{
        const [existing,counter]=await tx.getAll(visit,day);
        if(existing.exists) return 204;
        if((counter.get("total")??0)>=2000) return 429;
        tx.create(visit,{source,expiresAt:Timestamp.fromMillis(now+30*86400000)});
        tx.set(day,{total:FieldValue.increment(1),[source]:FieldValue.increment(1)},{merge:true});
        return 204;
      }));
    }
    if(body.action!=="signup") return done(400);
    const user=await merchantSession(request);
    if(!user) return done(401);
    const account=await founderAuth().getUser(user.uid);
    if(now-Date.parse(account.metadata.creationTime)>3600000) return done(403);
    const join=root.collection("joins").doc(user.uid);
    await db.runTransaction(async tx=>{
      const [v,j]=await tx.getAll(visit,join);
      if(!v.exists || j.exists || v.get("claimed") || v.get("expiresAt").toMillis()<=now) return;
      tx.create(join,{source:channel(v.get("source"))});
      tx.update(visit,{claimed:true});
    });
    return done();
  } catch(error) { serverIssue("campaign-count",error);return done(503); }
}
