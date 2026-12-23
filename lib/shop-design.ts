import type { BusinessCategory } from "./business";

export const personalities = {
  luxury: { label: "Luxury", description: "Editorial imagery, elegant headings and generous space." },
  minimal: { label: "Minimal", description: "A compact introduction that brings the products forward." },
  bold: { label: "Bold", description: "Big headlines, strong shapes and high contrast." },
  vibrant: { label: "Vibrant", description: "Rounded details, welcoming type and colourful accents." },
} as const;

export const typePresets = {
  serif: "Editorial serif",
  clean: "Clean sans",
  display: "Strong display",
  rounded: "Soft rounded",
} as const;

export const productLayouts = {
  grid: "Product grid",
  editorial: "Featured first",
  list: "Product list",
} as const;

export const heroLayouts = { full: "Full width", split: "Split", centered: "Centered", overlay: "Overlay" } as const;
export type HeroLayout = keyof typeof heroLayouts;

export const fontChoices = {
  modern: "Modern sans",
  classic: "Classic serif",
  elegant: "Elegant serif",
  rounded: "Friendly rounded",
  condensed: "Bold condensed",
  mono: "Monospace",
} as const;

// Every value is a fixed local font stack, never merchant-provided CSS or URLs.
export const fontStacks: Record<keyof typeof fontChoices, string> = {
  modern: "system-ui, -apple-system, sans-serif",
  classic: "Georgia, 'Times New Roman', serif",
  elegant: "Palatino, 'Book Antiqua', Georgia, serif",
  rounded: "'Trebuchet MS', Verdana, sans-serif",
  condensed: "'Arial Narrow', Impact, sans-serif",
  mono: "'Courier New', monospace",
};

export const studioChoices = {
  headingFont: fontChoices,
  bodyFont: fontChoices,
  buttonShape: { sharp: "Square", soft: "Soft corners", pill: "Pill" },
  buttonStyle: { outline: "Outline", solid: "Filled" },
  headerStyle: { left: "Left aligned", centered: "Centered", compact: "Compact" },
  cardStyle: { plain: "Clean", bordered: "Bordered", raised: "Soft shadow" },
  imageRatio: { square: "Square", portrait: "Portrait", landscape: "Landscape" },
  coverHeight: { short: "Compact", medium: "Medium", tall: "Tall" },
  spacing: { tight: "Compact", balanced: "Balanced", airy: "Spacious" },
  sectionOrder: { products: "Products first", story: "Story first", contact: "Contact first" },
} as const;

export const studioColourFields = ["background", "heroColour", "storyColour", "footerColour", "buttonColour"] as const;
export const studioToggleFields = ["showHero", "showAbout", "showContact"] as const;
type StudioChoice = keyof typeof studioChoices;
type StudioColour = typeof studioColourFields[number];
type StudioToggle = typeof studioToggleFields[number];

export type StudioSettings = {
  [Key in StudioChoice]?: keyof (typeof studioChoices)[Key]
} & Partial<Record<StudioColour, string>> & Partial<Record<StudioToggle, boolean>>;

export type ShopDesign = {
  personality: keyof typeof personalities;
  typography: keyof typeof typePresets;
  layout: keyof typeof productLayouts;
  hero?: HeroLayout;
  coverFit?: "cover" | "contain";
  focusX?: number;
  focusY?: number;
  motion?: boolean;
  studio?: StudioSettings;
};
export type DesignSettings = ShopDesign & { colour: string };

const defaults: ShopDesign = { personality: "luxury", typography: "serif", layout: "grid" };
export const personalityType: Record<ShopDesign["personality"], ShopDesign["typography"]> = {
  luxury: "serif", minimal: "clean", bold: "display", vibrant: "rounded",
};

function knownKey<T extends object>(values: T, key: unknown): key is keyof T {
  return typeof key === "string" && Object.hasOwn(values, key);
}

const studioKeys = new Set<string>([...Object.keys(studioChoices), ...studioColourFields, ...studioToggleFields]);

