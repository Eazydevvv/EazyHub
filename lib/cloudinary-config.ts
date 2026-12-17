import "server-only";

export function cloudinaryConfig() {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const key = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (cloud && /^[a-zA-Z0-9_-]{1,64}$/.test(cloud) && key && secret) return { cloud, key, secret };
  return null;
}
