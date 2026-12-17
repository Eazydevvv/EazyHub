"use client";

import { Store } from "lucide-react";
import { Brand } from "./brand";
import { BusinessForm } from "./business-form";
import { LogoutButton } from "./logout-button";
import { MerchantAccess } from "./merchant-access";
import type { PaidPlan } from "@/lib/plans";
import { CustomerCare } from "@/app/_components/customer-care";

export function MerchantOnboarding({ prices, pageLimit }: { prices: Record<PaidPlan, number>; pageLimit: number }) {
  return (
    <MerchantAccess onboarding>
      {(user) => (
        <main className="merchant-onboarding">
          <header className="merchant-onboarding-bar">
            <Brand />
            <LogoutButton />
          </header>
          <section className="merchant-onboarding-card" aria-labelledby="onboarding-title">
            <span className="business-feature-icon"><Store aria-hidden="true" size={22} /></span>
            <h1 id="onboarding-title">Set up your shop</h1>
            <p className="merchant-description">
              Add your business details and reserve your shop address. Your shop starts as a private draft.
            </p>
            <BusinessForm ownerId={user.uid} planOptions={{ prices, pageLimit }} />
            <CustomerCare context="setting up my website" label="Need help with setup?" />
          </section>
        </main>
      )}
    </MerchantAccess>
  );
}
