import "server-only";

export function magicConfig() {
  if (process.env.EAZY_MAGIC_ENABLED !== "true") return null;
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const model = process.env.OPENAI_MODEL?.trim();
  return apiKey && model ? { apiKey, model } : null;
}

export function magicConfigured() {
  return Boolean(magicConfig());
}
