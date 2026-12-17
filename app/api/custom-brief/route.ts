import { CustomAiError, draftCustomBrief } from "@/lib/custom-ai";
import { validBrief } from "@/lib/custom-brief";
import { limitedJson, privateJson } from "@/lib/server-request";

export const maxDuration = 30;

export async function POST(request: Request) {
  const body = await limitedJson(request, 10_000).catch(() => null);
  const brief = validBrief(body?.brief);
  if (!brief || body?.contactField !== "") return privateJson({ message: "Describe your business and project within the field limits." }, 400);
  try { return privateJson({ brief: await draftCustomBrief(request, brief) }); }
  catch (error) {
    return error instanceof CustomAiError ? privateJson({ message: error.message }, error.status)
      : privateJson({ message: "AI drafting is temporarily unavailable. You can still edit your own brief." }, 502);
  }
}
