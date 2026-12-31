import type {User} from "firebase/auth";
export type Recipient={user?:User;founder?:boolean;order?:string};
type Device={device:string;channel:string;expires:number};
const key=({user,founder,order}:Recipient)=>"eh-alert-"+(order?"order-"+order:(founder?"admin-":"shop-")+user?.uid);
export async function api<T>({user,founder,order}:Recipient,action:string,body:object={}):Promise<T>{
 const headers=new Headers({"Content-Type":"application/json"});
 if(user)headers.set("Authorization","Bearer "+await user.getIdToken());
 const res=await fetch("/api/alerts",{method:"POST",headers,cache:"no-store",body:JSON.stringify({...body,founder,order,action}),signal:AbortSignal.timeout(12000)});
 if(!res.ok)throw Error(res.status===409?"Device limit reached. Turn off another device.":"Couldn’t reach alerts. Please retry.");
 return res.json();
}
export function current(who:Recipient):Device|null{
 try{
  const row=JSON.parse(localStorage.getItem(key(who))||"null");
  return row?.expires>Date.now()?row:null;
 }catch{return null}
}
export const vapid=process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
export async function connect(who:Recipient,restore=false){
 if(!vapid)throw Error("Phone alerts need the Firebase web push key. In-app updates still work.");
 if(!window.isSecureContext||!("Notification" in window)||!("serviceWorker" in navigator)||!("PushManager" in window)||!("caches" in window))throw Error("Use HTTPS and a supported browser. On iPhone, add EazyHub to your Home Screen and open it there.");
 if(Notification.permission!=="granted"&&(restore||await Notification.requestPermission()!=="granted"))throw Error("Allow notifications in your browser’s site settings, then retry.");
 const {getMessaging,getToken,isSupported}=await import("firebase/messaging");
 if(!await isSupported())throw Error("This browser does not support phone alerts.");
 const {default:app}=await import("@/lib/firebase");
 await navigator.serviceWorker.register("/eazy-alerts.js",{scope:"/"});
 const reg=await navigator.serviceWorker.ready;
 const token=await getToken(getMessaging(app),{vapidKey:vapid.trim(),serviceWorkerRegistration:reg});
 const device=current(who)?.device||crypto.randomUUID().replaceAll("-","")+crypto.randomUUID().replaceAll("-","");
 if(restore&&!current(who))throw Error("Device was disconnected.");
 const row=await api<{channel:string;expires:number}>(who,"on",{token,device});
 const cache=await caches.open("eh-push-devices");
 const path=who.order?"/orders#"+who.order:who.founder?"/admin":"/dashboard";
 try{
  localStorage.setItem(key(who),JSON.stringify({...row,device}));
  await cache.put("/_device/"+row.channel,new Response(JSON.stringify({path,expires:row.expires})));
 }catch{
  await disconnect(who);throw Error("Browser storage is unavailable.");
 }
 return row.channel;
}
export async function disconnect(who:Recipient){
 const row=current(who);
 if(!row)return;
 const cache=await caches.open("eh-push-devices");
 await cache.delete("/_device/"+row.channel);
 try{await api(who,"off",{device:row.device})}finally{localStorage.removeItem(key(who))}
}
export async function detach(user:User){
 await Promise.allSettled([disconnect({user}),disconnect({user,founder:true})]);
}
