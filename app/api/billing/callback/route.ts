import { completePayment } from "@/lib/paystack";

export async function GET(request: Request) {
  const reference = new URL(request.url).searchParams.get("reference");
  const params = new URLSearchParams();
  if (reference && /^eazy-[a-f0-9]{32}$/.test(reference)) {
    await completePayment(reference).catch(() => {});
    params.set("reference", reference);
  }
  return new Response(null, { status: 303, headers: {
    Location: `/dashboard/billing${params.size ? `?${params}` : ""}`, "Cache-Control": "no-store",
  } });
}
