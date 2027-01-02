import {createElement as h} from "react";
import {ImageResponse} from "next/og";
export function GET(){
  return new ImageResponse(h("div",{style:{width:"100%",height:"100%",background:"#102f26",display:"flex",flexDirection:"column",padding:"68px 76px",color:"#faf7e9"}},
    h("div",{style:{fontSize:56,fontWeight:700,letterSpacing:-3,color:"#c0f68a"}},"eazyhub."),
    h("div",{style:{display:"flex",flexDirection:"column",fontSize:94,fontWeight:700,letterSpacing:-5,lineHeight:1.05,marginTop:62}},
      h("span",{},"One link for your shop."),h("span",{style:{color:"#c0f68a"}},"Orders on WhatsApp.")),
    h("div",{style:{display:"flex",justifyContent:"space-between",borderTop:"2px solid #446054",paddingTop:24,marginTop:64,fontSize:30}},
      h("span",{},"Built for Nigerian businesses"),h("span",{},"geteazyhub.com.ng"))),
    {width:1200,height:630});
}
