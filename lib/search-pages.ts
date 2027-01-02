import "server-only";
import {adminFirestore} from "./firebase-admin";
import {validateShopSlug} from "./business";
import {findPublishedShop} from "./public-shop";

export const mainPages=["/","/demo","/pricing/custom","/privacy","/terms","/terms/refunds"];

export async function publicPaths(){
  const paths=new Set(mainPages);
  const db=adminFirestore();
  const shops=await db.collection("businesses").where("status","==","live").select("slug","ownerId").get();
  const candidates=shops.docs.filter(doc=>doc.id===doc.get("ownerId")).map(doc=>doc.get("slug"))
    .filter((slug):slug is string=>typeof slug==="string" && !validateShopSlug(slug));
  for(let i=0;i<candidates.length;i+=6){
    await Promise.all(candidates.slice(i,i+6).map(async slug=>{
      const store=await findPublishedShop(slug,true);
      if(!store)return;
      paths.add("/"+slug);
      for(const page of store.site?.pages??[]){
        if(typeof page.slug==="string" && page.slug!=="home" && /^[a-z0-9][a-z0-9-]{0,39}$/.test(page.slug))
          paths.add("/"+slug+"/"+page.slug);
      }
    }));
  }
  return [...paths].sort();
}
