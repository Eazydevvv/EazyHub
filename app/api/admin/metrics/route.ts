import { adminFirestore, founderAuth } from "@/lib/firebase-admin";
import { merchantSession, privateJson } from "@/lib/server-request";
import { paymentMode } from "@/lib/paystack-config";
import { availability, ledger, offerPath } from "@/lib/launch-offer";
import { channels, channel, totals, type Channel } from "@/lib/launch-metrics";
import { serverIssue } from "@/lib/server-diagnostics";

async function accounts() {
  try {
    let count = 0, token: string | undefined;
    do {
      const page = await founderAuth().listUsers(1000,token);
      count += page.users.length;
      token = page.pageToken;
    } while(token);
    return count;
  } catch(error) { serverIssue("registration-count",error); return null; }
}

export async function GET(request:Request) {
  const session=await merchantSession(request);
  if(!session) return privateJson({message:"Sign in again."},401);
  if(session.founder!==true) return privateJson({message:"Founder access required."},403);
  try {
    const db=adminFirestore(), mode=paymentMode(), stats=db.doc("launchMetrics/"+mode);
    const [users,shops,subs,paid,offer,joined,traffic]=await Promise.all([
      accounts(), db.collection("businesses").select("plan").get(),
      db.collection("businessSubscriptions").select("payment.mode","payment.confirmedBy").get(),
      db.collection("billingPayments").where("status","==","paid").select("uid","amount","mode","status","capacity").get(),
      db.doc(offerPath(mode)).get(), stats.collection("joins").select("source").get(),
      stats.collection("days").get(),
    ]);
    const visits = Object.fromEntries(channels.map(c=>[c,traffic.docs.reduce((n,d)=>n+(d.get(c)??0),0)])) as Record<Channel,number>;
    const confirmed = new Set(subs.docs.filter(s=>s.get("payment.confirmedBy") &&
      (s.get("payment.mode")===undefined || s.get("payment.mode")===mode)).map(d=>d.id));
    const total=totals(mode, paid.docs.map(d=>d.data()),new Map(joined.docs.map(d=>[d.id,channel(d.get("source"))])),
      visits,new Set(shops.docs.filter(d=>d.get("plan")!=="eazy-custom").map(d=>d.id)),confirmed);
    return privateJson({...total, accounts:users,mode,...availability(ledger(offer.data()))});
  } catch(error) {
    serverIssue("founder-report",error);
    return privateJson({message:"Report unavailable. Try again later."},503);
  }
}
