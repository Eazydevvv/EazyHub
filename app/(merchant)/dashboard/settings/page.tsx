import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Business settings | EazyHub" };

export default function SettingsPage() {
  redirect("/dashboard/website?tab=business");
}
