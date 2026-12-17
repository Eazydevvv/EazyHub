import { MessageCircle } from "lucide-react";
import { supportLink } from "@/lib/support";

export function CustomerCare({ context, shop, label = "Customer Care", className = "merchant-logout" }: {
  context: string; shop?: string; label?: string; className?: string;
}) {
  return <a className={className} href={supportLink(`Hello EazyHub, I need help with ${context}.${shop ? `\nMy shop: ${shop}` : ""}`)}
    target="_blank" rel="noopener noreferrer">
    <MessageCircle size={17} aria-hidden="true" /> {label}
  </a>;
}
