import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { customAiAvailable } from "@/lib/custom-ai";
import { CustomerCare } from "@/app/_components/customer-care";
import { CustomInquiry } from "./custom-inquiry";
import "./custom.css";

export const metadata = { title: "Eazy Custom | Website inquiry" };

export default function EazyCustomPage() {
  return <main className="custom-inquiry">
    <header><div className="custom-header-links"><Link href="/#pricing"><ArrowLeft size={18} aria-hidden="true" /> EazyHub pricing</Link>
      <CustomerCare context="planning a custom website" className="custom-help" /></div>
      <h1>Let’s plan your website.</h1>
      <p>Tell us about your business and what your website should do. Once your brief is ready, open it in WhatsApp to discuss the project and get a quote.</p>
    </header>
    <CustomInquiry ai={customAiAvailable()} />
  </main>;
}
