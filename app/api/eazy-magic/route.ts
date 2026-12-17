import { founderAuth } from "@/lib/firebase-admin";
import { magicConfig } from "@/lib/magic/config";
import { generateMagic } from "@/lib/magic/generate";
import { finishMagic, MagicError, releaseMagic, reserveMagic } from "@/lib/magic/policy";
import { writingLimits, writingOperations, type WritingTarget, type WritingOperation, type MagicRequest, type MagicResult } from "@/lib/magic/types";

export const maxDuration = 30;

function reject(message: string, status: number, retryAfter?: number) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  if (retryAfter) headers.set("Retry-After", String(retryAfter));
  return Response.json({ message }, { status, headers });
}

async function readRequest(request: Request): Promise<MagicRequest | null> {
  if (!request.body || !request.headers.get("content-type")?.startsWith("application/json")
    || Number(request.headers.get("content-length")) > 8192) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 8192) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    const input = JSON.parse(text + decoder.decode()) as Record<string, unknown> | null;
    if (!input || typeof input !== "object" || Array.isArray(input)) return null;
    const keys = Object.keys(input);
    if (input.action === "writing" && typeof input.target === "string" && Object.hasOwn(writingLimits, input.target)
      && typeof input.operation === "string" && Object.hasOwn(writingOperations, input.operation) && typeof input.text === "string"
      && keys.every((key) => ["action", "target", "operation", "text", "productId"].includes(key))) {
      const target = input.target as WritingTarget;
      const operation = input.operation as WritingOperation;
      const text = input.text.trim();
      const productId = input.productId;
      if (text.length < 3 || text.length > writingLimits[target] || text.includes("\0")) return null;
      if (productId !== undefined && (target !== "product" || typeof productId !== "string" || !/^slot-(0[1-9]|10)$/.test(productId))) return null;
      return { action: "writing", target, operation, text, ...(typeof productId === "string" ? { productId } : {}) };
    }
    if ((input.action === "design" || input.action === "website") && keys.length === 2 && typeof input.brief === "string") {
      const brief = input.brief.trim();
      if (brief.length > 0 && brief.length <= (input.action === "website" ? 1000 : 650)) return { action: input.action, brief };
    }
    if (input.action === "business" && keys.length === 1) return { action: "business" };
    if (input.action === "product" && keys.length === 2 && typeof input.productId === "string"
      && /^slot-(0[1-9]|10)$/.test(input.productId)) return { action: "product", productId: input.productId };
    return null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const token = /^Bearer ([^\s]+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token || token.length > 8192) return reject("Log in again to use Eazy Magic.", 401);

  const config = magicConfig();
  if (!config) return reject("Eazy Magic is unavailable right now. You can still make changes manually.", 503);

  let auth;
  try {
    auth = founderAuth();
  } catch {
    return reject("Eazy Magic is unavailable right now.", 503);
  }

  let uid: string;
  try {
    const session = await auth.verifyIdToken(token, true);
    uid = session.uid;
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) return reject("This account couldn’t be verified.", 401);
  } catch {
    return reject("Couldn’t verify your sign-in. Please log in again.", 401);
  }

  const input = await readRequest(request);
  if (!input) return reject("Check the requested action and the length of your text.", 400);

  let reservation: Awaited<ReturnType<typeof reserveMagic>> | undefined;
  try {
    reservation = await reserveMagic(uid, input);
    const suggestion = await generateMagic(config, reservation.source);
    const remaining = await finishMagic(reservation);
    reservation = undefined;
    return Response.json({ suggestion, remaining } satisfies MagicResult, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (reservation) await releaseMagic(reservation).catch(() => {});
    if (error instanceof MagicError) return reject(error.message, error.status, error.retryAfter);
    return reject("Eazy Magic couldn’t generate a suggestion. Try again in a moment.", 502);
  }
}
