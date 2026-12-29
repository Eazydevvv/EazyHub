import "server-only";
import { existsSync } from "node:fs";
import { serverIssue } from "./server-diagnostics";

function authDiagnostic(reason: string, error?: unknown) {
  if (process.env.NODE_ENV !== "development") {
    if (error) serverIssue("session", error);
    return;
  }

  const code = (error as { code?: unknown } | undefined)?.code;
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  let category = reason;

  if (/certificate|self.signed|unable_to_verify|cert_has_expired|issuer certificate/.test(message)) {
    category = "TLS certificate trust";
  } else if (/could not load.*credential|default credentials|enoent|credential.*file/.test(message)) {
    category = "Admin credential configuration";
  } else if (/project.*match|audience|incorrect.*aud|incorrect.*iss/.test(message)) {
    category = "Firebase project mismatch";
  } else if (/permission|not authorized|forbidden/.test(message)) {
    category = "Admin permission";
  }

  const credentialPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  const caPath = process.env.NODE_EXTRA_CA_CERTS;

  console.warn("EAZYHUB SERVER AUTH:", {
    reason: category,
    code: typeof code === "string" || typeof code === "number" ? code : undefined,
    project: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    inlineCredentialConfigured: Boolean(process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON),
    credentialFileConfigured: Boolean(credentialPath),
    credentialFileExists: Boolean(credentialPath && existsSync(credentialPath)),
    extraCAConfigured: Boolean(caPath),
    extraCAFileExists: Boolean(caPath && existsSync(caPath)),
  });
}

export async function merchantSession(request: Request) {
  const token = /^Bearer ([^\s]{1,8192})$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) {
    authDiagnostic("Missing or invalid Authorization header");
    return null;
  }
  try {
    const { founderAuth } = await import("./firebase-admin");
    const session = await founderAuth().verifyIdToken(token, true);
    if (!/^[\w-]{1,128}$/.test(session.uid)) {
      authDiagnostic("Invalid UID format");
      return null;
    }
    return session;
  } catch (error) {
    authDiagnostic("Firebase Admin token verification failed", error);
    return null;
  }
}

export function privateJson(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function limitedBody(request: Request, limit: number) {
  if (!request.body || Number(request.headers.get("content-length")) > limit) throw new Error("Invalid body");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return Buffer.concat(chunks, size);
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        throw new Error("Invalid body");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
}

export async function limitedJson(request: Request, limit: number): Promise<Record<string, unknown>> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new Error("Invalid body");
  const body: unknown = JSON.parse((await limitedBody(request, limit)).toString("utf8"));
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Invalid body");
  return body as Record<string, unknown>;
}

