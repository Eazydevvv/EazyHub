import { holidayQuote, ledger, offerPath } from "@/lib/launch-offer";
import { paymentMode, paystackConfiguration } from "@/lib/paystack-config";
import { serverIssue } from "@/lib/server-diagnostics";

function unavailable() {
  return Response.json({unavailable:true}, {status:503,headers:{"Cache-Control":"no-store"}});
}

export async function GET() {
  try {
    const mode = paymentMode();
    // The public count only depends on selecting the correct ledger.
    // Checkout still requires every server-side payment check.
    const issues = paystackConfiguration().issues.filter(issue=>issue.includes("project") || issue==="invalid-mode");
    if (issues.length) {
      console.error("EAZYHUB_OFFER_CONFIG",issues);
      return unavailable();
    }
    const {adminFirestore} = await import("@/lib/firebase-admin");
    const snapshot = await adminFirestore().doc(offerPath(mode)).get();
    const quote = holidayQuote(ledger(snapshot.data()));
    return Response.json({...quote,mode},{headers:{"Cache-Control":"public, max-age=0, s-maxage=10"}});
  } catch (error) {
    serverIssue("launch-spots",error);
    return unavailable();
  }
}
