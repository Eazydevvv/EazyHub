import { founderAuth } from "@/lib/firebase-admin";

const MAX_LOOKUP_BYTES = 8192;

async function readOwners(request: Request) {
  if (!request.body || Number(request.headers.get("content-length")) > MAX_LOOKUP_BYTES) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let body = "";

  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > MAX_LOOKUP_BYTES) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(chunk.value, { stream: true });
    }
    body += decoder.decode();

    const { owners }: { owners?: unknown } = JSON.parse(body);
    if (!Array.isArray(owners) || owners.length > 50 || !owners.every((uid) =>
      typeof uid === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(uid))) return null;

    return [...new Set(owners)] as string[];
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const bearer = /^Bearer ([^\s]+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!bearer || bearer.length > 8192) {
    return Response.json({ message: "Log in to continue." }, { status: 401 });
  }

  let auth;
  try {
    auth = founderAuth();
  } catch {
    return Response.json({ message: "Owner name lookup is unavailable." }, { status: 503 });
  }

  try {
    const session = await auth.verifyIdToken(bearer, true);
    if (session.founder !== true) {
      return Response.json({ message: "Founder access required." }, { status: 403 });
    }
  } catch {
    return Response.json({ message: "Couldn’t verify founder access." }, { status: 401 });
  }

  const uids = await readOwners(request);
  if (!uids) return Response.json({ message: "Invalid owner lookup request." }, { status: 400 });
  if (!uids.length) return Response.json({ owners: [] }, { headers: { "Cache-Control": "private, no-store" } });

  try {
    const results = await auth.getUsers(uids.map((uid) => ({ uid })));
    return Response.json({
      owners: results.users.map((user) => ({ uid: user.uid, name: user.displayName, email: user.email })),
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ message: "Owner name lookup is unavailable." }, { status: 503 });
  }
}
