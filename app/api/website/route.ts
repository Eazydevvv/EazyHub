import { limitedJson, merchantSession, privateJson } from "@/lib/server-request";
import { manageWebsite, WebsiteError } from "@/lib/website-store";

function failure(error: unknown) {
  return error instanceof WebsiteError ? privateJson({ message: error.message }, error.status)
    : privateJson({ message: "The website builder is temporarily unavailable." }, 502);
}

export async function GET(request: Request) {
  const session = await merchantSession(request);
  if (!session) return privateJson({ message: "Log in again to open the website builder." }, 401);
  try { return privateJson(await manageWebsite(session.uid, { action: "read" })); } catch (error) { return failure(error); }
}

export async function POST(request: Request) {
  const session = await merchantSession(request);
  if (!session) return privateJson({ message: "Log in again to update your website." }, 401);
  const input = await limitedJson(request, 512 * 1024).catch(() => null);
  if (!input || typeof input.revision !== "number" || !Number.isSafeInteger(input.revision) || input.revision < 0) {
    return privateJson({ message: "This website request is invalid." }, 400);
  }
  try {
    const { action, revision } = input;
    if (action === "save") return privateJson(await manageWebsite(session.uid, { action, revision, site: input.site }));
    if (action === "publish" || action === "unpublish") return privateJson(await manageWebsite(session.uid, { action, revision }));
    return privateJson({ message: "Choose a valid website action." }, 400);
  } catch (error) { return failure(error); }
}
