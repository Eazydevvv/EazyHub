"use client";
import {useState} from "react";
import {Copy,Download,MessageCircle} from "lucide-react";
import {type Sale,total,status} from "@/lib/orders";
import {formatNaira as money} from "@/lib/product";

export const when=(ms:number)=>new Date(ms).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Lagos"});
export function Details({order:o,merchant=false}:{order:Sale;merchant?:boolean}){
  const [message,say]=useState("");
  const url=()=>location.origin+"/orders#"+o.id;
  const text=merchant?`Hello ${o.customer}, order ${o.ref} · ${status(o)}. ${o.fee===null?"Delivery pending":money(total(o))}. Track privately: ${typeof window==="undefined"?"":url()}`:
    [`Hello ${o.store}, about order ${o.ref}:`,...o.lines.map(l=>`${l.quantity} × ${l.name} ${l.size}`),o.zone,o.fee===null?"Please confirm delivery.":money(total(o))].join("\n");
  async function copy(value:string){
    try{await navigator.clipboard.writeText(value);say("Copied. Keep this information private.")}
    catch{say(value)}
  }
  return <>
    <div className="pair"><strong>{o.ref}</strong><span className="tag">{status(o)}</span></div>
    <small>{when(o.created)} WAT · {o.method}</small>
    {merchant&&<div className="tint"><b>{o.customer}</b><a href={"tel:"+o.phone}>{o.phone}</a>
      {o.address&&<span>{o.address}</span>}{o.note&&<small>Note · {o.note}</small>}</div>}
    {o.lines.map((l,i)=><div className="pair" key={i}><span>{l.quantity} × {l.name}{l.size&&" · "+l.size}</span><b>{money(l.price*l.quantity)}</b></div>)}
    <div className="pair"><span>{o.zone}</span><b>{o.fee===null?"Pending":money(o.fee)}</b></div>
    <div className="pair sum">{o.fee===null?"Subtotal":"Total"}<b>{money(total(o))}</b></div>
    {o.paid&&<small>Payment confirmed by {o.store} on {when(o.paid)} WAT</small>}
    {!merchant&&o.bank&&<div className="tint">
      <small>Transfer directly to {o.store}</small><strong>{o.bank.name} · {o.bank.number}</strong>
      <span>{o.bank.holder}</span><button onClick={()=>copy(o.bank!.number)}>Copy account number</button>
      <small>Check the recipient in your bank app. Include {o.ref} as the transfer reference. EazyHub does not hold funds or guarantee delivery.</small>
    </div>}
    <div className="row">
      <button onClick={()=>copy(url())}><Copy size={16}/>Copy tracking link</button>
      <a className="btn" href={"https://wa.me/"+(merchant?o.phone:o.seller).replace(/\D/g,"")+"?text="+encodeURIComponent(text)} target="_blank" rel="noopener noreferrer"><MessageCircle size={16}/>{merchant?"Update buyer":"Chat with seller"}</a>
      {o.paid&&<button onClick={async()=>{try{(await import("./receipt")).downloadReceipt(o,url())}catch{say("Could not create PDF. Please try another browser.")}}}><Download size={16}/>Receipt PDF</button>}
    </div>
    {message&&<small role="status">{message}</small>}
  </>;
}
