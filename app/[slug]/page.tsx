import { LoadingView } from "@/app/_components/loading-view";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { validateShopSlug } from "@/lib/business";
import { findPublishedShop } from "@/lib/public-shop";
import { Storefront } from "../_storefront/storefront";
import { WebsiteView } from "../_storefront/website-view";

export const metadata: Metadata = { title: "Storefront | EazyHub" };

async function PublishedShop({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const { slug } = await params;
  if (validateShopSlug(slug)) notFound();
  const storefront = await findPublishedShop(slug);
  if (!storefront) notFound();

  return <main>{storefront.site ? <WebsiteView {...storefront} site={storefront.site} page="home" slug={slug} />
    : <Storefront {...storefront} />}</main>;
}

export default function ShopPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<LoadingView shop message="Loading shop…" />}>
      <PublishedShop params={params} />
    </Suspense>
  );
}
