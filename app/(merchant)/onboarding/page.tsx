import type { Metadata } from "next";
import { MerchantOnboarding } from "../_components/merchant-onboarding";
import { setupPlanPrices, plusPageLimit } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Set up your shop | EazyHub",
  description: "Add your business details and reserve your EazyHub shop address.",
};

export default function OnboardingPage() {
  return <MerchantOnboarding prices={setupPlanPrices()} pageLimit={plusPageLimit()} />;
}
