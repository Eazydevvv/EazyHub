import type { ReactNode } from "react";
import { AuthProvider } from "@/lib/auth-context";
import "./merchant.css";
import "./merchant-polish.css";

export default function MerchantLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <div className="merchant">{children}</div>
    </AuthProvider>
  );
}
export const metadata={manifest:"/eh-dashboard.webmanifest"};