export function validStudio(value: unknown): value is StudioSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const settings = value as Record<string, unknown>;
  return Object.keys(settings).every((key) => studioKeys.has(key))
    && Object.entries(studioChoices).every(([key, choices]) => !Object.hasOwn(settings, key) || knownKey(choices, settings[key]))
    && studioColourFields.every((key) => !Object.hasOwn(settings, key) || (typeof settings[key] === "string" && /^#[0-9a-fA-F]{6}$/.test(settings[key])))
    && studioToggleFields.every((key) => !Object.hasOwn(settings, key) || typeof settings[key] === "boolean");
}

function validBaseDesign(value: unknown): value is ShopDesign {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const design = value as Partial<ShopDesign>;
  return knownKey(personalities, design.personality)
    && knownKey(typePresets, design.typography)
    && knownKey(productLayouts, design.layout)
    && (design.hero === undefined || knownKey(heroLayouts, design.hero))
    && (design.coverFit === undefined || design.coverFit === "cover" || design.coverFit === "contain")
    && [design.focusX, design.focusY].every((point) => point === undefined || (Number.isInteger(point) && point >= 0 && point <= 100))
    && (design.motion === undefined || typeof design.motion === "boolean");
}

export function validShopDesign(value: unknown): value is ShopDesign {
  return validBaseDesign(value) && (value.studio === undefined || validStudio(value.studio));
}

export function shopDesign(value: unknown, category?: BusinessCategory): ShopDesign {
  if (!validBaseDesign(value)) {
    if (category && Object.hasOwn(industryStyles, category)) {
      const starter = industryStyles[category].design;
      return { personality: starter.personality, typography: starter.typography, layout: starter.layout,
        hero: starter.hero, coverFit: starter.coverFit, focusX: starter.focusX, focusY: starter.focusY,
        motion: starter.motion, studio: { ...starter.studio } };
    }
    return { ...defaults };
  }
  return {
    personality: value.personality, typography: value.typography, layout: value.layout,
    ...(value.hero === undefined ? {} : { hero: value.hero }),
    ...(value.coverFit === undefined ? {} : { coverFit: value.coverFit }),
    ...(value.focusX === undefined ? {} : { focusX: value.focusX }),
    ...(value.focusY === undefined ? {} : { focusY: value.focusY }),
    ...(value.motion === undefined ? {} : { motion: value.motion }),
    // Old businesses need no migration. An invalid studio never wipes their original theme.
    ...(validStudio(value.studio) ? { studio: { ...value.studio } } : {}),
  };
}

const defaultHero: Record<ShopDesign["personality"], HeroLayout> = {
  luxury: "overlay", minimal: "full", bold: "split", vibrant: "centered",
};

export function heroLayout(design: ShopDesign) {
  return design.hero ?? defaultHero[design.personality];
}

type IndustryStyle = { name: string; description: string; design: DesignSettings };
function style(personality: ShopDesign["personality"], colour: string, hero: HeroLayout,
  layout: ShopDesign["layout"], studio: StudioSettings): DesignSettings {
  return { personality, colour, hero, layout, typography: personalityType[personality],
    coverFit: "contain", focusX: 50, focusY: 50, motion: true, studio };
}

// Explicit starter styles, not AI-generated content. Selecting one changes styling only.
export const industryStyles: Record<BusinessCategory, IndustryStyle> = {
  fashion: { name: "Fashion editorial", description: "Elegant type, earthy colours and portrait photography.",
    design: style("luxury", "#4b382b", "split", "editorial", { headingFont: "elegant", bodyFont: "modern", background: "#f9f5ef", storyColour: "#eee6db", buttonShape: "sharp", buttonStyle: "solid", cardStyle: "plain", imageRatio: "portrait", spacing: "airy" }) },
  beauty: { name: "Beauty ritual", description: "Soft rose tones, rounded buttons and airy product cards.",
    design: style("vibrant", "#8a425a", "centered", "grid", { headingFont: "elegant", bodyFont: "rounded", background: "#fff6f6", heroColour: "#f7e3e8", storyColour: "#f4dfe6", buttonShape: "pill", buttonStyle: "solid", cardStyle: "raised", imageRatio: "square", headerStyle: "centered" }) },
  food: { name: "Fresh & delicious", description: "Warm paprika, big headings and a menu-style catalogue.",
    design: style("bold", "#b34623", "split", "list", { headingFont: "rounded", bodyFont: "modern", background: "#fff7e9", heroColour: "#f8e4c7", storyColour: "#f5e3cb", buttonShape: "soft", buttonStyle: "solid", cardStyle: "bordered", imageRatio: "landscape", spacing: "balanced" }) },
  home: { name: "Calm living", description: "Natural green, classic typography and relaxed spacing.",
    design: style("minimal", "#416352", "full", "grid", { headingFont: "classic", bodyFont: "modern", background: "#f5f5ed", storyColour: "#e4e9df", buttonShape: "soft", buttonStyle: "outline", cardStyle: "plain", imageRatio: "landscape", spacing: "airy" }) },
  electronics: { name: "Modern tech", description: "Cool blue, clean lines and compact, detailed cards.",
    design: style("minimal", "#294e8a", "split", "grid", { headingFont: "modern", bodyFont: "modern", background: "#f4f7fc", heroColour: "#e5ecf8", storyColour: "#e9eef6", buttonShape: "soft", buttonStyle: "solid", cardStyle: "bordered", imageRatio: "square", headerStyle: "compact", spacing: "tight" }) },
  gifts: { name: "Happy little things", description: "Playful violet, soft cards and a colourful welcome.",
    design: style("vibrant", "#6840a0", "centered", "editorial", { headingFont: "rounded", bodyFont: "modern", background: "#fbf7ff", heroColour: "#efe2fa", storyColour: "#f1e9fa", buttonShape: "pill", buttonStyle: "solid", cardStyle: "raised", imageRatio: "square", spacing: "balanced" }) },
  health: { name: "Everyday wellness", description: "Fresh green, accessible buttons and a calming layout.",
    design: style("minimal", "#246b57", "centered", "grid", { headingFont: "rounded", bodyFont: "modern", background: "#f4fbf7", heroColour: "#e2f2e8", storyColour: "#e6f1e7", buttonShape: "pill", buttonStyle: "solid", cardStyle: "bordered", imageRatio: "square", spacing: "airy" }) },
  other: { name: "Signature shop", description: "Confident evergreen branding and flexible product displays.",
    design: style("minimal", "#235640", "full", "grid", { headingFont: "modern", bodyFont: "modern", background: "#faf9f5", storyColour: "#e9efe7", buttonShape: "soft", buttonStyle: "solid", cardStyle: "bordered", imageRatio: "square", spacing: "balanced" }) },
};
