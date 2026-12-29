import { LoadingView } from "@/app/_components/loading-view";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { validateShopSlug } from "@/lib/business";
import { publishedStore, shopMetadata } from "@/lib/shop-branding";
import { WebsiteView } from "../../_storefront/website-view";

type Params = Promise<{ slug: string; page: string }>;

export async function generateMetadata({ params }: { params: Params }) {
  const { slug, page } = await params;
  return shopMetadata(slug, page);
}

async function PublishedPage({ params }: { params: Params }) {
  await connection();
  const { slug, page } = await params;
  if (validateShopSlug(slug) || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(page) || page === "home") notFound();
  const store = await publishedStore(slug);
  if (!store?.site?.pages.some((entry) => entry.slug === page)) notFound();
  return <main><WebsiteView {...store} site={store.site} slug={slug} page={page} /></main>;
}

export default function SitePage({ params }: { params: Params }) {
  return <Suspense fallback={<LoadingView shop message="Loading shop…" />}><PublishedPage params={params} /></Suspense>;
}
