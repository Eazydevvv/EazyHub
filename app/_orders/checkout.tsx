"use client";
import {PolicyLinks} from "@/app/_policies/links";
import {useRouter} from "next/navigation";
import {useRef,useState} from "react";
import {ArrowLeft,ArrowRight} from "lucide-react";
import {formatNaira} from "@/lib/product";
import type {OrderItem} from "@/lib/storefront";
import {orders,errorText,type Choices} from "@/lib/orders";
import "./orders.css";

export function Checkout({items,options,back}:{items:OrderItem[];options:Choices;back:()=>void}){
  const router=useRouter();
  const [zone,setZone]=useState(options.zones.length||options.pickup?"":"quote");
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const ref=useRef("");
  const delivery=zone==="pickup"?0:options.zones.find(z=>"area:"+z.name===zone)?.fee??null;
  const subtotal=items.reduce((s,i)=>s+i.quantity*i.product.priceKobo,0);
  return <form className="eh check" onSubmit={async e=>{
    e.preventDefault();
    if(busy) return;
    const form=Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);setError("");
    try{
      ref.current ||= crypto.randomUUID().replaceAll("-","");
      const {id}=await orders<{id:string}>({...form,action:"place",zone,fee:delivery,id:ref.current,slug:options.slug,
        items:items.map(i=>({id:i.product.id,quantity:i.quantity,size:i.size,price:i.product.priceKobo}))});
      router.push("/orders#"+id);
    }catch(err){setError(errorText(err));setBusy(false)}
  }}>
    <button type="button" className="quiet" onClick={back} disabled={busy}><ArrowLeft size={16}/> Edit bag</button>
    <div><span className="eyebrow">No account needed</span><h2>Place your order</h2></div>
    <label>Full name<input name="customer" autoComplete="name" required minLength={2} maxLength={70}/></label>
    <label>Phone number<input name="phone" type="tel" autoComplete="tel" placeholder="0801 234 5678" required minLength={10} maxLength={23}/></label>
    <label>Delivery or pickup<select required value={zone} onChange={e=>setZone(e.target.value)}>
      <option value="" disabled>Choose an option</option>
      {options.pickup&&<option value="pickup">Store pickup · Free</option>}
      {options.zones.map(z=><option key={z.name} value={"area:"+z.name}>{z.name} · {z.fee?formatNaira(z.fee):"Free"}</option>)}
      <option value="quote">Ask seller for delivery fee</option>
    </select></label>
    {zone!=="pickup"&&<label>Delivery address<textarea autoComplete="street-address" name="address" required minLength={4} maxLength={220} placeholder="Street, area, city and state"/></label>}
    <label>Payment method<select name="method">
      {options.transfer&&<option value="Transfer">Bank transfer to seller</option>}
      <option value="Arrange">Arrange directly with seller</option>
      {options.cod&&<option value="Upon delivery">Pay on delivery or pickup</option>}
    </select></label>
    <label>Order note (optional)<input name="note" maxLength={250}/></label>
    <div className="tint"><div className="pair">Products <b>{formatNaira(subtotal)}</b></div>
      <div className="pair">Delivery <b>{delivery===null?(zone?"To be confirmed":"Choose above"):formatNaira(delivery)}</b></div>
      <div className="pair sum">{delivery===null?"Before delivery":"Total"} <b>{formatNaira(subtotal+(delivery??0))}</b></div></div>
    <small>EazyHub stores your order and shares your details with the seller for fulfilment. Keep the tracking link private. Anyone with it can view the order and your name on the paid receipt. Pay the seller directly only after confirmation. Never enter a PIN or OTP here.</small>
    {error&&<div role="alert">{error}</div>}
    <PolicyLinks />
    <button className="solid" disabled={busy}>{busy?"Placing order…":"Place order"} <ArrowRight size={17}/></button>
  </form>
}
