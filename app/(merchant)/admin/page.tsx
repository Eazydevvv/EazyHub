import type { Metadata } from "next";
import { FounderDashboard } from "./founder-dashboard";
import "./founder.css";

export const metadata: Metadata = {
  title: "Founder dashboard | EazyHub",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <FounderDashboard />;
}
