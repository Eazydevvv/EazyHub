import { LoadingView } from "@/app/_components/loading-view";
import type { Metadata } from "next";
import { Suspense } from "react";
import { FounderPreview } from "./founder-preview";
import "../../founder.css";

export const metadata: Metadata = {
  title: "Founder shop preview | EazyHub",
  robots: { index: false, follow: false },
};

export default function PreviewPage() {
  return (
    <Suspense fallback={<LoadingView message="Opening preview…" />}>
      <FounderPreview />
    </Suspense>
  );
}
