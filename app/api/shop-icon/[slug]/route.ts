import { createElement } from "react";
import { ImageResponse } from "next/og";
import { validateShopSlug, isBrandColour } from "@/lib/business";
import { findPublishedShop } from "@/lib/public-shop";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = validateShopSlug(slug) ? null : await findPublishedShop(slug, true);
  if (!store) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  const colour = store.site?.colour ?? store.shop.colour;
  const background = isBrandColour(colour) ? colour : "#103e30";
  const [r, g, b] = [1, 3, 5].map(i => parseInt(background.slice(i, i+2), 16) / 255)
    .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const color = r * .2126 + g * .7152 + b * .0722 > .179 ? "#000000" : "#ffffff";
  const initial = (store.shop.name.normalize("NFKD").match(/[a-z0-9]/i)?.[0] ?? slug[0]).toUpperCase();
  return new ImageResponse(createElement("div", { style: {
    display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: "100%",
    backgroundColor: background, color, fontWeight: 700, fontSize: 340,
  } }, initial), { width: 512, height: 512, headers: { "Cache-Control": "private, no-store" } });
}
