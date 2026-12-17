import type { Metadata } from "next";
import DemoStorefront from "./storefront";

export const metadata: Metadata = {
  title: "MÉRA Studio | EazyHub Demo Shop",
  description:
    "Discover the MÉRA collection. Browse products, add to your bag and order directly through WhatsApp. Powered by EazyHub.",
};

export default function DemoPage() {
  return <DemoStorefront />;
}
