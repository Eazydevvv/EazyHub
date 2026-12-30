"use client";
import {useEffect,useState} from "react";
import type {User} from "firebase/auth";
import {Landmark,Truck,Trash2,Plus} from "lucide-react";
import {errorText,orders,type Settings} from "@/lib/orders";
import "./orders.css";

export function PaymentSettings({user}:{user:User}){
  const [settings,set]=useState<Settings>(),[message,say]=useState(""),[busy,wait]=useState(false);
  const [zones,change]=useState<{name:string;price:string}[]>([]);
  useEffect(()=>{
    let active=true;
    orders<Settings>({action:"settings"},user).then(s=>{
      if(active){set(s);change(s.zones.map(z=>({name:z.name,price:String(z.fee/100)})))}
    }).catch(e=>{if(active)say(errorText(e))});
    return ()=>{active=false};
  },[user]);
  if(!settings)return <p role="status">{message||"Loading payment settings…"}</p>;
  const bank=settings.bank;
  return <form className="eh panel" id="payment-settings" style={{marginTop:24}} onChange={()=>say("")} onSubmit={async e=>{
    e.preventDefault();wait(true);say("");
    try{
      const result=await orders<Settings>({...settings,action:"save",zones:zones.map(z=>({name:z.name,fee:Math.round(Number(z.price)*100)}))},user);
      set(result);say("Payment and delivery settings saved.");
    }catch(e){say(errorText(e))}finally{wait(false)}
  }}>
    <fieldset disabled={busy}>
      <h2><Landmark/> Payment settings</h2>
      <small>Customers pay you directly. Your bank details appear on private transfer orders after you confirm them. Changes apply to new confirmations.</small>
      <label className="tick"><input type="checkbox" checked={!!bank} onChange={e=>set({...settings,bank:e.target.checked?{name:"",holder:"",number:""}:null})}/>Accept bank transfers</label>
      {bank&&<div className="tint">
        <label>Bank name<input required minLength={2} maxLength={60} value={bank.name} onChange={e=>set({...settings,bank:{...bank,name:e.target.value}})}/></label>
        <label>Account number<input required inputMode="numeric" pattern="[0-9]{10}" placeholder="10 digits" maxLength={10} value={bank.number} onChange={e=>set({...settings,bank:{...bank,number:e.target.value}})}/></label>
        <label>Account holder<input required minLength={2} maxLength={100} value={bank.holder} onChange={e=>set({...settings,bank:{...bank,holder:e.target.value}})}/></label>
        <small>Check these details carefully. EazyHub does not verify bank accounts. Never enter a PIN or password.</small>
      </div>}
      <label className="tick"><input type="checkbox" checked={settings.cod} onChange={e=>set({...settings,cod:e.target.checked})}/>Allow payment on delivery or pickup</label>
      <h2><Truck/> Delivery pricing</h2>
      <label className="tick"><input type="checkbox" checked={settings.pickup} onChange={e=>set({...settings,pickup:e.target.checked})}/>Offer free store pickup</label>
      <small>Set a fee per order. Use 0 for free delivery. For other areas you can quote a fee when confirming the order.</small>
      {zones.map((z,i)=><div className="zone" key={i}>
        <label>Area<input value={z.name} maxLength={48} required placeholder="Bodija" onChange={e=>change(zones.map(a=>a===z?{...a,name:e.target.value}:a))}/></label>
        <label>Fee (₦)<input value={z.price} required type="number" inputMode="decimal" min={0} step=".01" max={1000000} placeholder="1500" onChange={e=>change(zones.map(a=>a===z?{...a,price:e.target.value}:a))}/></label>
        <button type="button" aria-label={"Remove area "+(i+1)} onClick={()=>change(zones.filter(a=>a!==z))}><Trash2 size={17}/></button>
      </div>)}
      {zones.length<20&&<button type="button" onClick={()=>change([...zones,{name:"",price:""}])}><Plus size={16}/>Add delivery area</button>}
      <button className="solid">{busy?"Saving…":"Save payment & delivery"}</button>
    </fieldset>
    {message&&<p role="status">{message}</p>}
  </form>
}
