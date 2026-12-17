export const briefFields = {
  business: { label: "Business", max: 500 },
  project: { label: "Project goals", max: 750 },
  pages: { label: "Desired pages", max: 400 },
  features: { label: "Required features", max: 500 },
} as const;

export type Brief = Record<keyof typeof briefFields, string>;
export const briefKeys = Object.keys(briefFields) as (keyof Brief)[];
export const emptyBrief: Brief = { business: "", project: "", pages: "", features: "" };

export function validBrief(input: unknown): Brief | null {
  if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).length !== briefKeys.length) return null;
  const values = input as Record<string, unknown>;
  const brief = { ...emptyBrief };
  for (const key of briefKeys) {
    const value = values[key];
    if (typeof value !== "string" || value.length > briefFields[key].max || value.includes("\0")) return null;
    brief[key] = value.trim();
  }
  return brief.business && brief.project ? brief : null;
}

export function formatBrief(brief: Brief) {
  return ["Hello EazyHub, I’d like to discuss a custom website.", ...briefKeys
    .filter((key) => brief[key].trim())
    .map((key) => `${briefFields[key].label}\n${brief[key].trim()}`)].join("\n\n");
}
