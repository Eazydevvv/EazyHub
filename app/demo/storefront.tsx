import { Storefront } from "../_storefront/storefront";
import type { StorefrontProduct, StorefrontShop } from "@/lib/storefront";

const shop: StorefrontShop = {
  name: "MÉRA Studio",
  description: "Thoughtfully selected essentials. Timeless pieces. Made for the way you live.",
  colour: "#25251f",
  whatsappNumber: "2348012345678",
  cover: "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1800",
  editorial: {
    announcement: "Complimentary delivery on orders above ₦75,000",
    wordmark: "MÉRA",
    collectionLabel: "The Everyday Collection — 2026",
    heading: "Style that speaks",
    headingAccent: "without saying.",
    aboutLabel: "The MÉRA experience",
    aboutHeading: "Less noise. More style.",
    aboutAccent: "Always intentional.",
    aboutDescription: "We believe great style should feel effortless. Every piece is selected with comfort, quality and everyday confidence in mind.",
    footerLine: "Thoughtfully selected. Made for everyday.",
  },
};

const products: StorefrontProduct[] = [
  {
    id: "1", name: "Classic Everyday Tee", category: "ESSENTIALS", priceKobo: 1250000,
    images: ["https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800"],
    sizes: ["S", "M", "L", "XL"], description: "", available: true,
  },
  {
    id: "2", name: "Premium Streetwear Hoodie", category: "STREETWEAR", priceKobo: 2800000,
    images: ["https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=800"],
    sizes: ["M", "L", "XL"], description: "", available: true,
  },
  {
    id: "3", name: "Relaxed Fit Shirt", category: "NEW ARRIVALS", priceKobo: 1850000,
    images: ["https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800"],
    sizes: ["S", "M", "L", "XL"], description: "", available: true,
  },
  {
    id: "4", name: "Minimal Everyday Sneakers", category: "FOOTWEAR", priceKobo: 3500000,
    images: ["https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800"],
    sizes: ["40", "41", "42", "43", "44"], description: "", available: true,
  },
];

export default function DemoStorefront() {
  return <Storefront shop={shop} products={products} />;
}
