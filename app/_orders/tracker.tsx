"use client";
import {useCallback,useEffect,useState} from "react";
import {Package,RefreshCw} from "lucide-react";
import {orders,errorText,type Sale} from "@/lib/orders";
import {Details} from "./details";
import "./orders.css";
import {BuyerAlert,OpenOrder} from "@/app/_alerts/bell";
export function Tracker(){
  const [o,show]=useState<Sale>(),[error,say]=useState(""),[busy,wait]=useState(true);
  const load=useCallback(async(action="track")=>{
    const id=location.hash.slice(1);
    say("");wait(true);
    try{
      if(!/^[a-f0-9]{32}$/.test(id))throw Error("Open the private link from your order confirmation.");
      const result=await orders<Sale>({id,action});
      if(id===location.hash.slice(1))show(result);
    }catch(e){say(errorText(e))}finally{wait(false)}
  },[]);
  useEffect(()=>{
    const start=()=>{show(undefined);void load()};
    const id=setTimeout(start,0);
    window.addEventListener("hashchange",start);
    return()=>{clearTimeout(id);window.removeEventListener("hashchange",start)};
  },[load]);
  return <main className="track"><div className="eh panel">
    <div className="pair"><Package/><button disabled={busy} onClick={()=>load()}><RefreshCw size={16}/>{busy?"Checking…":"Refresh"}</button></div>
    {error&&<div role="alert">{error}</div>}
    {!o&&!busy&&<OpenOrder/>}
    {o&&<>
      <div><span className="eyebrow">{o.store}</span><h1>{o.stage==="New"?"Order received":o.stage==="Cancelled"?"Order cancelled":o.stage==="Delivered"?"Delivered":o.stage==="Dispatched"?"On the way":o.paid?"Payment confirmed":"Order confirmed"}</h1></div>
      <div className="tint">
        {o.stage==="New"?"Wait for the seller to confirm stock and delivery before paying. Save this link and refresh for updates.":
        o.stage==="Cancelled"?"Do not send money. If you already paid, contact the seller.":o.paid?"Your receipt is ready.":
        o.reported?"Waiting for the seller to verify your transfer. Do not pay again.":o.method==="Upon delivery"?"Pay the seller at handover.":o.method==="Arrange"?"The seller will contact you to arrange payment.":"Use the seller’s bank details below."}
      </div>
      <BuyerAlert key={o.id} order={o} refresh={load}/>
      <Details order={o}/>
      {o.bank&&!o.reported&&<button disabled={busy} className="solid" onClick={()=>load("report")}>I’ve sent the transfer</button>}
      <small>Keep this link private. Anyone with it can view the order. The seller handles payments and delivery.</small>
      <a href={"/"+o.slug}>Back to shop →</a>
    </>}
  </div></main>
}
