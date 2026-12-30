"use client";
import {useState} from "react";
import type {User} from "firebase/auth";
import {ChartNoAxesCombined, RefreshCw} from "lucide-react";
import type {Report} from "@/lib/launch-metrics";
import {formatPlanPrice} from "@/lib/plans";
import "./report.css";

const rate=(a:number,b:number)=>b?(100*a/b).toFixed(1)+"%":"—";
export function LaunchReport({user}:{user:User}){
  const [report,set]=useState<Report>();
  const [loading,busy]=useState(false);
  const [error,fail]=useState(false);
  async function load(){
    busy(true);fail(false);
    try{
      const res=await fetch("/api/admin/metrics",{cache:"no-store",headers:{Authorization:"Bearer "+await user.getIdToken()}});
      if(!res.ok) throw Error();
      set(await res.json());
    }catch{fail(true)}finally{busy(false)}
  }
  const visitors=report?.rows.reduce((n,row)=>n+row.visitors,0)??0;
  const buyers=report?.rows.reduce((n,row)=>n+row.paid,0)??0;
  return <section className="eh-report" aria-label="Launch analytics">
    <header><h2><ChartNoAxesCombined size={20}/> Launch analytics</h2>
      <button type="button" onClick={load} disabled={loading}><RefreshCw size={16}/>{loading?"Loading…":report?"Refresh":"View report"}</button></header>
    {error&&<p role="alert">Couldn’t refresh the report. Sign in again and retry.</p>}
    {report&&<>
      <p><strong>{report.mode==="test"?"TEST • Simulated payments only":"LIVE • Gross Paystack receipts"}</strong> · All time</p>
      <dl>{[
        ["Paystack gross",formatPlanPrice(report.gross)],["Successful payments",report.transactions],
        ["Paid shop owners",report.buyers],["Spots left",report.remaining+" / "+report.limit],
        ["Firebase accounts",report.accounts??"Unavailable"],["Self-service shops",report.businesses],
        ["Never paid",report.unpaid],["Available now",report.available],
      ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <p>Gross includes renewals and extra product slots, before fees or refunds. Manual payments don’t add revenue here. Accounts include founders. Available spots exclude checkout holds.</p>
      <h3>Where customers came from</h3>
      <p>{visitors} opted-in visitors · {rate(buyers,visitors)} visitor-to-paid conversion</p>
      <div className="eh-table"><table><thead><tr>{["Source","Visits","Signups","Shops","Paid"].map(t=><th key={t}>{t}</th>)}</tr></thead>
      <tbody>{report.rows.map(r=><tr key={r.source}><th scope="row">{r.source==="direct"?"Other":r.source}</th>
        <td>{r.visitors}</td><td>{r.registrations}</td><td>{r.shops}</td><td>{r.paid}</td></tr>)}</tbody></table></div>
      <p>First source per consenting browser for 30 days. Estimates start when tracking is installed. {report.unassigned} paid owners have no recorded source.</p>
    </>}
  </section>;
}
