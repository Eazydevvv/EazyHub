import type { Metadata } from "next";
import { magicConfigured } from "@/lib/magic/config";
import { cloudinaryConfig } from "@/lib/cloudinary-config";
import { MerchantProducts } from "../../_components/product-manager";

export const metadata: Metadata = { title: "Products | EazyHub" };

export default function ProductsPage() {
  return <MerchantProducts uploadsEnabled={Boolean(cloudinaryConfig())} magicAvailable={magicConfigured()} />;
}
