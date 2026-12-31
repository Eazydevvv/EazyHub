import "server-only";

export type PaymentMode = "test" | "live";

export function paymentMode(): PaymentMode {
  return process.env.PAYSTACK_MODE?.trim() === "live" ? "live" : "test";
}

function paymentKey(mode: PaymentMode) {
  return (mode === "test"
    ? process.env.PAYSTACK_TEST_SECRET_KEY?.trim() || process.env.PAYSTACK_SECRET_KEY?.trim()
    : process.env.PAYSTACK_SECRET_KEY?.trim()) || null;
}

export function callbackOrigin() {
  try {
    const url = new URL(process.env.EAZYHUB_APP_ORIGIN?.trim() || "");
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.hostname.endsWith(".localhost");
    if ((local || url.protocol !== "https:") && (process.env.NODE_ENV === "production" || process.env.VERCEL === "1" || paymentMode() === "live")) return null;
    if (url.protocol === "https:" || (paymentMode() === "test" && url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) return url.origin;
  } catch { return null; }
  return null;
}

export function paystackConfiguration() {
  const mode = paymentMode();
  const key = paymentKey(mode);
  const issues: string[] = [];
  if (process.env.PAYSTACK_MODE?.trim() && !["live", "test"].includes(process.env.PAYSTACK_MODE.trim())) issues.push("invalid-mode");
  if (!key) issues.push("missing-secret");
  else if (!key.startsWith(`sk_${mode}_`)) issues.push("wrong-secret-mode");
  if (mode === "test") {
    const project = process.env.PAYSTACK_TEST_PROJECT_ID?.trim();
    if (!project) issues.push("missing-test-project");
    else if (project !== process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim()) issues.push("test-project-mismatch");
    if (project && project === process.env.PAYSTACK_LIVE_PROJECT_ID?.trim()) issues.push("test-live-project-overlap");
  } else {
    const project = process.env.PAYSTACK_LIVE_PROJECT_ID?.trim();
    if (!project) issues.push("missing-live-project");
    else if (project !== process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim()) issues.push("live-project-mismatch");
    if (project && project === process.env.PAYSTACK_TEST_PROJECT_ID?.trim()) issues.push("test-live-project-overlap");
  }
  if (!process.env.EAZYHUB_APP_ORIGIN?.trim()) issues.push("missing-origin");
  else if (!callbackOrigin()) issues.push("invalid-origin");
  return { mode, issues };
}

export function paymentCredentials(mode: PaymentMode) {
  const blockers = paystackConfiguration().issues.filter((issue) => !issue.endsWith("-origin"));
  return mode === paymentMode() && blockers.length === 0 ? paymentKey(mode) : null;
}
