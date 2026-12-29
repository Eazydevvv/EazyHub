
import {
  BillingError,
  completePayment,
  initializePayment,
  merchantBilling,
} from "@/lib/paystack";

import { isPaidPlan } from "@/lib/plans";
import { isCapacityTier } from "@/lib/product-capacity";
import {
  limitedJson,
  merchantSession,
  privateJson,
} from "@/lib/server-request";

function failure(error: unknown) {
  if (process.env.NODE_ENV === "development") {
    console.error("BILLING ERROR:", {
      name: error instanceof Error ? error.name : typeof error,
      code: (error as { code?: unknown })?.code,
      status: error instanceof BillingError ? error.status : undefined,
    });
  }

  return error instanceof BillingError
    ? privateJson({ message: error.message }, error.status)
    : privateJson(
        { message: "Billing is temporarily unavailable. Try again shortly." },
        502
      );
}

export async function GET(request: Request) {
  try {
    const session = await merchantSession(request);

    if (!session) {
      return privateJson(
        { message: "Log in again to view billing." },
        401
      );
    }

    const summaryOnly =
      new URL(request.url).searchParams.get("summary") === "1";

    const billing = await merchantBilling(session.uid, summaryOnly);

    return privateJson(billing);
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await merchantSession(request);

    if (!session) {
      return privateJson(
        { message: "Log in again to manage billing." },
        401
      );
    }

    const body = await limitedJson(request, 1024).catch(() => null);

    if (!body) {
      return privateJson(
        { message: "This billing request is invalid." },
        400
      );
    }

    if (body.action === "verify" && typeof body.reference === "string") {
      return privateJson({
        status: await completePayment(body.reference, {
          uid: session.uid,
        }),
      });
    }

    if (body.action === "initialize-capacity" && isCapacityTier(body.capacity) && session.email) {
      return privateJson({ url: await initializePayment(session.uid, session.email, "eazy-order", body.capacity) });
    }

    if (
      body.action === "initialize" &&
      isPaidPlan(body.plan) &&
      session.email
    ) {
      return privateJson({
        url: await initializePayment(session.uid, session.email, body.plan, undefined,
          typeof body.displayedAmount === "number" ? body.displayedAmount : undefined),
      });
    }

    return privateJson(
      { message: "Select a valid billing action." },
      400
    );
  } catch (error) {
    return failure(error);
  }
}
