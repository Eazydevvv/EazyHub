import {type Sale,total} from "@/lib/orders";
import {formatNaira as money} from "@/lib/product";
import {write,qr,save} from "./art";

// JPEG-backed PDF keeps the naira glyph and shop names intact on mobile.
function pdf(pages:HTMLCanvasElement[]){
  const chunks:Uint8Array<ArrayBuffer>[]=[];
  const offset:number[]=[];
  let size=0;
  const add=(value:string|Uint8Array<ArrayBuffer>)=>{
    const bytes=typeof value==="string"?new TextEncoder().encode(value):value;
    chunks.push(bytes);size+=bytes.length;
  };
  const obj=(id:number,body:string)=>{offset[id]=size;add(id+" 0 obj\n"+body+"\n")};
  add("%PDF-1.4\n");
  obj(1,"<< /Type /Catalog /Pages 2 0 R >>\nendobj");
  obj(2,"<< /Type /Pages /Count "+pages.length+" /Kids ["+pages.map((_,i)=>(3+i*3)+" 0 R").join(" ")+"] >>\nendobj");
  pages.forEach((page,i)=>{
    const id=3+i*3;
    const jpeg=Uint8Array.from(atob(page.toDataURL("image/jpeg",.95).split(",")[1]),v=>v.charCodeAt(0));
    obj(id,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 840] /Resources << /XObject << /Im ${id+1} 0 R >> >> /Contents ${id+2} 0 R >>\nendobj`);
    obj(id+1,`<< /Type /XObject /Subtype /Image /Width 1200 /Height 1680 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream`);
    add(jpeg);add("\nendstream\nendobj\n");
    const stream="q 600 0 0 840 0 0 cm /Im Do Q\n";
    obj(id+2,`<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj`);
  });
  const start=size;
  add("xref\n0 "+offset.length+"\n0000000000 65535 f \n");
  for(let i=1;i<offset.length;i++)add(String(offset[i]).padStart(10,"0")+" 00000 n \n");
  add("trailer\n<< /Size "+offset.length+" /Root 1 0 R >>\nstartxref\n"+start+"\n%%EOF");
  return new Blob(chunks,{type:"application/pdf"});
}
export function downloadReceipt(o:Sale,url:string){
  if(!o.paid)return;
  const pages=[],ink="#123e31";
  for(let i=0;i<o.lines.length;i+=10){
    const page=document.createElement("canvas");page.width=1200;page.height=1680;
    const c=page.getContext("2d")!;
    c.fillStyle="white";c.fillRect(0,0,1200,1680);
    c.fillStyle=ink;c.fillRect(0,0,1200,246);
    write(c,o.store,76,98,58,1040,"white");
    write(c,"PAYMENT RECEIPT    /    "+o.ref,76,183,32,1000,"#c4f6cf");
    write(c,o.customer,76,331,40,1020,ink);
    write(c,new Date(o.paid).toLocaleString("en-NG",{timeZone:"Africa/Lagos"})+" WAT    ·    "+o.method,76,386,30,1040,ink,400);
    o.lines.slice(i,i+10).forEach((l,j)=>{
      const y=478+j*65;
      write(c,l.quantity+" × "+l.name+(l.size?" · "+l.size:""),76,y,32,730,ink,400);
      write(c,money(l.quantity*l.price),1124,y,32,275,ink,600,"right");
    });
    if(i+10>=o.lines.length){
      write(c,o.zone,76,1160,32,720,ink);
      write(c,money(o.fee??0),1124,1160,32,280,ink,600,"right");
      c.fillStyle="#e9f5ec";c.fillRect(60,1192,1080,120);
      write(c,"Total paid",90,1270,44,420,ink);
      write(c,money(total(o)),1110,1270,44,560,ink,700,"right");
    }
    qr(c,url,895,1360,240);
    write(c,"Payment confirmed by the seller.",76,1440,32,795,ink);
    write(c,"Scan to view the private order. Keep this receipt private.",76,1500,28,790,ink,400);
    write(c,"eazyhub.    /    "+(i/10+1)+" of "+Math.ceil(o.lines.length/10),76,1590,28,740,ink);
    pages.push(page);
  }
  const href=URL.createObjectURL(pdf(pages));save(href,o.ref+".pdf");setTimeout(()=>URL.revokeObjectURL(href),60000);
}
