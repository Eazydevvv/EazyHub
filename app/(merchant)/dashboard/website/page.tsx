import { cloudinaryConfig } from "@/lib/cloudinary-config";
import { magicConfigured } from "@/lib/magic/config";
import { Suspense } from "react";
import { MyWebsite } from "../../_components/my-website";

export default function WebsiteBuilderPage() {
  return <Suspense fallback={<main className="merchant-dashboard"><div className="merchant-skeleton activation-skeleton" role="status" aria-label="Loading My Website" /></main>}>
    <MyWebsite images={Boolean(cloudinaryConfig())} ai={magicConfigured()} />
  </Suspense>;
}
