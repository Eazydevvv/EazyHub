"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {Bell,BellRing,CheckCheck,ChevronRight,Smartphone,Volume2,VolumeX,X} from "lucide-react";
import type {User} from "firebase/auth";
import type {Sale} from "@/lib/orders";
import {api,connect,current,disconnect,type Recipient} from "./device";
import "./bell.css";

type Item={id:string;title:string;body:string;path:string;at:number;read:boolean};
type Feed={latest:string;items?:Item[]};
const audio={ctx:null as AudioContext|null};
function ding(){
 try{
  const context=audio.ctx??=new AudioContext();
  void context.resume().catch(()=>{});
  const tone=context.createOscillator(),gain=context.createGain(),at=context.currentTime;
  gain.gain.setValueAtTime(.06,at);gain.gain.exponentialRampToValueAtTime(.0001,at+.32);
  tone.frequency.value=820;tone.connect(gain).connect(context.destination);tone.start();tone.stop(at+.33);
 }catch{}
}
function Device({user,founder,order}:Recipient){
 const [active,set]=useState(false),[busy,wait]=useState(false),[message,say]=useState("");
 useEffect(()=>{
  const who={user,founder,order};
  const task=setTimeout(()=>{
    const saved=current(who);
    set(!!saved);
    if(saved&&("Notification" in window)&&Notification.permission==="granted"){
      let last=0;
      try{last=Number(sessionStorage.getItem(saved.channel))}catch{}
      if(Date.now()-last>86400000)void connect(who,true).then(()=>sessionStorage.setItem(saved.channel,String(Date.now()))).catch(()=>say("Check phone permissions. Turn alerts off and on to reconnect."));
    }else if(saved)say("Notifications are blocked in device settings.");
  },0);
  return()=>clearTimeout(task);
 },[user,founder,order]);
 async function change(){
  wait(true);say("");
  try{
   if(active)await disconnect({user,founder,order});
   else await connect({user,founder,order});
   set(!active);say(active?"Phone alerts off.":"Phone alerts enabled on this device.");
  }catch(e){say(e instanceof Error?e.message:"Check your browser permissions.")}
  finally{wait(false)}
 }
 return <div className="eh-device">
  <button type="button" disabled={busy} aria-pressed={active} onClick={change}><Smartphone size={18}/>{busy?"Updating…":active?"Turn off phone alerts":order?"Notify me about this order":"Turn on phone alerts"}</button>
  <small>Use a personal phone. On iPhone, use Safari → Share → Add to Home Screen, then open the icon{order?" and paste your private order link":""}.</small>
  {message&&<small role="status">{message}</small>}
 </div>
}

function listen(who:Recipient,refresh:()=>void){
 const onMessage=(e:MessageEvent)=>{
   if(e.data?.type==="eh-refresh"&&current(who)?.channel===e.data.channel)refresh();
 };
 navigator.serviceWorker?.addEventListener("message",onMessage);
 return()=>navigator.serviceWorker?.removeEventListener("message",onMessage);
}

