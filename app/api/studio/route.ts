import { FieldValue } from "firebase-admin/firestore";
import { merchantSession, limitedJson, privateJson } from "@/lib/server-request";
import { adminFirestore } from "@/lib/firebase-admin";
import { validShopDesign, shopDesign } from "@/lib/shop-design";
import { isShopImage } from "@/lib/shop-image";
import { isBrandColour } from "@/lib/business";

function owned(asset: unknown, uid: string, kind: string) {
  return (
    isShopImage(asset) &&
    (!process.env.CLOUDINARY_CLOUD_NAME || asset.cloud === process.env.CLOUDINARY_CLOUD_NAME) &&
    Object.keys(asset).length === 2 &&
    asset.publicId.startsWith("eazyhub/" + uid + "/" + kind + "/")
  );
}
export async function POST(request: Request) {
  const session = await merchantSession(request);
  if (!session) return privateJson({ message: "Sign in again to save." }, 401);
  const data = await limitedJson(request, 32768).catch(() => null);
  const invalid = () => privateJson({ message: "Check your design and images." }, 400);
  if (
    !data ||
    !validShopDesign(data.design) ||
    Object.keys(data).some((k) => !["design", "colour", "name", "description", "logo", "cover"].includes(k))
  )
    return invalid();
  const uid = session.uid;
  const design = shopDesign(data.design);
  if (design.studio?.slides?.some((a) => !owned(a, uid, "cover"))) return invalid();
  const changes: Record<string, unknown> = { design, updatedAt: FieldValue.serverTimestamp() };
  for (const key of ["logo", "cover"]) {
    if (!(key in data)) continue;
    if (data[key] !== null && !owned(data[key], uid, key)) return invalid();
    changes["brand." + key] = data[key] ?? FieldValue.delete();
  }
  for (const key of ["name", "description"]) {
    if (!(key in data)) continue;
    const value = data[key];
    if (
      typeof value !== "string" ||
      value.trim().length < (key === "name" ? 2 : 1) ||
      value.length > (key === "name" ? 80 : 500)
    )
      return invalid();
    changes[key] = value.trim();
  }
  if ("colour" in data) {
    if (typeof data.colour !== "string" || !isBrandColour(data.colour)) return invalid();
    changes["brand.colour"] = data.colour;
  }
  try {
    const db = adminFirestore();
    const ref = db.doc("businesses/" + uid);
    const ok = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists || snap.get("ownerId") !== uid || snap.get("plan") === "eazy-plus") return false;
      tx.update(ref, changes);
      return true;
    });
    return ok ? privateJson({ saved: true }) : privateJson({ message: "This shop is unavailable." }, 403);
  } catch {
    return privateJson({ message: "Could not save. Please retry." }, 503);
  }
}
