import type {MetadataRoute} from "next";
export default function robots():MetadataRoute.Robots{
  return {rules:{userAgent:"*",allow:["/","/api/shop-icon/"],disallow:["/api/"]},
    sitemap:"https://www.geteazyhub.com.ng/sitemap.xml"};
}
