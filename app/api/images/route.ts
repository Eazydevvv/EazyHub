import { createHash, randomUUID } from "node:crypto";
import { cloudinaryConfig } from "@/lib/cloudinary-config";
import { merchantSession } from "@/lib/server-request";
import { reserveImageUpload } from "@/lib/request-limits";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, type ShopImage } from "@/lib/shop-image";

function reject(message: string, status: number) {
  return Response.json({ message }, { status });
}

async function readImage(request: Request) {
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_IMAGE_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

function matchesImage(bytes: Uint8Array, type: string) {
  if (type === "image/jpeg") return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png") {
    return bytes.length > 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte);
  }
  const decoder = new TextDecoder();
  return bytes.length > 16
    && decoder.decode(bytes.subarray(0, 4)) === "RIFF"
    && /^WEBPVP8[ LX]$/.test(decoder.decode(bytes.subarray(8, 16)));
}

export async function POST(request: Request) {
  const token = /^Bearer ([^\s]+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token || token.length > 8192) return reject("Log in again to upload an image.", 401);

  const kind = new URL(request.url).searchParams.get("kind");
  if (kind !== "product" && kind !== "logo" && kind !== "cover") {
    return reject("Choose a product image, logo or cover image.", 400);
  }

  const type = request.headers.get("content-type") ?? "";
  if (!IMAGE_TYPES.some((imageType) => imageType === type)) return reject("Choose a JPEG, PNG or WebP image.", 415);
  if (Number(request.headers.get("content-length")) > MAX_IMAGE_BYTES) {
    return reject("Choose an image no larger than 3 MB.", 413);
  }

  try {
    const merchant = await merchantSession(request);
    if (!merchant) return reject("Log in again to upload an image.", 401);

    const config = cloudinaryConfig();
    if (!config) {
      return reject("Image hosting is being set up. You can save your changes without images.", 503);
    }

    const { cloud, key, secret } = config;
    const bytes = await readImage(request);
    if (!bytes) return reject("Choose an image no larger than 3 MB.", 413);
    if (!matchesImage(bytes, type)) return reject("The file content doesn’t match its image type.", 415);

    const reservation = await reserveImageUpload(merchant.uid);
    if (reservation === "forbidden") return reject("Set up your business or contact Customer Care before uploading images.", 403);
    if (reservation === "limited") return reject("Image upload limit reached. Wait and try again later.", 429);

    const image: ShopImage = {
      publicId: `eazyhub/${merchant.uid}/${kind}/${randomUUID().replaceAll("-", "")}`,
      cloud,
    };
    const format = type === "image/jpeg" ? "jpg" : type.split("/")[1];
    const parameters = {
      allowed_formats: format,
      overwrite: "false",
      public_id: image.publicId,
      timestamp: String(Math.floor(Date.now() / 1000)),
      transformation: kind === "logo" ? "c_limit,w_600,h_600" : "c_limit,w_1600,h_1600",
    };
    const signed = Object.entries(parameters).sort(([left], [right]) => left.localeCompare(right))
      .map(([name, value]) => `${name}=${value}`).join("&");
    const form = new FormData();
    for (const [name, value] of Object.entries(parameters)) form.set(name, value);
    form.set("api_key", key);
    form.set("signature", createHash("sha256").update(signed + secret).digest("hex"));
    form.set("file", new Blob([bytes], { type }), `image.${format}`);

    const upload = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(20000),
    });
    if (!upload.ok) return reject("The image couldn’t be uploaded. Try a different image or try again.", 502);

    const uploaded: { public_id?: string } = await upload.json();
    if (uploaded.public_id !== image.publicId) return reject("EazyHub couldn’t confirm the upload.", 502);
    return Response.json({ image }, { status: 201 });
  } catch {
    return reject("EazyHub couldn’t complete the upload. Check your connection and try again.", 502);
  }
}
