import Link from "next/link";
import {ArrowLeft,ArrowUpRight,MessageCircle,ShieldCheck,FileText,ReceiptText} from "lucide-react";
import {supportLink} from "@/lib/support";
import {policies} from "./content";
import {Choice} from "./choice";
import "./policy.css";

export function Policy({id}:{id:keyof typeof policies}){
 const page=policies[id];
 const Icon={privacy:ShieldCheck,terms:FileText,refunds:ReceiptText}[id];
 return <div className="eh-policy" id="top">
  <header><Link href="/" aria-label="EazyHub home">eazyhub<span>.</span></Link><Link href="/"><ArrowLeft size={16}/> Home</Link></header>
  <main>
   <nav aria-label="Policies">{Object.values(policies).map(p=><Link key={p.href} href={p.href} aria-current={page===p?"page":undefined}>{p.label}</Link>)}</nav>
   <div className="ep-heading"><Icon aria-hidden size={32}/><h1>{page.title}</h1><p>{page.intro}</p><small>Updated 31 December 2026</small></div>
   <div className="ep-layout">
    <aside><details><summary>On this page</summary>{page.sections.map(([title],i)=><a key={title} href={"#part-"+i}>{title}</a>)}</details></aside>
    <article>{page.sections.map(([title,...lines],i)=><section key={title} id={"part-"+i}>
     <h2>{title}</h2>{lines.map(line=><p key={line}>{line}</p>)}
     {id==="privacy"&&i===4&&<Choice/>}
    </section>)}
    {id!=="terms"&&<a href={id==="privacy"?"https://ndpc.gov.ng/":"https://fccpc.gov.ng/"} target="_blank" rel="noopener noreferrer">{id==="privacy"?"Nigeria Data Protection Commission":"Federal Competition and Consumer Protection Commission"} <ArrowUpRight size={15}/></a>}
    <div className="ep-help"><h2>Need help?</h2><p>Reach EazyHub on WhatsApp at +234 807 304 2250.</p>
     <a href={supportLink("Hello EazyHub, I have a question about the "+page.title+".")} target="_blank" rel="noopener noreferrer"><MessageCircle size={18}/> Contact Customer Care</a></div>
    <a href="#top">Back to top ↑</a>
    </article>
   </div>
  </main>
 </div>
}
