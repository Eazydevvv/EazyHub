import {matrix} from "@/lib/qr.mjs";
type Ctx=CanvasRenderingContext2D;
export function qr(ctx:Ctx,url:string,x:number,y:number,width:number){
  const a:boolean[][]=matrix(url);
  const step=Math.floor(width/(a.length+8)), offset=Math.floor((width-a.length*step)/2);
  ctx.fillStyle="white";ctx.fillRect(x,y,width,width);ctx.fillStyle="#10271e";
  a.forEach((row,i)=>row.forEach((on,j)=>{if(on)ctx.fillRect(x+offset+j*step,y+offset+i*step,step,step)}));
}
export function write(c:Ctx,text:string,x:number,y:number,size:number,width:number,colour:string,bold=600,align:CanvasTextAlign="left",face="Arial"){
  c.fillStyle=colour;c.textAlign=align;c.font=bold+" "+size+"px "+face;
  c.fillText(text,x,y,width);
}
export function save(url:string,name:string){
  const a=document.createElement("a");a.download=name;a.href=url;document.body.append(a);a.click();a.remove();
}
