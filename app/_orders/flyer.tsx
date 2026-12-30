"use client";
import {useEffect,useRef,useState} from "react";
import {Download,Share2,X} from "lucide-react";
import {formatNaira,type Product} from "@/lib/product";
import {imageUrl,type ShopImage} from "@/lib/shop-image";
import type {Business} from "@/lib/business";
import {qr,save,write} from "./art";
import "./orders.css";

const styles=[
  ["Signature","#123e30","#f9f6ea","#c7f5aa","IN STORE","Georgia"],
  ["Luxury","#231c19","#fff0d9","#e9bf89","THE COLLECTION","Georgia"],
  ["Bold","#272144","#ffffff","#edff54","ON THE SHELF","Arial"],
  ["Beauty","#52253e","#ffedf2","#ffa9ba","BEAUTY EDIT","Georgia"],
  ["Food","#592616","#fff5da","#ffb74e","ON THE MENU","Georgia"],
  ["New arrival","#0c2847","#ffffff","#a0dcff","JUST IN","Arial"],
] as const;
function photo(asset?:ShopImage){
  return new Promise<HTMLImageElement|null>(resolve=>{
    if(!asset)return resolve(null);
    const image=new Image();image.crossOrigin="anonymous";
    image.onload=()=>resolve(image);image.onerror=()=>resolve(null);
    image.src=imageUrl(asset,1200);
  });
}
function draw(canvas:HTMLCanvasElement,b:Business,p:Product,h:number,index:number,img:HTMLImageElement|null,logo:HTMLImageElement|null){
  const [,bg,fg,accent,label,face]=styles[index];
  const url=location.origin+"/"+b.slug;
  canvas.width=1080;canvas.height=h;
  const c=canvas.getContext("2d")!;
  const status=h===1920,top=status?148:54,bottom=status?188:42;
  const photoY=top+116, photoH=h-bottom-410-photoY;
  c.fillStyle=bg;c.fillRect(0,0,1080,h);
  if(logo){
    c.save();c.beginPath();c.arc(100,top+39,39,0,Math.PI*2);c.clip();c.fillStyle="white";c.fillRect(61,top,78,78);
    const scale=78/Math.max(logo.width,logo.height);
    c.drawImage(logo,100-logo.width*scale/2,top+39-logo.height*scale/2,logo.width*scale,logo.height*scale);c.restore();
  }
  write(c,b.name,logo?157:60,top+56,52,logo?610:700,fg,700,"left",face);
  write(c,label,1010,top+49,25,225,accent,700,"right");
  c.save();c.beginPath();c.roundRect(60,photoY,960,photoH,index===2?0:42);c.clip();
  c.fillStyle="#f7f5ef";c.fillRect(60,photoY,960,photoH);
  if(img){
    const scale=Math.min(960/img.width,photoH/img.height);
    c.drawImage(img,540-img.width*scale/2,photoY+(photoH-img.height*scale)/2,img.width*scale,img.height*scale);
  }else write(c,p.category||b.name,540,photoY+photoH/2,76,840,bg,700,"center",face);
  c.restore();
  const y=photoY+photoH;
  const title=index===2?p.name.toUpperCase():p.name;
  write(c,title,60,y+94,74,960,fg,700,"left",face);
  write(c,formatNaira(p.priceKobo),60,y+195,76,676,accent,800);
  write(c,p.sizes.length?"Sizes    "+p.sizes.join("  /  "):p.category,60,y+251,32,675,fg,500);
  write(c,"SCAN TO SHOP    →",60,y+322,27,610,accent);
  write(c,url.replace(/^https?:\/\//,""),60,y+381,36,690,fg);
  qr(c,url,776,y+132,244);
}
export default function Flyer({business,product,onClose}:{business:Business;product:Product;onClose:()=>void}){
  const canvas=useRef<HTMLCanvasElement>(null),dialog=useRef<HTMLDialogElement>(null);
  const [height,size]=useState(1920),[index,style]=useState(0),[message,say]=useState(""),[ready,set]=useState(false);
  const [image,select]=useState(0);
  useEffect(()=>{dialog.current?.showModal()},[]);
  useEffect(()=>{
    let active=true;
    Promise.all([photo(product.images[image]),photo(business.brand.logo)]).then(([img,logo])=>{
      if(!active||!canvas.current)return;
      if(product.images[image]&&!img)throw Error();
      draw(canvas.current,business,product,height,index,img,logo);
      say(product.images.length?"":"Add a product photo for a picture flyer.");set(true);
    }).catch(()=>{if(active)say("The photo could not load. Reopen the flyer or try a different photo.")});
    return()=>{active=false};
  },[business,product,height,index,image]);
  async function share(){
    try{
      const blob=await new Promise<Blob|null>(done=>canvas.current!.toBlob(done));
      if(!blob)throw Error();
      const file=new File([blob],"eazyhub.png",{type:"image/png"});
      if(!navigator.canShare?.({files:[file]}))throw Error();
      await navigator.share({files:[file],text:location.origin+"/"+business.slug});
    }catch(e){if((e as Error).name!=="AbortError")say("Download the image, then choose it in WhatsApp Status.")}
  }
  return <dialog ref={dialog} aria-label="Create flyer" className="flyDialog" onCancel={onClose}><div className="eh panel">
    <div className="pair"><h2>Create flyer</h2><button onClick={onClose} aria-label="Close"><X size={18}/></button></div>
    <div className="row">
      <label>Layout<select value={index} onChange={e=>{set(false);style(+e.target.value)}}>{styles.map(([name],i)=><option value={i} key={name}>{name}</option>)}</select></label>
      <label>Size<select value={height} onChange={e=>{set(false);size(+e.target.value)}}><option value={1920}>Status · 9:16</option><option value={1350}>Portrait · 4:5</option><option value={1080}>Square · 1:1</option></select></label>
      {product.images.length>1&&<label>Photo<select value={image} onChange={e=>{set(false);select(+e.target.value)}}>{product.images.map((_,i)=><option key={i} value={i}>Photo {i+1}</option>)}</select></label>}
    </div>
    <canvas ref={canvas} style={{width:"auto",maxWidth:"100%",maxHeight:"43dvh",margin:"auto",borderRadius:14,opacity:ready?1:.25}}/>
    <small role="status">{message} Check that your shop link is live before posting.</small>
    <div className="row"><button className="solid" disabled={!ready} onClick={()=>save(canvas.current!.toDataURL(),"EazyHub-"+business.slug+".png")}><Download size={16}/>Download</button>
    <button disabled={!ready} onClick={share}><Share2 size={16}/>Share</button></div>
  </div></dialog>
}
