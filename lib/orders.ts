import type { User } from "firebase/auth";
export type Zone = {name:string; fee:number};
export type Bank = {name:string; number:string; holder:string};
export type Settings = {zones:Zone[]; pickup:boolean; cod:boolean; bank:Bank|null};
export type Choices = Omit<Settings,"bank"> & {transfer:boolean; slug:string};
export const defaults:Settings = {pickup:false,cod:false,zones:[],bank:null};
export const states = ["New","Confirmed","Dispatched","Delivered","Cancelled"] as const;
export type Stage = typeof states[number];
export type Line = {id:string; name:string; quantity:number; price:number; size:string};
export type Sale = {
  id:string; ref:string; store:string; seller:string; slug:string; created:number;
  customer:string; phone:string; address:string; note:string; lines:Line[];
  zone:string; fee:number|null; subtotal:number; method:"Transfer"|"Arrange"|"Upon delivery";
  stage:Stage; paid:number|null; reported:boolean; bank:Bank|null
};
export type Stats = {orders:number; paid:number; revenue:number; top:{name:string; units:number}[]};
export function choices(slug:string,s:Settings):Choices {
  return {slug, pickup:s.pickup, zones:s.zones, cod:s.cod, transfer:!!s.bank};
}
export function total(o:Sale) {return o.subtotal+(o.fee??0)}
export function status(o:Sale) {
  if (o.stage==="Confirmed") return o.paid?"Paid":o.reported?"Check transfer":"Awaiting payment";
  return o.stage;
}
export async function orders<T>(body:object,user?:User):Promise<T>{
  const headers:Record<string,string>={"Content-Type":"application/json"};
  if(user) headers.Authorization="Bearer "+await user.getIdToken();
  const res=await fetch("/api/orders",{method:"POST",headers,body:JSON.stringify(body),cache:"no-store"});
  const result=await res.json().catch(()=>null);
  if(!res.ok || !result) throw new Error(result?.message || "Unable to load your order. Try again.");
  return result;
}
export function errorText(e:unknown){return e instanceof Error?e.message:"Please retry."}
