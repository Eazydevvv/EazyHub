import type { NextConfig } from "next";

import { readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

// Stop accidental publication of patch bundles, source or admin keys.
function checkAssets(dir: string) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    if (entry.isSymbolicLink() || /^(?:\.env(?:\..*)?|\.git|firebase-admin|.*\.(?:tsx?|jsx|cjs|mjs|pem|key|p12|pfx|zip|bak|map|rules)|.*(?:adminsdk|service[-_]?account|admin|credentials).*\.json)$/i.test(entry.name)) {
      throw new Error("Move private files outside public before building: " + file);
    }
    if (entry.isDirectory()) checkAssets(file);
  }
}
if (existsSync("public")) checkAssets("public");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  transpilePackages: ["firebase-admin"],
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ] }, ...["/orders", "/dashboard/:path*", "/admin/:path*", "/api/:path*", "/login", "/signup", "/forgot-password", "/onboarding"].map(source => ({
      source, headers: [
        { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        { key: "Referrer-Policy", value: "no-referrer" },
      ],
    }))];
  },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
