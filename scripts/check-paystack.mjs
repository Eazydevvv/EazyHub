import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import nextEnv from "@next/env";
import ts from "typescript";

nextEnv.loadEnvConfig(process.cwd(), false, { info() {}, error() {} });
const compiled = ts.transpileModule(readFileSync(new URL("../lib/paystack-config.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const exported = {};
new Function("exports", "require", compiled)(exported, (name) => {
  if (name === "server-only") return {};
  throw new Error("Unexpected diagnostic import.");
});
const { mode, issues } = exported.paystackConfiguration();
console.log(JSON.stringify({ mode, ready: issues.length === 0, issues }, null, 2));

if (process.argv.includes("--probe-test-key")) {
  const key = process.env.PAYSTACK_TEST_SECRET_KEY?.trim() || process.env.PAYSTACK_SECRET_KEY?.trim();
  if (mode !== "test" || !key?.startsWith("sk_test_")) {
    console.log("Test key probe skipped. Select test mode and configure a test secret.");
  } else {
    try {
      // Read-only verification of an unused reference. This never initializes a charge.
      const response = await fetch(`https://api.paystack.co/transaction/verify/eazyhub-diagnostic-${randomUUID()}`, {
        headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(10_000),
      });
      const body = await response.json().catch(() => null);
      const missing = typeof body?.message === "string" && /transaction.*(not found|does not exist)/i.test(body.message);
      const result = missing ? "Test key authenticated. The diagnostic reference has no transaction."
        : response.status === 401 || response.status === 403 ? "Paystack rejected the configured test key."
          : "Paystack responded, but the test key could not be confirmed.";
      console.log(`${result} (HTTP ${response.status})`);
    } catch {
      console.log("Could not reach Paystack to verify the test key.");
    }
  }
}
