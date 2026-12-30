export const channels = ["instagram", "tiktok", "whatsapp", "x", "direct"] as const;
export type Channel = typeof channels[number];
export const channel = (v: unknown): Channel => channels.find(c => c === v) ?? "direct";

type Payment = { uid?: string; amount?: number; mode?: string; status?: string; capacity?: number };
export function totals(mode: string, payments: Payment[], sources: Map<string,Channel>,
  visits: Record<Channel,number>, shops: Set<string>, confirmed: Set<string>) {
  const buyers = new Set<string>();
  let gross = 0, transactions = 0;
  for (const p of payments) {
    if (p.mode !== mode || p.status !== "paid" || !p.uid || !Number.isSafeInteger(p.amount) || !(p.amount! > 0)) continue;
    gross += p.amount!;
    transactions++;
    if (!p.capacity) buyers.add(p.uid);
  }
  const rows = channels.map(source => {
    const users = [...sources].filter(([,s])=>s===source).map(([uid])=>uid);
    return {source, visitors:visits[source], registrations:users.length,
      shops:users.filter(uid=>shops.has(uid)).length, paid:users.filter(uid=>buyers.has(uid)).length};
  });
  return {rows, gross, transactions, buyers:buyers.size, businesses:shops.size,
    unpaid:[...shops].filter(uid=>!confirmed.has(uid)&&!buyers.has(uid)).length,
    unassigned:[...buyers].filter(uid=>!sources.has(uid)).length};
}
export type Report = ReturnType<typeof totals> & { mode:string; accounts:number|null; remaining:number; available:number; limit:number };
