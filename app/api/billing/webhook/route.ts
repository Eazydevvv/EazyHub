import { BillingError, completePayment, signedPaystackMode } from "@/lib/paystack";
import { limitedBody, privateJson } from "@/lib/server-request";

export async function POST(request: Request) {
  const body = await limitedBody(request, 64 * 1024).catch(() => null);
  if (!body) return privateJson({ message: "Invalid event." }, 400);
  const mode = signedPaystackMode(body, request.headers.get("x-paystack-signature"));
  if (!mode) return privateJson({ message: "Invalid signature." }, 401);
  try {
    const event = JSON.parse(body.toString("utf8"));
    if (event?.event === "charge.success" && typeof event.data?.reference === "string") {
      const status = await completePayment(event.data.reference, { mode });
      if (status !== "paid" && status !== "review") return privateJson({ message: "Payment is awaiting verification." }, 503);
    }
    return privateJson({ received: true });
  } catch (error) {
    // Ignore signed events for charges this application did not initialize.
    if (error instanceof BillingError && error.status === 404) return privateJson({ received: true });
    return privateJson({ message: "Event could not be processed." }, 503);
  }
}
