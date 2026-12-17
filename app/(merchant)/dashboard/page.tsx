import type { Metadata } from "next";
import { MerchantDashboard } from "../_components/merchant-dashboard";

export const metadata: Metadata = {
  title: "Dashboard | EazyHub",
  description: "Manage your business on EazyHub.",
};

export default function DashboardPage() {
  return <MerchantDashboard />;
}
