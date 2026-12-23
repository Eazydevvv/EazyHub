import { Store } from "lucide-react";

export function LoadingView({ message, shop = false }: { message: string; shop?: boolean }) {
  if (shop) return <main className="shop-placeholder" role="status" aria-label={message}>
    <div aria-hidden="true"><i /><i /></div>
    <section aria-hidden="true"><div><i /><i /><i /></div><i /></section>
    <aside aria-hidden="true"><i /><i /><i /><i /></aside>
  </main>;
  return <main className="hub-opening" role="status">
    <div className="hub-mark"><Store size={30} aria-hidden="true" /></div>
    <strong>eazyhub<span>.</span></strong>
    <p>{message}</p>
    <div className="hub-track" aria-hidden="true" />
  </main>;
}
