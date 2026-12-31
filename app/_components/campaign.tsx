"use client";
import { useEffect,useState } from "react";
import { channel } from "@/lib/launch-metrics";
import type { User } from "firebase/auth";

const key="eh-visit-v1";
function saved(){
  try {
    const item=JSON.parse(localStorage.getItem(key)??"null");
    if(item?.until>Date.now()) return item;
    localStorage.removeItem(key);
  }catch{}
  return null;
}
async function send(id:string,source:string,user?:User){
  const headers=new Headers({"Content-Type":"application/json"});
  if(user) headers.set("Authorization","Bearer "+await user.getIdToken());
  return fetch("/api/launch-visit",{method:"POST",headers,keepalive:true,
    body:JSON.stringify({action:user?"signup":"visit",consent:true,id,source})});
}
export async function recordSignup(user:User){
  try{
    const item=saved();
    if(item?.id){
      await send(item.id,item.source);
      await send(item.id,item.source,user);
    }
  }catch{ /* Analytics must never block registration. */ }
}
export function CampaignChoice(){
  const [show,setShow]=useState(false);
  useEffect(()=>{
    if(!saved() && navigator.doNotTrack!=="1") queueMicrotask(()=>setShow(true));
  },[]);
  function choose(yes:boolean){
    setShow(false);
    try{
      const source=channel(new URLSearchParams(location.search).get("utm_source")?.toLowerCase());
      const until=Date.now()+30*86400000;
      const id=yes?crypto.randomUUID().replaceAll("-",""):null;
      localStorage.setItem(key,JSON.stringify(id?{until,id,source}:{until}));
      if(id) void send(id,source).catch(()=>{});
    }catch{}
  }
  if(!show) return null;
  return <aside className="eh-measure">
    <span>Allow EazyHub to remember this browser for 30 days and link your referral source to signups and payments? Optional. <a href="/privacy" target="_blank" rel="noopener noreferrer" style={{textDecoration:"underline"}}>Privacy</a></span>
    <button type="button" onClick={()=>choose(false)}>Decline</button>
    <button type="button" onClick={()=>choose(true)}>Allow</button>
  </aside>;
}
