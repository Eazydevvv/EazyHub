import { AtSign, Camera, CirclePlay, Ghost, Globe2, MapPin, MessageCircle, Music2, UsersRound } from "lucide-react";
import { hasBusinessLocation, socialKeys, socialPlatforms } from "@/lib/contact";
import { whatsappContact, type StorefrontShop } from "@/lib/storefront";
import { normalizeSocialLink } from "@/lib/contact";

const icons = {
  instagram: Camera,
  tiktok: Music2,
  facebook: UsersRound,
  x: AtSign,
  snapchat: Ghost,
  youtube: CirclePlay,
  website: Globe2,
};

export function StoreContact({ shop, preview, part }: { part?: "contact"|"socials"; shop: StorefrontShop; preview: boolean }) {
  const location = shop.contact?.location;
  const whatsapp = whatsappContact(shop);
  const links = socialKeys.flatMap((platform) => {
    const raw = shop.contact?.socials?.[platform];
    const href = typeof raw === "string" ? normalizeSocialLink(platform, raw) : null;
    return href ? [{ platform, href }] : [];
  });

  const social = part === "socials";
  if (social && !links.length) return null;
  const id = social ? "socials" : "contact";
  return (
    <section id={id} className="shop-wrap shop-contact" aria-labelledby={id+"-title"}>
      <h2 id={id+"-title"}>{social ? "Follow us" : "Contact us"}</h2>
      <div className="shop-contact-details">
        {!social && whatsapp && (preview ? (
          <span className="shop-whatsapp" aria-disabled="true"><MessageCircle size={19} aria-hidden="true" /> Chat on WhatsApp <small>(preview)</small></span>
        ) : (
          <a className="shop-whatsapp" href={whatsapp} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={19} aria-hidden="true" /> Chat on WhatsApp
          </a>
        ))}
        {!social && location && hasBusinessLocation(location) && (
          <div className="shop-contact-row">
            <MapPin size={19} aria-hidden="true" />
            <address>{[location.address, [location.city, location.state].filter(Boolean).join(", ")].filter(Boolean).join("\n")}</address>
          </div>
        )}
        {part !== "contact" && links.length > 0 && (
          <ul className="shop-socials" aria-label="Shop social profiles and website">
            {links.map(({ platform, href }) => {
              const Icon = icons[platform];
              return (
                <li key={platform}>
                  {preview ? <span className="shop-social-preview" aria-disabled="true"><Icon size={18} aria-hidden="true" /> {socialPlatforms[platform]}</span>
                    : <a href={href} target="_blank" rel="noopener noreferrer"><Icon size={18} aria-hidden="true" /> {socialPlatforms[platform]}</a>}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
