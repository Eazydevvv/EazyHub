import type { DesignSettings } from "../shop-design";
import type { Website } from "../website";

export type MagicAction = "design" | "business" | "product" | "website" | "writing";

export const writingOperations = {
  correct: "Fix spelling and grammar",
  improve: "Improve writing",
  professional: "Make professional",
  shorten: "Shorten text",
} as const;

export const writingLimits = {
  business: 500, product: 1000, headline: 80, about: 1400, service: 1400, section: 1400,
} as const;

export type WritingOperation = keyof typeof writingOperations;
export type WritingTarget = keyof typeof writingLimits;

export type MagicRequest =
  | { action: "design"; brief: string }
  | { action: "website"; brief: string }
  | { action: "writing"; operation: WritingOperation; target: WritingTarget; text: string; productId?: string }
  | { action: "business" }
  | { action: "product"; productId: string };

export type MagicSuggestion =
  | { action: "design"; settings: DesignSettings }
  | { action: "website"; site: Website }
  | { action: "writing"; text: string }
  | { action: "business" | "product"; description: string };

export type MagicResult = { suggestion: MagicSuggestion; remaining: number };

export const MAGIC_ALLOWANCE = 3;
