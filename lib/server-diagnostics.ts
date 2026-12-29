import "server-only";

// Never forward credentials, payment data, raw provider errors or tokens to logs.
export function serverIssue(stage: string, error: unknown) {
  const code = String((error as {code?:unknown} | null)?.code ?? "");
  const message = error instanceof Error ? error.message : "";
  const category =
    /cannot find (package|module)|failed to load external module/i.test(message) ? "dependency" :
    /project.*match|audience|incorrect.*iss/i.test(message) ? "project-mismatch" :
    /invalid launch ledger/i.test(message) ? "offer-record" :
    /permission|forbidden/i.test(message) || code === "7" ? "permission" :
    /certificate|self.signed/i.test(message) ? "certificate" :
    /credential|not configured|private key|ENOENT/i.test(message) || error instanceof SyntaxError ? "admin-credentials" :
    /deadline|timeout/i.test(message) ? "timeout" : "service";
  console.error("EAZYHUB_SERVER", {
    stage, category,
    code: /^(?:[0-9]{1,3}|(?:app|auth)\/[a-z-]{1,60}|[A-Z_]{2,40})$/.test(code) ? code : "unknown",
  });
}
