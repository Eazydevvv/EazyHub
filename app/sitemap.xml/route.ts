import {connection} from "next/server";
import {mainPages,publicPaths} from "@/lib/search-pages";

let cached:{paths:string[];until:number}|undefined;
let pending:Promise<string[]>|undefined;
async function pages(){
  if(process.env.PAYSTACK_MODE?.trim()!=="live"||process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID!=="eazyhub-53e06")return mainPages;
  if(cached&&cached.until>Date.now())return cached.paths;
  pending??=publicPaths().then(paths=>{
    cached={paths,until:Date.now()+300000};
    return paths;
  }).catch(()=>{
    console.warn("Sitemap: storefront list unavailable. Check production Firestore access.");
    cached={paths:mainPages,until:Date.now()+60000};
    return mainPages;
  }).finally(()=>{pending=undefined});
  return pending;
}
export async function GET(){
  await connection();
  // Only fixed routes and validated, single-segment slugs reach this list.
  const entries=(await pages()).map(path=>"<url><loc>https://www.geteazyhub.com.ng"+path+"</loc></url>");
  return new Response(['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',...entries,'</urlset>'].join("\n"),
    {headers:{"Content-Type":"application/xml; charset=utf-8","Cache-Control":"public, max-age=60, s-maxage=60"}});
}
