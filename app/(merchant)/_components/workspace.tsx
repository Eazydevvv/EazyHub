"use client";

import type { User } from "firebase/auth";
import { CreditCard, ClipboardList, Globe2, LayoutDashboard, Package, Settings2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { Business } from "@/lib/business";
import { Brand } from "./brand";
import { LogoutButton } from "./logout-button";
import { MerchantAccess } from "./merchant-access";
import { CustomerCare } from "@/app/_components/customer-care";
import { SHOP_DOMAIN } from "@/lib/business";

import {BellBox} from "@/app/_alerts/bell";
const destinations = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/website", label: "My Website", icon: Globe2 },
  { href: "/dashboard/products", label: "Products", icon: Package },
  { href: "/dashboard/orders", label: "Orders", icon: ClipboardList },
  { href: "/dashboard/billing", label: "Billing", icon: CreditCard },
  { href: "/dashboard/account", label: "Account", icon: Settings2 },
];

export function Workspace({ children }: { children: (user: User, business: Business) => ReactNode }) {
  const pathname = usePathname();

  return (
    <MerchantAccess>
      {(user, business) => business && (
        <div className="merchant-workspace">
          <header className="merchant-workspace-nav">
            <Brand href="/dashboard" />
            <nav aria-label="Merchant navigation">
              {destinations.map(({ href, label, icon: Icon }) => (
                <Link href={href} key={href} aria-current={pathname === href ? "page" : undefined}>
                  <Icon aria-hidden="true" /> {label}
                </Link>
              ))}
            </nav>
            <div className="workspace-utilities">
              <BellBox user={user} key={user.uid}/>
              <CustomerCare label="Help" context={pathname.startsWith("/dashboard/website") ? "editing my website" : "managing my dashboard"} shop={`https://${SHOP_DOMAIN}/${business.slug}`} />
              <LogoutButton />
            </div>
          </header>
          {children(user, business)}
        </div>
      )}
    </MerchantAccess>
  );
}
