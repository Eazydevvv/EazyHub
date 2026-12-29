import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  icons: { icon: "/eazyhub/icon.png", apple: "/eazyhub/apple-icon.png" },
  title: "EazyHub | Online Shops for Nigerian Businesses",
  description:
    "Give your business its own storefront. Share one shop link and take orders through WhatsApp.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className="min-h-screen flex flex-col">{children}</body>
    </html>
  );
}
