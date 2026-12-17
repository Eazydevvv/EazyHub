import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Website preview | EazyHub" };

export default function PreviewPage() {
  redirect("/dashboard/website?tab=preview");
}
