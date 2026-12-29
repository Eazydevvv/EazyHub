import { adminFirestore } from "@/lib/firebase-admin";
import { holidayQuote, ledger, offerPath } from "@/lib/launch-offer";
import { paymentMode, paystackConfiguration } from "@/lib/paystack-config";


export async function GET() {
  const mode = paymentMode();
  const headers = { "Cache-Control": "public, max-age=5, s-maxage=10" };

  try {
    if (paystackConfiguration().issues.length) throw new Error("Checkout unavailable");
    const snapshot = await adminFirestore().doc(offerPath(mode)).get();
    return Response.json({ ...holidayQuote(ledger(snapshot.data())), mode }, { headers });
  } catch {
    return Response.json({ unavailable: true }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
