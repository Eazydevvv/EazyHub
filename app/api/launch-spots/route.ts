import { adminFirestore } from "@/lib/firebase-admin";
import { availability, ledger, offerPath } from "@/lib/launch-offer";
import { paymentMode, paystackConfiguration } from "@/lib/paystack-config";

export async function GET() {
  try {
    if (paystackConfiguration().issues.length) throw new Error("Checkout unavailable");
    const mode = paymentMode();
    const snapshot = await adminFirestore().doc(offerPath(mode)).get();
    return Response.json({ ...availability(ledger(snapshot.data())), mode }, {
      headers: { "Cache-Control": "public, max-age=10, s-maxage=20" },
    });
  } catch {
    return Response.json({ unavailable: true }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
