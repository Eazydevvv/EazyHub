import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Storefront design | EazyHub" };

export default function DesignPage() {
  redirect("/dashboard/website?tab=design");
}
