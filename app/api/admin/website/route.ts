import { adminFirestore } from "@/lib/firebase-admin";
import { merchantSession, privateJson } from "@/lib/server-request";

export async function GET(request: Request) {
  const session = await merchantSession(request);
  if (!session) return privateJson({ message: "Log in again to view this draft." }, 401);
  if (session.founder !== true) return privateJson({ message: "Founder access is required." }, 403);
  const owner = new URL(request.url).searchParams.get("owner");
  if (!owner || !/^[\w-]{1,128}$/.test(owner)) return privateJson({ message: "Invalid business reference." }, 400);
  try {
    const site = await adminFirestore().doc(`websites/${owner}`).get();
    return privateJson({ draft: site.get("draft") ?? null });
  } catch { return privateJson({ message: "Couldn’t load this website draft." }, 502); }
}