export function BuyerAlert({order,refresh}:{order:Sale;refresh:()=>Promise<void>}){
 const last=useRef(order.stage+":"+order.paid);
 const [msg,say]=useState("");
 useEffect(()=>{
  const next=order.stage+":"+order.paid;
  if(last.current!==next){
    last.current=next;
    const timer=setTimeout(()=>say(order.stage==="Confirmed"&&order.paid?"Payment confirmed. Your receipt is ready.":"Order updated · "+order.stage),0);
    return()=>clearTimeout(timer);
  }
 },[order.stage,order.paid]);
 useEffect(()=>{
   if(["Delivered","Cancelled"].includes(order.stage))return;
   const check=()=>{if(!document.hidden)void refresh()};
   const stop=listen({order:order.id},check);
   const interval=setInterval(check,60000);
   document.addEventListener("visibilitychange",check);
   return()=>{stop();clearInterval(interval);document.removeEventListener("visibilitychange",check)};
 },[order.id,refresh,order.stage]);
 return <div className="eh-alert">
   {msg&&<div role="status" className="eh-news">{msg}</div>}
   <Device order={order.id}/>
 </div>
}
export function OpenOrder(){
 const [error,set]=useState(false);
 return <form className="eh-alert eh-device" onSubmit={e=>{
  e.preventDefault();
  try{
   const url=new URL(String(new FormData(e.currentTarget).get("link")).trim());
   if(url.origin!==location.origin||url.pathname!=="/orders"||!/^#[0-9a-f]{32}$/.test(url.hash))throw Error();
   location.hash=url.hash;
  }catch{set(true)}
 }}>
 <label>Private order link<input type="url" name="link" required autoComplete="off" placeholder="Paste your saved order link"/></label>
 <button type="submit">Open order</button>{error&&<small>Use the full order link for this website.</small>}
 </form>
}
export function BellBox({user,founder=false}:{user:User;founder?:boolean}){
 const modal=useRef<HTMLDialogElement>(null),latest=useRef(""),pending=useRef(false);
 const [items,set]=useState<Item[]>([]),[news,toast]=useState<Item>(),[problem,say]=useState(""),[sound,toggle]=useState(false);
 const soundKey="eh-sound-"+user.uid;
 const refresh=useCallback(async(full=false)=>{
  if(pending.current||document.hidden)return;
  pending.current=true;
  try{
    const feed=await api<Feed>({user,founder},"list",{latest:full?"":latest.current});
    if(feed.items){
      const first=feed.items[0];
      if(first&&!first.read&&latest.current&&latest.current!==feed.latest){
        toast(first);
        if(sound)ding();
      }
      latest.current=feed.latest;set(feed.items);
    }
    say("");
  }catch{say("Couldn’t refresh alerts. Tap to retry.")}
  finally{pending.current=false}
 },[user,founder,sound]);
 useEffect(()=>{
  const tick=()=>void refresh();
  const start=setTimeout(()=>{try{toggle(localStorage.getItem(soundKey)==="yes")}catch{}tick()},0);
  const timer=setInterval(tick,60000);
  const stop=listen({user,founder},tick);
  document.addEventListener("visibilitychange",tick);
  return()=>{clearTimeout(start);clearInterval(timer);stop();document.removeEventListener("visibilitychange",tick)};
 },[user,founder,soundKey,refresh]);
 useEffect(()=>{if(news){const timeout=setTimeout(()=>toast(undefined),6500);return()=>clearTimeout(timeout)}},[news]);
 const count=items.filter(i=>!i.read).length;
 async function mark(ids:string[]){
   if(!ids.length)return;
   try{await api({user,founder},"read",{ids});set(rows=>rows.map(i=>ids.includes(i.id)?{...i,read:true}:i))}
   catch{say("Couldn’t mark as read. Please retry.")}
 }
 function open(){modal.current?.showModal();toast(undefined);void refresh(true)}
 return <div className="eh-alert">
  <button type="button" className="eh-bell" aria-label={"Notifications, "+count+" unread"} onClick={open}>
   <Bell size={21}/>{count>0&&<b>{count}</b>}
  </button>
  {news&&<button type="button" role="status" className="eh-toast" onClick={open}><BellRing size={21}/><span><strong>{news.title}</strong>{news.body}</span></button>}
  <dialog className="eh-drawer" ref={modal} aria-label="Notifications">
   <header><h2>Notifications</h2><button type="button" aria-label="Close" onClick={()=>modal.current?.close()}><X/></button></header>
   <div className="eh-tools">
    <button type="button" disabled={!count} onClick={()=>mark(items.filter(i=>!i.read).map(i=>i.id))}><CheckCheck size={18}/>Mark all read</button>
    <button type="button" aria-pressed={sound} onClick={()=>{if(!sound)ding();toggle(!sound);try{localStorage.setItem(soundKey,sound?"no":"yes")}catch{}}}>{sound?<Volume2 size={18}/>:<VolumeX size={18}/>}Sound {sound?"on":"off"}</button>
   </div>
   <Device user={user} founder={founder}/>
   {problem&&<button type="button" onClick={()=>refresh(true)}>{problem}</button>}
   {!problem&&!items.length&&<p className="eh-empty">You’re all caught up.</p>}
   {items.map(i=><button key={i.id} className="eh-row" type="button" data-unread={!i.read} onClick={async()=>{
     await mark([i.id]);modal.current?.close();
     if(i.path==="/dashboard/orders"&&location.pathname===i.path)location.reload();
     else if(["/admin","/dashboard/orders","/dashboard/billing"].includes(i.path)&&location.pathname!==i.path)location.assign(i.path);
   }}><span><strong>{i.title}</strong>{i.body}<time>{new Date(i.at).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"})}</time></span><ChevronRight size={18}/></button>)}
   <small>Latest 30 updates · Last 30 days</small>
  </dialog>
 </div>
}
