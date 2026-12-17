export const socialPlatforms = {
  instagram: "Instagram",
  tiktok: "TikTok",
  facebook: "Facebook",
  x: "X",
  snapchat: "Snapchat",
  youtube: "YouTube",
  website: "Website",
} as const;

export type SocialPlatform = keyof typeof socialPlatforms;
export const socialKeys = Object.keys(socialPlatforms) as SocialPlatform[];
export type SocialLinks = Partial<Record<SocialPlatform, string>>;

export type BusinessLocation = {
  address: string;
  city: string;
  state: string;
};

export type PrivateBusinessLocation = BusinessLocation & { showAddress: boolean };
export type PublicBusinessContact = { socials: SocialLinks; location?: BusinessLocation };
export const emptyBusinessLocation: PrivateBusinessLocation = {
  address: "", city: "", state: "", showAddress: false,
};

export const nigerianStates = [
  "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno",
  "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "Federal Capital Territory",
  "Gombe", "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara",
  "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers",
  "Sokoto", "Taraba", "Yobe", "Zamfara",
] as const;

const socialHosts: Record<Exclude<SocialPlatform, "website">, readonly string[]> = {
  instagram: ["instagram.com", "www.instagram.com"],
  tiktok: ["tiktok.com", "www.tiktok.com"],
  facebook: ["facebook.com", "www.facebook.com", "m.facebook.com"],
  x: ["x.com", "www.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com"],
  snapchat: ["snapchat.com", "www.snapchat.com"],
  youtube: ["youtube.com", "www.youtube.com", "m.youtube.com"],
};

function externalUrl(value: string) {
  if (/[\\\s]/.test(value) || value.startsWith("//")) return null;

  try {
    const url = new URL(value.includes("://") ? value : `https://${value}`);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port) return null;
    url.protocol = "https:";
    return url;
  } catch {
    return null;
  }
}

export function normalizeSocialLink(platform: SocialPlatform, input: string): string | null {
  const value = input.trim();
  if (!value || value.length > 500) return null;

  if (platform === "website") {
    const url = externalUrl(value);
    return url && /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/.test(url.hostname)
      && url.href.length <= 500 ? url.href : null;
  }

  const looksLikeUrl = value.includes("/") || /^(?:www\.|m\.|[a-z0-9.-]+\.com(?:$|[?#]))/i.test(value);
  const url = looksLikeUrl ? externalUrl(value) : null;
  if (looksLikeUrl && (!url || !socialHosts[platform].includes(url.hostname))) return null;

  const parts = url ? url.pathname.replace(/^\/|\/$/g, "").split("/") : [value];
  const name = parts[0].replace(/^@/, "");

  switch (platform) {
    case "instagram":
      return parts.length === 1 && /^[a-z0-9_.]{1,30}$/i.test(name)
        && !/^(accounts|about|developer|direct|explore|p|reel|reels|stories)$/i.test(name)
        ? `https://www.instagram.com/${name}` : null;
    case "tiktok":
      return parts.length === 1 && (!url || parts[0].startsWith("@")) && /^[a-z0-9_.]{1,24}$/i.test(name)
        ? `https://www.tiktok.com/@${name}` : null;
    case "facebook": {
      const numericId = url?.searchParams.get("id");
      if (parts.length === 1 && parts[0] === "profile.php" && numericId && /^[0-9]{1,24}$/.test(numericId)) {
        return `https://www.facebook.com/profile.php?id=${numericId}`;
      }
      return parts.length === 1 && /^[a-z0-9.]{2,80}$/i.test(name)
        && !/^(profile\.php|help|home\.php|login|marketplace|people|reel|share|watch)$/i.test(name)
        ? `https://www.facebook.com/${name}` : null;
    }
    case "x":
      return parts.length === 1 && /^[a-z0-9_]{1,15}$/i.test(name)
        && !/^(compose|explore|home|i|intent|messages|search|settings|share)$/i.test(name)
        ? `https://x.com/${name}` : null;
    case "snapchat": {
      const username = url ? (parts.length === 2 && parts[0] === "add" ? parts[1] : "") : name;
      return /^[a-z][a-z0-9._-]{1,13}[a-z0-9]$/i.test(username) ? `https://www.snapchat.com/add/${username}` : null;
    }
    case "youtube":
      if (parts.length === 2 && /^(channel|c|user)$/.test(parts[0]) && /^[a-z0-9_.-]{1,100}$/i.test(parts[1])) {
        return `https://www.youtube.com/${parts.join("/")}`;
      }
      return parts.length === 1 && (!url || parts[0].startsWith("@")) && /^[a-z0-9_.-]{3,30}$/i.test(name)
        ? `https://www.youtube.com/@${name}` : null;
  }
}

export function hasBusinessLocation(location: BusinessLocation) {
  return Boolean(location.address || location.city || location.state);
}
