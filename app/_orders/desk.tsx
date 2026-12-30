"use client";
import {useCallback,useEffect,useState} from "react";
import type {User} from "firebase/auth";
import {ClipboardList,RefreshCw,ChevronDown} from "lucide-react";
import Link from "next/link";
import {Workspace} from "@/app/(merchant)/_components/workspace";
import {orders,total,status,errorText,type Sale,type Stats} from "@/lib/orders";
import {formatNaira as money} from "@/lib/product";
import {Details,when} from "./details";
import "./orders.css";

type Batch={rows:Sale[];stats:Stats;cursor:string|null};
function Actions({o,user,reload}:{o:Sale;user:User;reload:()=>void}){
  const [price,set]=useState(""),[busy,wait]=useState(false),[error,say]=useState("");
  async function act(action:string){
    if(busy)return;
    if(action==="paid"&&!confirm("Have you verified "+money(total(o))+" in your own account or received cash? A screenshot is not proof. This issues a receipt and cannot be undone."))return;
    if(action==="cancel"&&!confirm("Cancel this order? Check for a pending transfer first."))return;
    wait(true);say("");
    try{
      await orders({id:o.id,action,fee:price.trim()?Math.round(Number(price)*100):null,amount:total(o)},user);
      reload();
    }catch(e){say(errorText(e));wait(false)}
  }
  const button=(action:string,label:string,primary=false)=><button disabled={busy} className={primary?"solid":""} onClick={()=>act(action)}>{label}</button>;
  return <>
    {o.stage==="New"&&o.fee===null&&<label>Quote delivery (₦)<input inputMode="decimal" type="number" min="0" step=".01" max="1000000" placeholder="Enter fee or 0 for free" value={price} onChange={e=>set(e.target.value)}/></label>}
    {o.reported&&!o.paid&&o.stage==="Confirmed"&&<strong>Buyer reported a transfer. Verify the credit with your bank.</strong>}
    <div className="row">
      {o.stage==="New"&&button("confirm","Confirm order",true)}
      {["Confirmed","Dispatched"].includes(o.stage)&&!o.paid&&button("paid","Confirm money received",true)}
      {o.stage==="Confirmed"&&(o.paid||o.method==="Upon delivery")&&o.zone!=="Store pickup"&&button("dispatch","Mark dispatched",true)}
      {o.paid&&o.stage!=="Delivered"&&button("deliver",o.zone==="Store pickup"?"Mark collected":"Mark delivered")}
      {!o.paid&&o.stage!=="Cancelled"&&button("cancel","Cancel order")}
    </div>
    {error&&<p role="alert">{error}</p>}
  </>;
}

function Desk({user}:{user:User}){
  const [data,show]=useState<Batch>(),[error,say]=useState(""),[filter,choose]=useState("All"),[query,search]=useState(""),[busy,wait]=useState(true);
  const load=useCallback(async()=>{
    wait(true);say("");
    try{
      const batch=await orders<Batch>({action:"list"},user);
      while(batch.cursor){
        const page=await orders<Batch>({action:"list",cursor:batch.cursor},user);
        batch.rows.push(...page.rows);batch.cursor=page.cursor;
      }
      batch.rows.sort((a,b)=>b.created-a.created);
      show(batch);
    }catch(e){say(errorText(e))}finally{wait(false)}
  },[user]);
  useEffect(()=>{const id=setTimeout(()=>void load(),0);return()=>clearTimeout(id)},[load]);
  const rows=data?.rows.filter(o=>(filter==="All"||o.stage===filter||filter==="Paid"&&o.paid||filter==="Awaiting payment"&&o.stage==="Confirmed"&&!o.paid)&&
    [o.ref,o.customer,o.phone].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return <main className="merchant-dashboard"><div className="eh">
    <div className="pair"><h1>Orders</h1><button disabled={busy} onClick={load}><RefreshCw size={16}/>{busy?"Loading…":"Refresh"}</button></div>
    <Link href="/dashboard/account#payment-settings">Edit payment & delivery settings →</Link>
    {error&&<p role="alert">{error}</p>}
    {data&&<>
      <section className="metrics">
        <div><small>Confirmed sales · all time</small><h2>{money(data.stats.revenue)}</h2><small>Includes delivery</small></div>
        <div><small>Orders</small><h2>{data.stats.orders}</h2></div>
        <div><small>Paid</small><h2>{data.stats.paid}</h2></div>
      </section>
      {data.stats.top.length>0&&<div className="tint"><strong>Best sellers · paid units</strong>
        {data.stats.top.map((t,i)=><div key={i} className="pair"><span>{i+1}. {t.name}</span><b>{t.units}</b></div>)}</div>}
      <div className="row"><input aria-label="Search by order or customer" placeholder="Search name, phone or order" type="search" value={query} onChange={e=>search(e.target.value)}/>
      <select aria-label="Order status" value={filter} onChange={e=>choose(e.target.value)}>
        {["All","New","Awaiting payment","Paid","Dispatched","Delivered","Cancelled"].map(s=><option key={s} value={s}>{s==="All"?"All orders":s}</option>)}
      </select></div>
      {!rows?.length&&<section className="panel"><ClipboardList/><h2>{data.rows.length?"No matches":"Ready for your first order"}</h2>
        <small>Website orders appear here. WhatsApp-only chats stay in WhatsApp. Refresh to check for new orders.</small></section>}
      {rows?.map(o=><details className="sale" key={o.id}>
        <summary><span><strong>{o.customer}</strong><small>{o.ref} · {when(o.created)}</small></span>
        <span><b>{money(total(o))}</b><small>{status(o)}</small></span><ChevronDown size={16}/></summary>
        <section className="panel"><Details order={o} merchant/>
          <Actions key={o.stage+String(o.paid)+String(busy)} o={o} user={user} reload={load}/>
        </section>
      </details>)}
    </>}
  </div></main>
}
export function OrderDesk(){return <Workspace>{user=><Desk user={user} key={user.uid}/>}</Workspace>}
