import { MAX_IMAGE_BYTES, type ShopImageKind } from "./shop-image";

export const MAX_PHONE_IMAGE_BYTES = 25 * 1024 * 1024;
const COMPRESSION_THRESHOLD = 1024 * 1024;

async function openPhoto(file: File) {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file);
    return { source: bitmap, width: bitmap.width, height: bitmap.height, dispose: () => bitmap.close() };
  }

  const url = URL.createObjectURL(file);
  const photo = new Image();
  try {
    photo.src = url;
    await photo.decode();
    return {
      source: photo, width: photo.naturalWidth, height: photo.naturalHeight,
      dispose: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

function encode(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
}

export async function prepareShopImage(file: File, kind: ShopImageKind): Promise<Blob> {
  if (file.size <= COMPRESSION_THRESHOLD) return file;

  const canvas = document.createElement("canvas");
  try {
    const photo = await openPhoto(file);
    try {
      const ceiling = kind === "logo" ? 600 : 1600;
      const scale = Math.min(1, ceiling / Math.max(photo.width, photo.height));
      canvas.width = Math.max(1, Math.round(photo.width * scale));
      canvas.height = Math.max(1, Math.round(photo.height * scale));
      const context = canvas.getContext("2d");
      if (context) {
        context.drawImage(photo.source, 0, 0, canvas.width, canvas.height);
        for (const quality of [0.82, 0.65]) {
          const output = await encode(canvas, quality);
          if (output && output.size <= MAX_IMAGE_BYTES && output.size < file.size) return output;
        }
      }
    } finally {
      photo.dispose();
    }
  } catch {
    // The original is still eligible if the device cannot decode or resize this format.
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }

  if (file.size <= MAX_IMAGE_BYTES) return file;
  throw new Error("This photo is still too large. Try a smaller JPEG, PNG or WebP image.");
}
