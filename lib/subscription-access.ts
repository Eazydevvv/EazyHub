export type PaymentWindow = {
  startsAt?: { toMillis(): number };
  expiresAt?: { toMillis(): number };
};

export function subscriptionWindow(payment: PaymentWindow | undefined, now: number) {
  const start = payment?.startsAt?.toMillis?.();
  const end = payment?.expiresAt?.toMillis?.();
  if (start === undefined || end === undefined || !Number.isFinite(start) || !Number.isFinite(end)
    || now < start || now >= end) return null;
  return { start, end };
}

function anniversary(start: Date, years: number) {
  const year = start.getUTCFullYear() + years;
  const month = start.getUTCMonth();
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const date = new Date(start);
  date.setUTCFullYear(year, month, Math.min(start.getUTCDate(), lastDay));
  return date;
}

export function subscriptionYear(startMs: number, nowMs: number) {
  const start = new Date(startMs);
  const now = new Date(nowMs);
  const years = now.getUTCFullYear() - start.getUTCFullYear();
  const current = anniversary(start, years);
  return (current > now ? anniversary(start, years - 1) : current).toISOString().slice(0, 10);
}
